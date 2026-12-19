import "server-only";

const V = () => process.env.META_GRAPH_VERSION || "v26.0";
const TOKEN = () => process.env.META_ACCESS_TOKEN || "";
const acct = () => {
  const a = process.env.META_AD_ACCOUNT_ID || "";
  return a && !a.startsWith("act_") ? "act_" + a : a;
};

export const metaAdsConfigured = () => Boolean(TOKEN() && acct());
export const igConfigured = () => Boolean(TOKEN() && process.env.META_IG_USER_ID);

async function graph<T>(path: string, params: Record<string, string> = {}, revalidate = 1800): Promise<T> {
  const url = new URL(`https://graph.facebook.com/${V()}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", TOKEN());
  const res = await fetch(url, { next: { revalidate } });
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(body?.error?.message || `Meta API error ${res.status}`);
  return body as T;
}

type Action = { action_type: string; value: string };
const PURCHASE_TYPES = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"];
function pick(list: Action[] | undefined) {
  if (!list) return 0;
  for (const t of PURCHASE_TYPES) {
    const a = list.find((x) => x.action_type === t);
    if (a) return Number(a.value) || 0;
  }
  return 0;
}

type InsightRow = {
  date_start: string;
  spend?: string;
  impressions?: string;
  inline_link_clicks?: string;
  clicks?: string;
  reach?: string;
  frequency?: string;
  actions?: Action[];
  action_values?: Action[];
  campaign_name?: string;
  campaign_id?: string;
  ad_name?: string;
  ad_id?: string;
};

export type AdDay = { day: string; spend: number; impressions: number; clicks: number; purchases: number; revenue: number };
export type AdBreakdown = { id: string; name: string; spend: number; impressions: number; clicks: number; purchases: number; revenue: number; reach: number; frequency: number };

const FIELDS = "spend,impressions,inline_link_clicks,clicks,reach,frequency,actions,action_values";

async function insights(level: string, since: string, until: string, extra: Record<string, string> = {}) {
  const rows: InsightRow[] = [];
  let after: string | undefined;
  for (let page = 0; page < 10; page++) {
    const params: Record<string, string> = {
      level,
      time_range: JSON.stringify({ since, until }),
      fields: FIELDS + (level === "campaign" ? ",campaign_name,campaign_id" : level === "ad" ? ",ad_name,ad_id" : ""),
      limit: "500",
      ...extra,
    };
    if (after) params.after = after;
    const r = await graph<{ data: InsightRow[]; paging?: { cursors?: { after?: string }; next?: string } }>(`${acct()}/insights`, params);
    rows.push(...r.data);
    if (!r.paging?.next) break;
    after = r.paging.cursors?.after;
  }
  return rows;
}

const toBreakdown = (r: InsightRow, id: string, name: string): AdBreakdown => ({
  id,
  name,
  spend: Number(r.spend) || 0,
  impressions: Number(r.impressions) || 0,
  clicks: Number(r.inline_link_clicks ?? r.clicks) || 0,
  purchases: pick(r.actions),
  revenue: pick(r.action_values),
  reach: Number(r.reach) || 0,
  frequency: Number(r.frequency) || 0,
});

export async function metaAdDays(since: string, until: string): Promise<AdDay[]> {
  const rows = await insights("account", since, until, { time_increment: "1" });
  return rows.map((r) => {
    const b = toBreakdown(r, r.date_start, r.date_start);
    return { day: r.date_start, spend: b.spend, impressions: b.impressions, clicks: b.clicks, purchases: b.purchases, revenue: b.revenue };
  });
}

export async function metaCampaigns(since: string, until: string): Promise<AdBreakdown[]> {
  const rows = await insights("campaign", since, until);
  return rows.map((r) => toBreakdown(r, r.campaign_id || "", r.campaign_name || "Campaign")).sort((a, b) => b.spend - a.spend);
}

export async function metaTopAds(since: string, until: string): Promise<AdBreakdown[]> {
  const rows = await insights("ad", since, until);
  return rows.map((r) => toBreakdown(r, r.ad_id || "", r.ad_name || "Ad")).sort((a, b) => b.spend - a.spend).slice(0, 25);
}

/* ---------------- Instagram ---------------- */
export type IgAccount = { username: string; followers_count: number; media_count: number; profile_picture_url?: string };
export type IgMedia = {
  id: string;
  caption?: string;
  media_type: string;
  media_product_type?: string;
  timestamp: string;
  permalink: string;
  thumbnail_url?: string;
  media_url?: string;
  like_count?: number;
  comments_count?: number;
  views: number;
  reach: number;
  saved: number;
  shares: number;
  interactions: number;
};

export async function igAccount(): Promise<IgAccount> {
  return graph<IgAccount>(process.env.META_IG_USER_ID!, { fields: "username,followers_count,media_count,profile_picture_url" }, 900);
}

export async function igMedia(limit = 40): Promise<IgMedia[]> {
  const r = await graph<{ data: Omit<IgMedia, "views" | "reach" | "saved" | "shares" | "interactions">[] }>(`${process.env.META_IG_USER_ID}/media`, {
    fields: "id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count",
    limit: String(limit),
  });
  return Promise.all(
    r.data.map(async (m) => {
      const base = { ...m, views: 0, reach: 0, saved: 0, shares: 0, interactions: 0 };
      try {
        const ins = await graph<{ data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }>(`${m.id}/insights`, {
          metric: "views,reach,saved,shares,total_interactions",
        });
        for (const x of ins.data) {
          const v = x.total_value?.value ?? x.values?.[0]?.value ?? 0;
          if (x.name === "views") base.views = v;
          if (x.name === "reach") base.reach = v;
          if (x.name === "saved") base.saved = v;
          if (x.name === "shares") base.shares = v;
          if (x.name === "total_interactions") base.interactions = v;
        }
      } catch {
        // Some media (old posts, stories) have no insights: keep the basics.
      }
      return base;
    }),
  );
}

export async function igDailyReach(since: string, until: string): Promise<{ day: string; reach: number; followers: number }[]> {
  const toTs = (d: string) => String(Math.floor(new Date(d + "T00:00:00Z").getTime() / 1000));
  const out = new Map<string, { day: string; reach: number; followers: number }>();
  const get = (day: string) => out.get(day) ?? out.set(day, { day, reach: 0, followers: 0 }).get(day)!;
  for (const metric of ["reach", "follower_count"]) {
    try {
      const r = await graph<{ data: { name: string; values: { value: number; end_time: string }[] }[] }>(`${process.env.META_IG_USER_ID}/insights`, {
        metric,
        period: "day",
        since: toTs(since),
        until: toTs(until),
      });
      for (const v of r.data[0]?.values ?? []) {
        const day = v.end_time.slice(0, 10);
        if (metric === "reach") get(day).reach = v.value;
        else get(day).followers = v.value;
      }
    } catch {
      // Metric unavailable for this account or range.
    }
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day));
}
