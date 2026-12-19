"use client";
import { useState } from "react";
import { importAdDays, saveDay } from "@/app/actions";
import { ymd } from "@/lib/format";

function parseCsv(t: string) {
  const rows: string[][] = [];
  let r: string[] = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { r.push(c); c = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; r.push(c); rows.push(r); r = []; c = ""; }
    else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows.filter((x) => x.some((v) => v.trim()));
}
const num = (v: string | undefined) => { const n = parseFloat(String(v ?? "").replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : 0; };
const pad = (s: string) => s.padStart(2, "0");
function toYmd(s: string) {
  s = s.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  const d = new Date(s);
  return isNaN(+d) ? "" : ymd(d);
}

export function AdsData({ adsLive, storeLive }: { adsLive: boolean; storeLive: boolean }) {
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);

  async function onFile(file: File) {
    const rows = parseCsv(await file.text());
    if (rows.length < 2) return setMsg("That file has no rows.");
    const H = rows[0].map((h) => h.toLowerCase().trim());
    const find = (...res: RegExp[]) => { for (const re of res) { const i = H.findIndex((h) => re.test(h)); if (i >= 0) return i; } return -1; };
    const ix = {
      day: find(/^day$/, /^date$/, /reporting starts/),
      spend: find(/amount spent/, /^spend/),
      impressions: find(/^impressions/),
      clicks: find(/link clicks/, /^clicks/),
      purchases: find(/^purchases$/, /^website purchases$/, /^purchases \(/, /^results$/),
      revenue: find(/purchases conversion value/, /purchase conversion value/, /conversion value/),
    };
    if (ix.day < 0 || ix.spend < 0) return setMsg("Couldn't find the Day and Amount spent columns. Export with breakdown By time › Day.");
    const agg = new Map<string, { day: string; spend: number; impressions: number; clicks: number; purchases: number; revenue: number }>();
    for (const r of rows.slice(1)) {
      const day = toYmd(r[ix.day] ?? "");
      if (!day) continue;
      const o = agg.get(day) ?? { day, spend: 0, impressions: 0, clicks: 0, purchases: 0, revenue: 0 };
      for (const k of ["spend", "impressions", "clicks", "purchases", "revenue"] as const) if (ix[k] >= 0) o[k] += num(r[ix[k]]);
      agg.set(day, o);
    }
    const n = await importAdDays([...agg.values()]);
    setMsg(`Imported ${n} days from ${file.name}.`);
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">Add numbers by hand</h2>
          <p className="text-sm text-slate-500 max-w-prose">{adsLive && storeLive ? "Meta Ads and store sales are live, so nothing is needed here." : `${adsLive ? "" : "Meta Ads isn't connected: import a daily CSV from Ads Manager (breakdown By time › Day; columns Amount spent, Impressions, Link clicks, Purchases, Purchases conversion value). "}${storeLive ? "" : "Store sales aren't connected: add each day's total orders and revenue."}`}</p>
        </div>
        <div className="flex gap-2">
          {!adsLive && (
            <label className="btn-ghost cursor-pointer">
              Import Ads Manager CSV
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f).catch((x) => setMsg(String(x.message))); }} />
            </label>
          )}
          {!(adsLive && storeLive) && <button className="btn-primary" onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Add a day"}</button>}
        </div>
      </div>
      {msg && <p className="text-sm text-brand mt-3" role="status">{msg}</p>}
      {open && (
        <form action={async (fd) => { await saveDay(fd); setMsg(`Saved ${fd.get("day")}.`); }} className="mt-4 grid gap-3 grid-cols-2 md:grid-cols-4">
          <div><label className="label" htmlFor="d-day">Date</label><input id="d-day" name="day" type="date" className="field" defaultValue={ymd(new Date())} required /></div>
          {!adsLive && ([["spend", "Amount spent"], ["impressions", "Impressions"], ["clicks", "Link clicks"], ["purchases", "Purchases (Meta)"], ["revenue", "Purchase value (Meta)"]] as const).map(([k, l]) => (
            <div key={k}><label className="label" htmlFor={"d-" + k}>{l}</label><input id={"d-" + k} name={k} type="number" min="0" step="any" inputMode="decimal" className="field" /></div>
          ))}
          {!storeLive && <>
            <div><label className="label" htmlFor="d-orders">Store orders</label><input id="d-orders" name="orders" type="number" min="0" inputMode="numeric" className="field" /></div>
            <div><label className="label" htmlFor="d-srev">Store revenue</label><input id="d-srev" name="store_revenue" type="number" min="0" step="any" inputMode="decimal" className="field" /></div>
          </>}
          <div className="col-span-2 md:col-span-4"><button className="btn-primary">Save day</button></div>
        </form>
      )}
    </div>
  );
}
