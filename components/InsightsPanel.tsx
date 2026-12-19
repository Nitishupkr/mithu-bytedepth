"use client";
import { useState } from "react";
import { Sparkles, TrendingUp, TrendingDown, Eye } from "lucide-react";

export type Insight = {
  headline: string;
  health: number;
  healthNote: string;
  insights: { title: string; detail: string; metric: string; tone: "good" | "bad" | "watch" }[];
  actions: { title: string; why: string; impact: "high" | "medium" | "low"; area: string }[];
  content: { title: string; hook: string; reason: string }[];
  missing: string[];
};

const TONE = {
  good: { cls: "border-emerald-200 bg-emerald-50/60", icon: TrendingUp, ic: "text-emerald-600" },
  bad: { cls: "border-rose-200 bg-rose-50/60", icon: TrendingDown, ic: "text-rose-600" },
  watch: { cls: "border-amber-200 bg-amber-50/60", icon: Eye, ic: "text-amber-600" },
};

export function InsightsPanel({ initial, at, range }: { initial: Insight | null; at: string | null; range: number }) {
  const [data, setData] = useState(initial);
  const [when, setWhen] = useState(at);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function run() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "insights", input: { range: String(range) } }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not get insights");
      setData(j);
      setWhen(new Date().toISOString());
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  const health = Math.max(0, Math.min(100, data?.health ?? 0));
  return (
    <section className="card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[19px] font-extrabold flex items-center gap-2"><Sparkles size={20} className="text-brand" /> Mithu insights</h2>
          <p className="text-sm text-slate-500 mt-0.5">Claude reads your ads, sales and Instagram together and tells you what to do next.{when && ` Last run ${new Date(when).toLocaleString()}.`}</p>
        </div>
        <button className="btn-primary" onClick={run} disabled={busy}>{busy ? "Analysing your numbers…" : data ? "Refresh insights" : "Generate insights"}</button>
      </div>
      {err && <p className="text-sm text-rose-600 mb-4" role="alert">{err}</p>}
      {!data ? (
        <div className="rounded-2xl bg-sky p-6 text-center text-slate-600">Press <b>Generate insights</b> for a health score, what changed, 5 priorities for this week and content ideas that double as ads. Takes about 30 seconds.</div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-[180px_minmax(0,1fr)] items-center mb-6">
            <div className="relative mx-auto size-[160px]">
              <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
                <circle cx="60" cy="60" r="50" stroke="#e8efff" strokeWidth="12" fill="none" />
                <circle cx="60" cy="60" r="50" stroke="#2453e6" strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={`${(health / 100) * 314} 314`} />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-center">
                <div><div className="display text-4xl font-extrabold">{health}</div><div className="text-xs text-slate-500">health score</div></div>
              </div>
            </div>
            <div>
              <p className="display text-[22px] md:text-[26px] font-extrabold leading-snug">{data.headline}</p>
              <p className="text-slate-500 mt-2">{data.healthNote}</p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 mb-6">
            {data.insights.map((i) => {
              const T = TONE[i.tone] ?? TONE.watch;
              return (
                <div key={i.title} className={`rounded-2xl border p-4 ${T.cls}`}>
                  <div className="flex items-center justify-between gap-2"><T.icon size={18} className={T.ic} /><span className="display font-extrabold text-lg">{i.metric}</span></div>
                  <h3 className="font-bold mt-2">{i.title}</h3>
                  <p className="text-sm text-slate-600 mt-1">{i.detail}</p>
                </div>
              );
            })}
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div>
              <h3 className="font-bold mb-3">Do this week</h3>
              <ol className="grid gap-2.5">
                {data.actions.map((a, i) => (
                  <li key={a.title} className="flex gap-3 rounded-xl border border-line p-3">
                    <span className="display grid place-items-center size-8 shrink-0 rounded-lg bg-brand text-white font-extrabold">{i + 1}</span>
                    <div className="min-w-0">
                      <div className="font-semibold">{a.title}</div>
                      <div className="text-sm text-slate-500">{a.why}</div>
                      <div className="mt-1.5 flex gap-1.5"><span className="pill">{a.area}</span><span className={`pill ${a.impact === "high" ? "!bg-brand !text-white" : ""}`}>{a.impact} impact</span></div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className="font-bold mb-3">Videos that would also work as ads</h3>
              <div className="grid gap-2.5">
                {data.content.map((c) => (
                  <a key={c.title} href={`/studio?idea=${encodeURIComponent(c.title + " — " + c.hook)}`} className="block rounded-2xl bg-white/[0.05] border border-white/10 p-3 hover:ring-2 hover:ring-brand/30">
                    <div className="font-semibold">{c.title}</div>
                    <div className="text-sm text-brand">“{c.hook}”</div>
                    <div className="text-xs text-slate-500 mt-1">{c.reason}</div>
                  </a>
                ))}
              </div>
              {data.missing.length > 0 && (
                <div className="mt-4 text-sm text-slate-500"><b className="text-ink">To sharpen this:</b> {data.missing.join("; ")}</div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
