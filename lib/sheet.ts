import "server-only";
import { createSign } from "node:crypto";

/**
 * Live Bytedepth sales from the "ByteDepth Leads" Google Sheet that the website writes to.
 * Mithu reads it with a Google service account (read-only), so the sheet stays private.
 */
export const sheetConfigured = () => Boolean(process.env.GOOGLE_SHEET_ID && process.env.GOOGLE_SERVICE_ACCOUNT_JSON);

type ServiceAccount = { client_email: string; private_key: string };
let token: { value: string; exp: number } | null = null;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function accessToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60_000) return token.value;
  let sa: ServiceAccount;
  try {
    sa = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!) as ServiceAccount;
  } catch {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON isn't valid JSON. Paste the whole key file.");
  }
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${claim}`);
  const jwt = `${head}.${claim}.${b64url(signer.sign(sa.private_key.replace(/\\n/g, "\n")))}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    cache: "no-store",
  });
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !body.access_token) throw new Error(body.error_description || `Google sign-in failed (${res.status})`);
  token = { value: body.access_token, exp: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return token.value;
}

export type SaleRow = {
  key: string;
  kind: "order" | "lead" | "audit";
  day: string;
  status: string;
  name: string;
  plan: string;
  amount: number;
  paid: boolean;
  channel: "Meta ads" | "Organic";
  source: string;
  campaign: string;
  ad: string;
  followUp: string;
  whatsapp: string;
};

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", sept: "09", oct: "10", nov: "11", dec: "12" };

/** "24 Sept 2026, 08:16 am" → "2026-09-24". The sheet already writes Indian time. */
function toDay(s: string): string {
  const m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m) {
    const mm = MONTHS[m[2].toLowerCase()] ?? MONTHS[m[2].toLowerCase().slice(0, 3)];
    if (mm) return `${m[3]}-${mm}-${m[1].padStart(2, "0")}`;
  }
  const d = new Date(s);
  return isNaN(+d) ? "" : d.toISOString().slice(0, 10);
}

/** All non-test rows of the Leads tab. Cached for 5 minutes. */
export async function sheetRows(): Promise<SaleRow[]> {
  const id = process.env.GOOGLE_SHEET_ID!;
  const tab = process.env.GOOGLE_SHEET_TAB || "Leads";
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(tab)}!A1:Z5000`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${await accessToken()}` }, next: { revalidate: 300 } });
  const body = (await res.json()) as { values?: string[][]; error?: { message: string } };
  if (!res.ok) {
    const msg = body.error?.message || `Google Sheets error ${res.status}`;
    throw new Error(res.status === 403 ? `${msg} Share the sheet with the service account's email as a Viewer.` : msg);
  }
  const [header = [], ...rows] = body.values ?? [];
  const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase().startsWith(name));
  const c = { key: col("key"), time: col("time"), status: col("status"), name: col("name"), plan: col("plan"), amount: col("amount"), source: col("source"), campaign: col("campaign"), ad: col("ad"), notes: col("notes"), wa: col("whatsapp link"), follow: col("follow") };
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  return rows
    .filter((r) => get(r, c.key) && !/\btest\b/i.test(get(r, c.notes)))
    .map((r) => {
      const key = get(r, c.key);
      const source = get(r, c.source);
      const campaign = get(r, c.campaign);
      const ad = get(r, c.ad);
      const status = get(r, c.status);
      const fromMeta = /^(ig|fb|facebook|instagram|meta)$/i.test(source) || /^\d{10,}$/.test(source) || Boolean(campaign || ad);
      return {
        key,
        kind: key.startsWith("order:") ? "order" : key.startsWith("audit:") ? "audit" : "lead",
        day: toDay(get(r, c.time)),
        status,
        name: get(r, c.name),
        plan: get(r, c.plan),
        amount: Number(get(r, c.amount).replace(/[^\d.]/g, "")) || 0,
        paid: /^paid$/i.test(status),
        channel: fromMeta ? "Meta ads" : "Organic",
        source,
        campaign,
        ad,
        followUp: get(r, c.follow),
        whatsapp: get(r, c.wa),
      } satisfies SaleRow;
    })
    .filter((r) => r.day);
}

/** Daily paid orders and revenue, in the same shape as the other store sources. */
export async function sheetDays(since: string, until: string) {
  const byDay = new Map<string, { day: string; orders: number; revenue: number }>();
  for (const r of await sheetRows()) {
    if (!r.paid || r.day < since || r.day > until) continue;
    const row = byDay.get(r.day) ?? { day: r.day, orders: 0, revenue: 0 };
    row.orders += 1;
    row.revenue += r.amount;
    byDay.set(r.day, row);
  }
  return [...byDay.values()];
}

export type SalesSummary = {
  leads: number;
  checkouts: number;
  paid: number;
  revenue: number;
  byPlan: { name: string; orders: number; revenue: number }[];
  byChannel: { name: string; orders: number; revenue: number; leads: number }[];
  byAd: { name: string; orders: number; revenue: number; leads: number }[];
  recent: SaleRow[];
  toContact: SaleRow[];
};

/** Funnel, product mix, channel and ad attribution for one date range. */
export async function sheetSummary(since: string, until: string): Promise<SalesSummary> {
  const rows = (await sheetRows()).filter((r) => r.day >= since && r.day <= until);
  const paid = rows.filter((r) => r.paid);
  const group = (list: SaleRow[], key: (r: SaleRow) => string) => {
    const m = new Map<string, { name: string; orders: number; revenue: number; leads: number }>();
    for (const r of list) {
      const k = key(r) || "Unknown";
      const g = m.get(k) ?? { name: k, orders: 0, revenue: 0, leads: 0 };
      if (r.paid) { g.orders += 1; g.revenue += r.amount; } else g.leads += 1;
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.revenue - a.revenue || b.leads - a.leads);
  };
  // People who bought don't need a follow-up, even if an older lead row says "To contact".
  const buyers = new Set(paid.flatMap((r) => [r.whatsapp, r.name.toLowerCase()]).filter(Boolean));
  return {
    leads: rows.filter((r) => r.kind !== "order").length,
    checkouts: rows.filter((r) => r.kind === "order").length,
    paid: paid.length,
    revenue: paid.reduce((s, r) => s + r.amount, 0),
    byPlan: group(paid, (r) => r.plan),
    byChannel: group(rows, (r) => r.channel),
    byAd: group(rows.filter((r) => r.channel === "Meta ads"), (r) => r.ad || r.campaign || r.source),
    recent: [...paid].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 6),
    toContact: rows
      .filter((r) => !r.paid && /to contact/i.test(r.followUp) && r.whatsapp && !buyers.has(r.whatsapp))
      .sort((a, b) => b.day.localeCompare(a.day))
      .slice(0, 8),
  };
}
