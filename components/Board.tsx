"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { STAGES, PILLARS } from "@/lib/constants";
import { saveIdea, deleteIdea } from "@/app/actions";
import { ymd } from "@/lib/format";
import { PlanView, type Plan } from "./Plan";

export type Idea = { id: string; title: string; idea: string; pillar: string; format: string; stage: string; planned_date: string | null; plan: Plan | null };

export function Board({ ideas: initial }: { ideas: Idea[] }) {
  const router = useRouter();
  const [ideas, setIdeas] = useState(initial);
  const [open, setOpen] = useState<Idea | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [, start] = useTransition();

  async function move(id: string, stage: string) {
    setIdeas((xs) => xs.map((x) => (x.id === id ? { ...x, stage } : x)));
    const it = ideas.find((x) => x.id === id);
    if (it) start(async () => { await saveIdea({ id, title: it.title, stage }); router.refresh(); });
  }

  const today = new Date();
  const days = Array.from({ length: 14 }, (_, k) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + k));

  return (
    <>
      <div className="flex justify-end mb-4">
        <button className="btn-primary" onClick={() => setOpen({ id: "", title: "", idea: "", pillar: PILLARS[0], format: "", stage: "Idea", planned_date: null, plan: null })}>New idea</button>
      </div>
      <div className="grid grid-flow-col auto-cols-[minmax(240px,1fr)] gap-4 overflow-x-auto pb-3">
        {STAGES.map((st) => {
          const items = ideas.filter((i) => (i.stage || "Idea") === st);
          return (
            <div
              key={st}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag) move(drag, st); setDrag(null); }}
              className={`rounded-2xl border border-line p-3 min-h-[320px] ${st === "Posted" ? "bg-sky/60" : "bg-white"}`}
            >
              <div className="flex justify-between items-center mb-3 px-1"><h2 className="font-bold">{st}</h2><span className="pill">{items.length}</span></div>
              <div className="grid gap-2">
                {items.map((i) => (
                  <button
                    key={i.id}
                    draggable
                    onDragStart={() => setDrag(i.id)}
                    onClick={() => setOpen(i)}
                    className="text-left rounded-xl border border-line bg-white p-3 hover:border-brand shadow-[0_1px_2px_rgba(11,31,75,0.05)]"
                  >
                    <div className="font-semibold text-sm">{i.title}</div>
                    <div className="flex flex-wrap gap-1 mt-2"><span className="pill">{i.pillar}</span>{i.planned_date && <span className="pill !bg-brand !text-white">{i.planned_date.slice(5)}</span>}{i.plan && <span className="pill">script ✓</span>}</div>
                  </button>
                ))}
                {!items.length && <p className="text-sm text-slate-400 px-1">Drop cards here</p>}
              </div>
            </div>
          );
        })}
      </div>

      <section className="card p-5 mt-6">
        <h2 className="font-bold">Next 14 days</h2>
        <p className="text-sm text-slate-500">Aim for 3 to 4 posts a week, mixing educational reels with aesthetic films.</p>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mt-4">
          {days.map((d, k) => {
            const ds = ymd(d);
            const items = ideas.filter((i) => i.planned_date === ds);
            return (
              <div key={ds} className={`rounded-xl border p-2 min-h-20 text-xs ${k === 0 ? "border-brand" : "border-line"}`}>
                <b className="block text-[13px]">{d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}</b>
                {items.map((i) => <span key={i.id} className="block truncate mt-1 rounded-md bg-sky text-brand px-1.5 py-0.5" title={i.title}>{i.title}</span>)}
              </div>
            );
          })}
        </div>
      </section>

      {open && (
        <div className="fixed inset-0 z-50 bg-navy/50 grid place-items-center p-4" onClick={() => setOpen(null)}>
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[88vh] overflow-auto p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const row = await saveIdea({ id: open.id || undefined, title: String(fd.get("title") || "Untitled"), idea: String(fd.get("idea") || ""), pillar: String(fd.get("pillar")), stage: String(fd.get("stage")), planned_date: String(fd.get("planned_date") || "") || null });
                setIdeas((xs) => (open.id ? xs.map((x) => (x.id === open.id ? { ...x, ...row } : x)) : [row as Idea, ...xs]));
                setOpen(null);
                router.refresh();
              }}
            >
              <div className="flex justify-between items-center"><h2 className="text-xl font-extrabold">{open.id ? "Edit video" : "New idea"}</h2><button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(null)}>Close</button></div>
              <label className="label" htmlFor="b-title">Title</label>
              <input id="b-title" name="title" className="field" defaultValue={open.title} required />
              <label className="label" htmlFor="b-idea">Idea / notes</label>
              <textarea id="b-idea" name="idea" className="field" defaultValue={open.idea} />
              <div className="grid sm:grid-cols-3 gap-3">
                <div><label className="label" htmlFor="b-pillar">Pillar</label><select id="b-pillar" name="pillar" className="field" defaultValue={open.pillar}>{PILLARS.map((p) => <option key={p}>{p}</option>)}</select></div>
                <div><label className="label" htmlFor="b-stage">Stage</label><select id="b-stage" name="stage" className="field" defaultValue={open.stage}>{STAGES.map((p) => <option key={p}>{p}</option>)}</select></div>
                <div><label className="label" htmlFor="b-date">Planned post date</label><input id="b-date" name="planned_date" type="date" className="field" defaultValue={open.planned_date ?? ""} /></div>
              </div>
              <div className="flex flex-wrap gap-2 mt-5">
                <button className="btn-primary">Save</button>
                {!open.plan && <a className="btn-ghost" href={`/studio?idea=${encodeURIComponent(open.title + (open.idea ? "\n" + open.idea : ""))}`}>Write shoot plan</a>}
                {open.id && <DeleteBtn onConfirm={async () => { await deleteIdea(open.id); setIdeas((xs) => xs.filter((x) => x.id !== open.id)); setOpen(null); }} />}
              </div>
            </form>
            {open.plan && <div className="border-t border-line mt-6 pt-6"><PlanView p={open.plan} /></div>}
          </div>
        </div>
      )}
    </>
  );
}

function DeleteBtn({ onConfirm }: { onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return <button type="button" className="btn-ghost !text-rose-600" onClick={() => (armed ? onConfirm() : setArmed(true))}>{armed ? "Tap again to delete" : "Delete"}</button>;
}
