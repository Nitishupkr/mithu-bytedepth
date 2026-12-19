import { sheetConfigured, sheetSummary } from "@/lib/sheet";
import { money, pct } from "@/lib/format";
import { Card, Empty } from "@/components/ui";
import { Funnel, HBars } from "@/components/charts";

/** Live Bytedepth sales from the leads sheet: funnel, products, channels, ads and who to call back. */
export async function SalesPanel({ since, until, cur }: { since: string; until: string; cur: string }) {
  if (!sheetConfigured()) return null;
  let s;
  try {
    s = await sheetSummary(since, until);
  } catch (e) {
    return <div className="card p-4 mb-6 text-sm text-amber-800">Bytedepth sales sheet: {(e as Error).message}</div>;
  }
  const meta = s.byChannel.find((c) => c.name === "Meta ads");
  const organic = s.byChannel.find((c) => c.name === "Organic");
  return (
    <>
      <div className="flex items-end justify-between gap-3 mt-2 mb-4">
        <h2 className="text-[26px] font-bold">Bytedepth sales</h2>
        <span className="pill">Live from your leads sheet</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <Card title="Sales funnel" sub="Every lead, checkout and paid order in this range">
          <Funnel
            steps={[
              { label: "Leads (pricing box and audit PDF)", value: s.leads },
              { label: "Checkouts started", value: s.checkouts },
              { label: "Paid orders", value: s.paid, note: s.checkouts ? pct((s.paid / s.checkouts) * 100, 0) + " of checkouts" : undefined },
            ]}
          />
        </Card>
        <Card title="Revenue by product" sub={`${money(s.revenue, cur)} from ${s.paid} paid orders`}>
          {s.byPlan.length ? <HBars data={s.byPlan} k="revenue" fmt={(v) => money(v, cur)} /> : <Empty title="No paid orders in this range" />}
        </Card>
        <Card title="Where sales come from" sub="Meta means the visit carried a Meta ad tag">
          <div className="grid grid-cols-2 gap-3">
            {[["Meta ads", meta], ["Organic", organic]].map(([label, g]) => {
              const x = g as typeof meta;
              return (
                <div key={label as string} className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                  <div className="text-[12px] font-semibold uppercase tracking-[0.07em] text-slate-500">{label as string}</div>
                  <div className="num text-[28px] font-bold mt-1">{money(x?.revenue ?? 0, cur)}</div>
                  <div className="text-xs text-slate-500">{x?.orders ?? 0} paid · {x?.leads ?? 0} leads</div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <Card title="Meta ads that brought leads and sales" sub="From the ad tag on each visit" className="lg:col-span-2">
          {s.byAd.length ? (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Ad</th><th className="n">Leads</th><th className="n">Paid</th><th className="n">Revenue</th></tr></thead>
                <tbody>
                  {s.byAd.slice(0, 8).map((a) => (
                    <tr key={a.name}><td className="max-w-[18rem] truncate font-medium" title={a.name}>{a.name}</td><td className="n">{a.leads}</td><td className="n">{a.orders}</td><td className="n font-semibold">{money(a.revenue, cur)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No ad-tagged leads in this range" />
          )}
        </Card>
        <Card title="Call these people back" sub="Leads marked To contact who haven't bought">
          {s.toContact.length ? (
            <ul className="grid gap-2 text-sm">
              {s.toContact.map((r) => (
                <li key={r.key} className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.05] border border-white/10 px-3 py-2">
                  <span className="min-w-0"><b className="block truncate">{r.name || r.status}</b><span className="text-xs text-slate-500">{r.plan || "Audit"} · {r.day.slice(5)}</span></span>
                  <a href={r.whatsapp} target="_blank" rel="noreferrer" className="btn-primary btn-sm shrink-0">WhatsApp</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nobody waiting in this range.</p>
          )}
        </Card>
      </div>
    </>
  );
}
