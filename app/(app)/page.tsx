import Link from "next/link";
import { getBusinessDays, getAdBreakdowns, getInstagram, getSettings, totals, postStats } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";
import { breakEvenRoas } from "@/lib/econ";
import { money, compact, pct, delta } from "@/lib/format";
import { STAGES } from "@/lib/constants";
import { PageHead, Card, Kpi, SourceTag, Empty } from "@/components/ui";
import { RangePicker } from "@/components/RangePicker";
import { RevenueSpend, RoasTrend, Spark, Donut, Funnel } from "@/components/charts";
import { InsightsPanel, type Insight } from "@/components/InsightsPanel";
import { SalesPanel } from "@/components/SalesPanel";

export default async function Overview({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = [7, 30, 90].includes(Number((await searchParams).range)) ? Number((await searchParams).range) : 30;
  const sb = await supabaseServer();
  const [settings, biz, breakdown, ig, lastInsight, ideas] = await Promise.all([
    getSettings(),
    getBusinessDays(range),
    getAdBreakdowns(range),
    getInstagram(),
    sb.from("insights").select("content,created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    sb.from("ideas").select("title,stage,planned_date"),
  ]);
  const cur = settings.currency || "₹";
  const t = totals(biz.current);
  const p = totals(biz.previous);
  const be = breakEvenRoas(settings);
  const hasStore = t.storeRevenue > 0;
  const hasAds = t.spend > 0;
  const series = biz.current.map((d) => ({ ...d, roas: d.spend ? +(d.metaRevenue / d.spend).toFixed(2) : 0, cpa: d.purchases ? d.spend / d.purchases : 0 }));
  const recentPosts = ig.posts.filter((x) => x.date >= biz.since);
  const ps = postStats(recentPosts);
  const headlineRevenue = hasStore ? t.storeRevenue : t.metaRevenue;
  const prevHeadline = hasStore ? p.storeRevenue : p.metaRevenue;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", timeZone: process.env.BUSINESS_TIMEZONE || "Asia/Kolkata" }).format(new Date()));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const stageCounts = STAGES.map((s) => ({ s, n: (ideas.data ?? []).filter((i) => i.stage === s).length }));
  const nextUp = (ideas.data ?? []).filter((i) => i.planned_date && i.stage !== "Posted").sort((a, b) => String(a.planned_date).localeCompare(String(b.planned_date))).slice(0, 4);

  return (
    <>
      <PageHead title={`${greet}, Nitish`} sub={`${settings.brand || "Bytedepth"} and @${settings.handle || "nitisfoundry"} over the last ${range} days.`}>
        <SourceTag live={biz.sources.ads === "meta"} label={biz.sources.ads === "meta" ? "Meta Ads live" : "Ads: manual data"} />
        <SourceTag live={biz.sources.store !== "manual"} label={biz.sources.store === "sheet" ? "Sales sheet live" : biz.sources.store === "shopify" ? "Shopify live" : "Store: manual data"} />
        <SourceTag live={ig.live} label={ig.live ? "Instagram live" : "Instagram: manual log"} />
        <RangePicker value={range} />
      </PageHead>

      {biz.sources.errors.length > 0 && (
        <div className="card border-amber-200 bg-amber-50 p-4 mb-6 text-sm text-amber-800">
          {biz.sources.errors.map((e) => <div key={e}>{e}</div>)}
          <div className="mt-1">Showing manually entered numbers instead. Check the keys in <Link className="underline" href="/settings">Settings</Link>.</div>
        </div>
      )}

      {/* Hero band */}
      <section className="rounded-[32px] glass-deep p-6 md:p-8 mb-6 overflow-hidden relative">
        <div className="absolute -right-24 -top-24 size-72 rounded-full bg-white/5" aria-hidden />
        <div className="grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] relative">
          <div>
            <div className="text-blue-100 text-sm font-semibold">{hasStore ? "Total store revenue" : "Revenue from Meta Ads"}</div>
            <div className="num text-[48px] md:text-[68px] font-bold leading-none mt-2">{money(headlineRevenue, cur)}</div>
            <div className="mt-2 text-sm text-blue-100">
              {prevHeadline ? <>{(delta(headlineRevenue, prevHeadline) ?? 0) >= 0 ? "▲" : "▼"} {Math.abs(delta(headlineRevenue, prevHeadline) ?? 0).toFixed(0)}% vs the {range} days before</> : "No earlier period to compare yet"}
            </div>
            {settings.target ? (
              <div className="mt-5 max-w-md">
                <div className="flex justify-between text-xs text-blue-100 mb-1"><span>Monthly target {money(settings.target, cur)}</span><Link href="/hq" className="underline">pacing</Link></div>
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Ad spend", money(t.spend, cur), delta(t.spend, p.spend)],
              ["ROAS", t.roas ? t.roas.toFixed(2) + "×" : "—", delta(t.roas, p.roas)],
              ["Blended ROAS (MER)", t.mer ? t.mer.toFixed(2) + "×" : "—", delta(t.mer, p.mer)],
              ["Cost per purchase", t.cpa ? money(t.cpa, cur) : "—", delta(t.cpa, p.cpa)],
            ].map(([l, v, d]) => (
              <div key={String(l)} className="rounded-2xl bg-white/10 backdrop-blur p-4">
                <div className="text-xs text-blue-100 font-semibold">{l}</div>
                <div className="num text-[26px] font-bold mt-0.5">{v}</div>
                <div className="text-[11px] text-blue-100 mt-0.5">{d === null ? "—" : `${(d as number) >= 0 ? "▲" : "▼"} ${Math.abs(d as number).toFixed(0)}%`}</div>
              </div>
            ))}
          </div>
        </div>
        {be > 0 && hasAds && (
          <div className={`relative mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${t.roas >= be ? "bg-emerald-400/20 text-emerald-100" : "bg-rose-400/25 text-rose-100"}`}>
            {t.roas >= be ? "Ads are profitable" : "Ads are below break-even"}: ROAS {t.roas.toFixed(2)}× vs break-even {be.toFixed(2)}×
          </div>
        )}
      </section>

      {/* KPI grid */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4 mb-6">
        <Kpi label="Purchases from Meta" value={compact(t.purchases)} delta={delta(t.purchases, p.purchases)}><Spark data={series} k="purchases" /></Kpi>
        <Kpi label="Store orders" value={hasStore ? compact(t.orders) : "—"} delta={hasStore ? delta(t.orders, p.orders) : undefined} hint="Connect your sales sheet or add store sales"><Spark data={series} k="orders" /></Kpi>
        <Kpi label="Click-through rate" value={pct(t.ctr, 2)} delta={delta(t.ctr, p.ctr)} hint={`${money(t.cpc, cur)} per click`} />
        <Kpi label="Cost per 1,000 views (CPM)" value={t.cpm ? money(t.cpm, cur) : "—"} delta={delta(t.cpm, p.cpm)} invert />
        <Kpi label="Average order value" value={t.aov ? money(t.aov, cur) : "—"} delta={hasStore ? delta(t.aov, p.aov) : undefined} hint="Needs store sales" />
        <Kpi label="Click to purchase" value={pct(t.cvr, 2)} delta={delta(t.cvr, p.cvr)} hint="Landing page + offer strength" />
        <Kpi label="Instagram followers" value={ig.account ? compact(ig.account.followers_count) : "—"} hint={ig.account ? `${ig.account.media_count} posts` : "Connect Instagram"} />
        <Kpi label={`Avg views per post (${range}d)`} value={ps.count ? compact(ps.avgViews) : "—"} hint={ps.count ? `${ps.count} posts · ${pct(ps.engRate)} engagement` : "No posts in this range"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <Card title="Revenue vs ad spend" sub="Daily. Bars are spend, lines are revenue." className="lg:col-span-2">
          {hasAds || hasStore ? <RevenueSpend data={series} cur={cur} hasStore={hasStore} /> : <Empty title="No ads or sales data yet">Connect Meta Ads and your sales sheet in Vercel, or add numbers on the <Link className="text-brand underline" href="/ads">Meta Ads &amp; sales</Link> page.</Empty>}
        </Card>
        <Card title="Share of sales from Meta" sub="Meta-attributed revenue ÷ total store revenue">
          <Donut value={t.metaShare} label={hasStore ? "of store revenue" : "needs store sales"} />
          <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3"><div className="text-xs text-slate-500">Meta revenue</div><b>{money(t.metaRevenue, cur)}</b></div>
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3"><div className="text-xs text-slate-500">Other channels</div><b>{hasStore ? money(Math.max(0, t.storeRevenue - t.metaRevenue), cur) : "—"}</b></div>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <Card title="ROAS by day" sub={be ? "Dashed line is your break-even ROAS" : "Set margin or unit economics to see break-even"}>
          {hasAds ? <RoasTrend data={series} breakEven={be} /> : <Empty title="No ad spend in this range" />}
        </Card>
        <Card title="Ad funnel" sub="From people who saw an ad to purchases">
          {hasAds ? (
            <Funnel
              steps={[
                { label: "Impressions", value: t.impressions },
                { label: "Link clicks", value: t.clicks, note: pct(t.ctr, 2) + " CTR" },
                { label: "Purchases", value: t.purchases, note: pct(t.cvr, 2) + " of clicks" },
              ]}
            />
          ) : (
            <Empty title="No funnel data yet" />
          )}
        </Card>
      </div>

      <SalesPanel since={biz.since} until={biz.until} cur={cur} />

      <div className="mb-6">
        <InsightsPanel initial={(lastInsight.data?.content as Insight) ?? null} at={lastInsight.data?.created_at ?? null} range={range} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Campaign leaderboard" sub="Ranked by spend" className="lg:col-span-2" right={<Link href="/ads" className="text-sm font-semibold text-brand">All ads →</Link>}>
          {breakdown.campaigns.length ? (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Campaign</th><th className="n">Spend</th><th className="n">Revenue</th><th className="n">ROAS</th><th className="n">CPA</th></tr></thead>
                <tbody>
                  {breakdown.campaigns.slice(0, 6).map((c) => {
                    const roas = c.spend ? c.revenue / c.spend : 0;
                    return (
                      <tr key={c.id}>
                        <td className="max-w-[18rem] truncate font-medium" title={c.name}>{c.name}</td>
                        <td className="n">{money(c.spend, cur)}</td>
                        <td className="n">{money(c.revenue, cur)}</td>
                        <td className={`n font-semibold ${be && roas < be ? "text-rose-600" : "text-emerald-600"}`}>{roas.toFixed(2)}×</td>
                        <td className="n">{c.purchases ? money(c.spend / c.purchases, cur) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Campaigns appear when Meta Ads is connected" />
          )}
        </Card>
        <Card title="Content pipeline" right={<Link href="/board" className="text-sm font-semibold text-brand">Board →</Link>}>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {stageCounts.map(({ s, n }) => (
              <div key={s} className="rounded-2xl bg-white/[0.05] border border-white/10 py-3">
                <div className="num text-2xl font-bold text-brand">{n}</div>
                <div className="text-[11px] text-slate-500">{s}</div>
              </div>
            ))}
          </div>
          <h3 className="text-sm font-bold mt-5 mb-2">Coming up</h3>
          {nextUp.length ? (
            <ul className="grid gap-2 text-sm">
              {nextUp.map((i) => (
                <li key={i.title} className="flex justify-between gap-2"><span className="truncate">{i.title}</span><span className="pill">{String(i.planned_date).slice(5)}</span></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nothing scheduled. <Link href="/studio" className="text-brand font-semibold">Write a script</Link></p>
          )}
        </Card>
      </div>
    </>
  );
}
