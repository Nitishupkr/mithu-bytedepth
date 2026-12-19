import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getBusinessDays, getSettings, totals } from "@/lib/data";
import { money } from "@/lib/format";
import { PageHead, Card } from "@/components/ui";
import { UnitEconomics, Tasks, WeekPlanner } from "@/components/HqClient";

export default async function HQ() {
  const { sb } = await requireUser();
  const now = new Date();
  const dayOfMonth = now.getDate();
  const [settings, biz, tasks] = await Promise.all([getSettings(), getBusinessDays(dayOfMonth), sb.from("tasks").select("id,text,done").order("created_at")]);
  const cur = settings.currency || "₹";
  const t = totals(biz.current);
  const rev = t.storeRevenue || t.metaRevenue;
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const pace = (rev / dayOfMonth) * dim;
  const tgt = settings.target ?? 0;
  const pctDone = tgt ? Math.min(100, (rev / tgt) * 100) : 0;
  const left = dim - dayOfMonth + 1;

  return (
    <>
      <PageHead title="Business HQ" sub="Know what every order leaves you, track the month's target and keep the week's priorities in one place." />
      <div className="mb-6"><WeekPlanner /></div>
      <div className="mb-6"><UnitEconomics initial={settings.ue} cur={cur} /></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`${now.toLocaleString("en", { month: "long" })} target`} sub={t.storeRevenue ? "Total store revenue, month to date" : "Meta-attributed revenue, month to date (add store sales for the full picture)"}>
          {tgt ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4"><div className="text-xs text-slate-500 font-semibold">So far</div><div className="num text-[26px] font-bold">{money(rev, cur)}</div><div className="text-xs text-slate-500">of {money(tgt, cur)}</div></div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4"><div className="text-xs text-slate-500 font-semibold">On pace for</div><div className="num text-[26px] font-bold">{money(pace, cur)}</div><div className={`text-xs font-semibold ${pace >= tgt ? "text-emerald-600" : "text-rose-600"}`}>{pace >= tgt ? "On track" : `Short by ${money(tgt - pace, cur)}`}</div></div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4"><div className="text-xs text-slate-500 font-semibold">Needed per day</div><div className="num text-[26px] font-bold">{money(Math.max(0, (tgt - rev) / left), cur)}</div><div className="text-xs text-slate-500">{left} days left</div></div>
              </div>
              <div className="mt-5 h-4 rounded-full bg-brand/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-brand to-[#7ea0ff]" style={{ width: `${pctDone}%` }} /></div>
              <div className="flex justify-between text-xs text-slate-500 mt-1"><span>{pctDone.toFixed(0)}% done</span><span>{((dayOfMonth / dim) * 100).toFixed(0)}% of the month gone</span></div>
            </>
          ) : (
            <p className="text-slate-500">Set a monthly revenue target in <Link className="text-brand underline" href="/settings">Settings</Link> to track pace here.</p>
          )}
        </Card>
        <Tasks tasks={tasks.data ?? []} />
      </div>
    </>
  );
}
