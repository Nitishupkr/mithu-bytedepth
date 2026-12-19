"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveSettings, addTasks, toggleTask, deleteTask } from "@/app/actions";
import { unitEconomics, DEFAULT_UE, type UE } from "@/lib/econ";
import { money } from "@/lib/format";
import { Sparkles, X } from "lucide-react";

export function UnitEconomics({ initial, cur }: { initial?: UE; cur: string }) {
  const [u, setU] = useState<UE>(initial ?? DEFAULT_UE);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => { saveSettings({ ue: u }).catch(() => {}); }, 900);
    return () => clearTimeout(t);
  }, [u]);
  const e = unitEconomics(u);
  const fields: [keyof UE, string][] = [["aov", "Average order value"], ["cogs", "Product cost"], ["ship", "Shipping + packing"], ["fee", "Payment fee %"], ["rto", "Returns / RTO %"], ["cpa", "Ad cost per order"]];
  const rows: [string, number][] = [["Order value", u.aov], ["Product cost", -u.cogs], ["Shipping + packing", -u.ship], ["Payment fee", -e.feeAmt], ["Lost to returns / RTO", -e.rtoLoss], ["Ad cost per order", -u.cpa]];
  const max = Math.max(1, u.aov);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-5">
        <h2 className="font-bold">Your numbers per order</h2>
        <div className="grid grid-cols-2 gap-x-3">
          {fields.map(([k, l]) => (
            <div key={k}><label className="label" htmlFor={"ue-" + k}>{l}</label><input id={"ue-" + k} type="number" inputMode="decimal" className="field" value={u[k]} onChange={(ev) => setU((x) => ({ ...x, [k]: Number(ev.target.value) || 0 }))} /></div>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-3">{initial ? "Saved automatically." : "Starting values are examples. Type Bytedepth's real numbers; they save automatically."} Break-even ROAS here also drives the verdicts on the ads pages.</p>
      </section>
      <section className="card p-5">
        <h2 className="font-bold mb-4">What each order leaves you</h2>
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className={`rounded-2xl p-4 ${e.profit >= 0 ? "bg-brand" : "bg-rose-600"} text-white`}><div className="text-xs font-semibold opacity-80">Profit per order</div><div className="num text-[26px] font-bold">{money(e.profit, cur)}</div><div className="text-xs opacity-80">{e.margin.toFixed(0)}% of order</div></div>
          <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4"><div className="text-xs font-semibold text-slate-500">Break-even CPA</div><div className="num text-[26px] font-bold">{money(e.breakEvenCpa, cur)}</div><div className="text-xs text-slate-500">max ad cost per order</div></div>
          <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4"><div className="text-xs font-semibold text-slate-500">Break-even ROAS</div><div className="num text-[26px] font-bold">{e.breakEvenRoas ? e.breakEvenRoas.toFixed(2) + "×" : "—"}</div><div className="text-xs text-slate-500">below this, ads lose money</div></div>
        </div>
        <div className="grid gap-2.5">
          {rows.map(([l, v]) => (
            <div key={l} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] gap-3 items-center text-sm">
              <span>{l}</span>
              <div className="h-3 rounded-full bg-brand/10 overflow-hidden"><div className={`h-full rounded-full ${v >= 0 ? "bg-brand" : "bg-rose-400"}`} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div>
              <b className="tabular-nums">{money(v, cur)}</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Tasks({ tasks }: { tasks: { id: string; text: string; done: boolean }[] }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done));
  return (
    <section className="card p-5">
      <h2 className="font-bold">This week's priorities</h2>
      <form className="flex gap-2 my-3" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; const v = text; setText(""); start(() => addTasks([v])); }}>
        <input className="field" placeholder="Add a task, e.g. Shoot 3 reels on Saturday" value={text} onChange={(e) => setText(e.target.value)} aria-label="New task" />
        <button className="btn-primary" disabled={pending}>Add</button>
      </form>
      {sorted.length ? (
        <ul className="divide-y divide-line">
          {sorted.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2.5">
              <input type="checkbox" className="size-5 accent-[#2453e6]" checked={t.done} onChange={(e) => start(() => toggleTask(t.id, e.target.checked))} aria-label="Done" />
              <span className={`flex-1 ${t.done ? "line-through text-slate-400" : ""}`}>{t.text}</span>
              <button className="text-slate-400 hover:text-rose-600 size-9 grid place-items-center" onClick={() => start(() => deleteTask(t.id))} aria-label="Remove task"><X size={16} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-slate-500">No tasks yet. Use “Plan my week” for a starting list.</p>}
    </section>
  );
}

export function WeekPlanner() {
  const [r, setR] = useState<{ focus: string; insight: string; tasks: string[]; shootDay: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [added, setAdded] = useState(false);
  return (
    <section className="rounded-[32px] glass-deep p-6">
      <div className="flex flex-wrap justify-between gap-3 items-start">
        <div>
          <h2 className="text-xl font-extrabold flex items-center gap-2"><Sparkles size={20} /> Plan my week</h2>
          <p className="text-blue-100 text-sm mt-1">Mithu reads your sales, ads, Instagram and content board, then sets the week's focus, tasks and a batch shoot plan.</p>
        </div>
        <button
          className="btn bg-panel text-[#1d3fd6] hover:bg-blue-50"
          disabled={busy}
          onClick={async () => {
            setBusy(true); setErr("");
            try {
              const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "week", input: { range: "14" } }) });
              const j = await res.json();
              if (!res.ok) throw new Error(j.error);
              setR(j); setAdded(false);
            } catch (e) { setErr((e as Error).message || "Could not plan right now"); }
            setBusy(false);
          }}
        >{busy ? "Planning…" : r ? "Plan again" : "Plan my week"}</button>
      </div>
      {err && <p className="mt-3 text-sm text-rose-200" role="alert">{err}</p>}
      {r && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <div className="num text-[26px] font-bold">{r.focus}</div>
            <p className="text-blue-100 mt-2">{r.insight}</p>
            <div className="mt-4 rounded-2xl bg-white/10 p-4 text-sm"><b>Shoot day:</b> {r.shootDay}</div>
          </div>
          <div className="rounded-2xl bg-panel text-ink p-4">
            <ol className="list-decimal pl-5 grid gap-1.5 text-sm">{r.tasks.map((t) => <li key={t}>{t}</li>)}</ol>
            <button className="btn-primary btn-sm mt-4" disabled={added} onClick={async () => { await addTasks(r.tasks); setAdded(true); }}>{added ? "Added ✓" : "Add these to my tasks"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
