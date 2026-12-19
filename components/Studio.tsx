"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PILLARS, FORMATS, LENGTHS, GEAR, PLACES } from "@/lib/constants";
import { saveIdea } from "@/app/actions";
import { PlanView, planText, type Plan } from "./Plan";

const Select = ({ id, label, opts, value, onChange }: { id: string; label: string; opts: string[]; value: string; onChange: (v: string) => void }) => (
  <div>
    <label className="label" htmlFor={id}>{label}</label>
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</select>
  </div>
);

export function Studio({ initialIdea }: { initialIdea: string }) {
  const router = useRouter();
  const [f, setF] = useState({ idea: initialIdea, pillar: PILLARS[0], format: FORMATS[0], len: "30 sec", gear: GEAR[0], place: PLACES[0] });
  const [plan, setPlan] = useState<Plan | null>(null);
  const [ideas, setIdeas] = useState<{ title: string; hook: string; why: string }[]>([]);
  const [busy, setBusy] = useState<"" | "plan" | "ideas">("");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function call(kind: "plan" | "ideas") {
    setBusy(kind);
    setErr("");
    try {
      const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, input: f }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Something went wrong");
      if (kind === "plan") {
        setPlan(j);
        setSaved(false);
      } else setIdeas(j.ideas);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] items-start">
      <form className="card p-5 lg:sticky lg:top-6" onSubmit={(e) => { e.preventDefault(); if (f.idea.trim()) call("plan"); }}>
        <label className="label !mt-0" htmlFor="idea">Your idea</label>
        <textarea id="idea" className="field" value={f.idea} onChange={(e) => set("idea")(e.target.value)} placeholder="e.g. Why most D2C brands burn money on Meta ads in the first 3 months" />
        <div className="grid grid-cols-2 gap-3">
          <Select id="pillar" label="Pillar" opts={PILLARS} value={f.pillar} onChange={set("pillar")} />
          <Select id="format" label="Format" opts={FORMATS} value={f.format} onChange={set("format")} />
          <Select id="len" label="Length" opts={LENGTHS} value={f.len} onChange={set("len")} />
          <Select id="gear" label="Gear" opts={GEAR} value={f.gear} onChange={set("gear")} />
        </div>
        <Select id="place" label="Where you'll shoot" opts={PLACES} value={f.place} onChange={set("place")} />
        <div className="grid grid-cols-2 gap-2 mt-5">
          <button className="btn-primary" disabled={!!busy || !f.idea.trim()}>{busy === "plan" ? "Writing…" : "Generate plan"}</button>
          <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => call("ideas")}>{busy === "ideas" ? "Thinking…" : "Give me ideas"}</button>
        </div>
        {err && <p className="text-sm text-rose-600 mt-3" role="alert">{err}</p>}
        {ideas.length > 0 && (
          <div className="mt-5 grid gap-2">
            <div className="text-sm font-semibold">Tap an idea to use it</div>
            {ideas.map((i) => (
              <button type="button" key={i.title} onClick={() => set("idea")(`${i.title} — ${i.hook}`)} className="text-left rounded-xl border border-line p-3 hover:border-brand">
                <div className="font-semibold text-sm">{i.title}</div>
                <div className="text-xs text-brand mt-0.5">“{i.hook}”</div>
              </button>
            ))}
          </div>
        )}
      </form>

      <div className="card p-5 md:p-6 min-h-[420px]">
        {busy === "plan" ? (
          <div className="grid place-items-center h-80 text-center text-slate-500">
            <div><div className="mx-auto size-10 rounded-full border-4 border-sky border-t-brand animate-spin" /><p className="mt-4 font-semibold text-ink">Writing hooks, script and shot list…</p><p className="text-sm">Usually 20 to 40 seconds.</p></div>
          </div>
        ) : plan ? (
          <>
            <div className="flex flex-wrap gap-2 justify-end mb-2">
              <button
                className="btn-primary btn-sm"
                disabled={saved}
                onClick={async () => {
                  await saveIdea({ title: plan.title, idea: f.idea, pillar: f.pillar, format: f.format, stage: "Scripted", plan });
                  setSaved(true);
                  router.refresh();
                }}
              >
                {saved ? "Saved to board ✓" : "Save to board"}
              </button>
              <button className="btn-ghost btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(planText(plan)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? "Copied ✓" : "Copy all"}</button>
            </div>
            <PlanView p={plan} />
          </>
        ) : (
          <div className="grid place-items-center h-80 text-center">
            <div className="max-w-md">
              <h2 className="text-xl font-extrabold">Your shoot plan appears here</h2>
              <p className="text-slate-500 mt-2">3 hooks, a timed script, a numbered shot list with framing sketches and phone positions, lighting and audio setup, edit steps, a caption, and how to turn it into an ad.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
