"use client";
import { useState, useTransition } from "react";
import { PILLARS, FORMATS } from "@/lib/constants";
import { tagMedia, savePost, deletePost } from "@/app/actions";
import { ymd } from "@/lib/format";

export function PillarSelect({ id, value }: { id: string; value: string }) {
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Pillar"
      className={`field !min-h-9 !text-sm !py-1 ${pending ? "opacity-60" : ""}`}
      value={PILLARS.includes(v) ? v : ""}
      onChange={(e) => { const p = e.target.value; setV(p); start(() => tagMedia(id, p)); }}
    >
      <option value="" disabled>Tag pillar…</option>
      {PILLARS.map((p) => <option key={p}>{p}</option>)}
    </select>
  );
}

type P = { id?: string; date?: string; title?: string; pillar?: string; format?: string; views?: number; reach?: number; likes?: number; comments?: number; saves?: number; shares?: number; follows?: number };
const FIELDS: [keyof P, string][] = [["views", "Views"], ["reach", "Accounts reached"], ["likes", "Likes"], ["comments", "Comments"], ["saves", "Saves"], ["shares", "Shares"], ["follows", "Follows"]];

export function PostEditor({ post, label = "Log a post" }: { post?: P; label?: string }) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(false);
  const p = post ?? {};
  return (
    <>
      <button className={post ? "btn-ghost btn-sm" : "btn-primary"} onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="fixed inset-0 z-50 bg-navy/50 grid place-items-center p-4" onClick={() => setOpen(false)}>
          <form
            className="bg-white rounded-3xl w-full max-w-2xl max-h-[88vh] overflow-auto p-6"
            onClick={(e) => e.stopPropagation()}
            action={async (fd) => { await savePost(fd); setOpen(false); }}
          >
            <div className="flex justify-between items-center"><h2 className="text-xl font-extrabold">{post ? "Edit post" : "Log a post"}</h2><button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>Close</button></div>
            <p className="text-sm text-slate-500 mt-1">Instagram › your post › View insights.</p>
            <input type="hidden" name="id" value={p.id ?? ""} />
            <div className="grid sm:grid-cols-[10rem_1fr] gap-3">
              <div><label className="label" htmlFor="pd">Posted on</label><input id="pd" name="posted_on" type="date" className="field" defaultValue={p.date ?? ymd(new Date())} required /></div>
              <div><label className="label" htmlFor="pt">Post</label><input id="pt" name="title" className="field" defaultValue={p.title} required /></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className="label" htmlFor="pp">Pillar</label><select id="pp" name="pillar" className="field" defaultValue={p.pillar ?? PILLARS[0]}>{PILLARS.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div><label className="label" htmlFor="pf">Format</label><select id="pf" name="format" className="field" defaultValue={p.format ?? FORMATS[0]}>{FORMATS.map((x) => <option key={x}>{x}</option>)}</select></div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {FIELDS.map(([k, l]) => <div key={k}><label className="label" htmlFor={"p_" + k}>{l}</label><input id={"p_" + k} name={k} type="number" min="0" inputMode="numeric" className="field" defaultValue={(p[k] as number) ?? ""} /></div>)}
            </div>
            <div className="flex gap-2 mt-5">
              <button className="btn-primary">Save</button>
              {p.id && <button type="button" className="btn-ghost !text-rose-600" onClick={async () => { if (!armed) return setArmed(true); await deletePost(p.id!); setOpen(false); }}>{armed ? "Tap again to delete" : "Delete"}</button>}
            </div>
          </form>
        </div>
      )}
    </>
  );
}
