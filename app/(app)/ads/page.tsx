import { getBusinessDays, getAdBreakdowns, getSettings, totals } from "@/lib/data";
import { breakEvenRoas } from "@/lib/econ";
import { money, compact, pct, delta } from "@/lib/format";
import { PageHead, Card, Kpi, Empty, SourceTag } from "@/components/ui";
import { RangePicker } from "@/components/RangePicker";
import { RevenueSpend, Funnel, HBars } from "@/components/charts";
import { AdsData } from "@/components/AdsData";
import type { AdBreakdown } from "@/lib/meta";

function BreakdownTable({ rows, cur, be, label }: { rows: AdBreakdown[]; cur: string; be: number; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr><th>{label}</th><th className="n">Spend</th><th className="n">Revenue</th><th className="n">ROAS</th><th className="n">Purchases</th><th className="n">CPA</th><th className="n">CTR</th><th className="n">Frequency</th><th>Verdict</th></tr></thead>
        <tbody>
          {rows.map((c) => {
            const roas = c.spend ? c.revenue / c.spend : 0;
            const ctr = c.impressions ? (c.clicks / c.impressions) * 100 : 0;
            const verdict = c.spend < 1 ? "—" : be && roas >= be * 1.3 ? "Scale" : be && roas < be * 0.8 ? (c.frequency > 3 ? "Refresh creative" : "Cut or fix") : c.frequency > 3.5 ? "Fatiguing" : "Hold";
            const vc = verdict === "Scale" ? "bg-emerald-50 text-emerald-700" : verdict === "Hold" || verdict === "—" ? "bg-sky text-brand" : "bg-rose-50 text-rose-700";
            return (
              <tr key={c.id}>
                <td className="max-w-[20rem] truncate font-medium" title={c.name}>{c.name}</td>
                <td className="n">{money(c.spend, cur)}</td>
                <td className="n">{money(c.revenue, cur)}</td>
                <td className={`n font-semibold ${be && roas < be ? "text-rose-600" : "text-emerald-600"}`}>{roas.toFixed(2)}×</td>
                <td className="n">{compact(c.purchases)}</td>
                <td className="n">{c.purchases ? money(c.spend / c.purchases, cur) : "—"}</td>
                <td className="n">{pct(ctr, 2)}</td>
                <td className="n">{c.frequency ? c.frequency.toFixed(1) : "—"}</td>
                <td><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${vc}`}>{verdict}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function AdsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const r = Number((await searchParams).range);
  const range = [7, 30, 90].includes(r) ? r : 30;
  const [settings, biz, br] = await Promise.all([getSettings(), getBusinessDays(range), getAdBreakdowns(range)]);
  const cur = settings.currency || "₹";
  const t = totals(biz.current);
  const p = totals(biz.previous);
  const be = breakEvenRoas(settings);
  const hasStore = t.storeRevenue > 0;
  const roasByCampaign = br.campaigns.filter((c) => c.spend > 0).map((c) => ({ name: c.name, roas: +(c.revenue / c.spend).toFixed(2) })).sort((a, b) => b.roas - a.roas).slice(0, 8);

  return (
    <>
      <PageHead title={`Meta Ads & ${settings.brand || "Bytedepth"} sales`} sub="Real ROAS, cost per purchase and how much of your revenue Meta drives.">
        <SourceTag live={biz.sources.ads === "meta"} label={biz.sources.ads === "meta" ? "Meta Ads live" : "Ads: manual"} />
        <SourceTag live={biz.sources.store !== "manual"} label={biz.sources.store === "sheet" ? "Sales sheet live" : biz.sources.store === "shopify" ? "Shopify live" : "Store: manual"} />
        <RangePicker value={range} />
      </PageHead>
      {(biz.sources.errors.length > 0 || br.error) && <div className="card border-amber-200 bg-amber-50 p-4 mb-6 text-sm text-amber-800">{[...biz.sources.errors, br.error].filter(Boolean).map((e) => <div key={e}>{e}</div>)}</div>}

      <div className="grid gap-4 grid-cols-2 md:grid-cols-4 mb-6">
        <Kpi tone="blue" label="Ad spend" value={money(t.spend, cur)} delta={delta(t.spend, p.spend)} />
        <Kpi label="Revenue from Meta" value={money(t.metaRevenue, cur)} delta={delta(t.metaRevenue, p.metaRevenue)} />
        <Kpi label="ROAS" value={t.roas ? t.roas.toFixed(2) + "×" : "—"} delta={delta(t.roas, p.roas)} hint={be ? `Break-even ${be.toFixed(2)}×` : undefined} />
        <Kpi label="Cost per purchase" value={t.cpa ? money(t.cpa, cur) : "—"} delta={delta(t.cpa, p.cpa)} invert />
        <Kpi label="Total store revenue" value={hasStore ? money(t.storeRevenue, cur) : "—"} delta={hasStore ? delta(t.storeRevenue, p.storeRevenue) : undefined} hint="Add store sales below" />
        <Kpi label="Share of sales from Meta" value={hasStore ? pct(t.metaShare, 0) : "—"} hint={t.mer ? `Blended ROAS ${t.mer.toFixed(2)}×` : "Needs store sales"} />
        <Kpi label="CTR (link)" value={pct(t.ctr, 2)} delta={delta(t.ctr, p.ctr)} hint={`${money(t.cpc, cur)} per click`} />
        <Kpi label="CPM" value={t.cpm ? money(t.cpm, cur) : "—"} delta={delta(t.cpm, p.cpm)} invert />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <Card title="Spend vs revenue by day" className="lg:col-span-2">
          {t.spend || hasStore ? <RevenueSpend data={biz.current} cur={cur} hasStore={hasStore} /> : <Empty title="No data for this range" />}
        </Card>
        <Card title="Funnel">
          {t.impressions ? <Funnel steps={[{ label: "Impressions", value: t.impressions }, { label: "Link clicks", value: t.clicks, note: pct(t.ctr, 2) }, { label: "Purchases", value: t.purchases, note: pct(t.cvr, 2) }]} /> : <Empty title="No impressions yet" />}
        </Card>
      </div>

      {br.campaigns.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3 mb-6">
          <Card title="Campaigns" sub="Verdicts compare ROAS with your break-even and flag ad fatigue (frequency above 3)" className="lg:col-span-2"><BreakdownTable rows={br.campaigns} cur={cur} be={be} label="Campaign" /></Card>
          <Card title="ROAS by campaign"><HBars data={roasByCampaign} k="roas" fmt={(v) => v.toFixed(2) + "×"} /></Card>
        </div>
      )}
      {br.ads.length > 0 && <Card title="Top ads by spend" sub="Find the creatives to scale and the ones to replace" className="mb-6"><BreakdownTable rows={br.ads} cur={cur} be={be} label="Ad" /></Card>}

      <div className="mb-6"><AdsData adsLive={biz.sources.ads === "meta"} storeLive={biz.sources.store !== "manual"} /></div>

      <Card title="Daily log">
        <div className="overflow-x-auto max-h-[480px]">
          <table className="tbl">
            <thead className="sticky top-0 bg-panel"><tr><th>Date</th><th className="n">Spend</th><th className="n">Clicks</th><th className="n">Purchases</th><th className="n">Meta revenue</th><th className="n">ROAS</th><th className="n">Store orders</th><th className="n">Store revenue</th></tr></thead>
            <tbody>
              {[...biz.current].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="text-slate-500 whitespace-nowrap">{d.day}</td>
                  <td className="n">{money(d.spend, cur)}</td><td className="n">{compact(d.clicks)}</td><td className="n">{compact(d.purchases)}</td><td className="n">{money(d.metaRevenue, cur)}</td>
                  <td className="n">{d.spend ? (d.metaRevenue / d.spend).toFixed(2) + "×" : "—"}</td>
                  <td className="n">{d.orders ? compact(d.orders) : "—"}</td><td className="n">{d.storeRevenue ? money(d.storeRevenue, cur) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
