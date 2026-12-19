"use client";
import { useRef, useState } from "react";
import { Check, Sparkles, Search, ExternalLink, Plus, Trash2, Wand2, Camera, Film, Upload, Music2, CheckCircle2, Loader2, Clapperboard, ArrowRight } from "lucide-react";
import type { Clip, Project, Script, Shot } from "./types";
import { research, writeScript, planShots, analyseClip, analyseReference } from "./ai";
import { putFile, removeFile } from "./files";
import { researchPrompt, shotsPrompt, parseResearchScript, parseShots, openInClaude } from "./handoff";

export type StepProps = {
  p: Project;
  set: (fn: (p: Project) => Project) => void;
  brand: string;
  files: Map<string, Blob>;
  setFiles: (fn: (m: Map<string, Blob>) => Map<string, Blob>) => void;
  next: () => void;
  projectKey: string;
  gemini: boolean;
};

const LENGTHS = ["15 sec", "30 sec", "45 sec", "60 sec", "90 sec"];

export function useRun() {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy("");
  };
  return { busy, err, run, setErr };
}

export const Err = ({ msg }: { msg: string }) => (msg ? <p className="mt-3 rounded-2xl bg-rose-50 border border-rose-600/40 px-4 py-2.5 text-sm text-rose-700" role="alert">{msg}</p> : null);

export const Tile = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={`rounded-2xl bg-white/[0.05] border border-white/10 p-4 ${className}`}>{children}</div>;

const Spin = () => <Loader2 size={16} className="animate-spin" />;

/** Run a prompt in the creator's own Claude (with web search), then paste the answer back. */
export function ClaudeHandoff({ title, prompt, onImport, disabled, note }: { title: string; prompt: () => string; onImport: (text: string) => void; disabled?: boolean; note?: string }) {
  const [text, setText] = useState("");
  const [opened, setOpened] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-3">
      <div className="flex items-start gap-3">
        <span className="num size-7 shrink-0 rounded-full glass-deep grid place-items-center text-xs">1</span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-[15px]">{title}</div>
          <p className="text-xs text-slate-500 mt-0.5">{note ?? "Opens claude.ai with the prompt ready. Turn on web search there, then send it."}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <button type="button" className="btn-primary btn-sm" disabled={disabled} onClick={() => { openInClaude(prompt()); setOpened(true); }}><ExternalLink size={14} /> Open in Claude</button>
            <button type="button" className="btn-ghost btn-sm" disabled={disabled} onClick={() => { void navigator.clipboard.writeText(prompt()); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy prompt"}</button>
          </div>
        </div>
      </div>
      <div className={`flex items-start gap-3 transition-opacity ${opened || text ? "" : "opacity-70"}`}>
        <span className="num size-7 shrink-0 rounded-full glass-deep grid place-items-center text-xs">2</span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-[15px]">Paste Claude's whole answer</div>
          <textarea aria-label="Claude's answer" className="field mt-2 !min-h-[96px] text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste everything, including the ```json block at the end" />
          <button type="button" className="btn-primary btn-sm mt-2" disabled={!text.trim()} onClick={() => { setErr(""); try { onImport(text); setText(""); } catch (e) { setErr((e as Error).message); } }}><Check size={14} /> Bring it into Mithu</button>
          <Err msg={err} />
        </div>
      </div>
    </div>
  );
}

/* ---------------- 1. idea + research ---------------- */
export function IdeaStep({ p, set, brand, next, gemini }: StepProps) {
  const { busy, err, run } = useRun();
  const r = p.research;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form
        className="card p-5 md:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (p.idea.trim()) run("research", async () => { const res = await research(brand, p.idea); set((x) => ({ ...x, research: res })); });
        }}
      >
        <label className="label !mt-0" htmlFor="lab-idea">Your idea</label>
        <textarea id="lab-idea" className="field" value={p.idea} onChange={(e) => { const v = e.target.value; set((x) => ({ ...x, idea: v })); }} placeholder="e.g. 3 mistakes that made my first Meta ads lose money" />
        <label className="label" htmlFor="lab-len">Length</label>
        <div className="flex flex-wrap gap-2" id="lab-len">
          {LENGTHS.map((l) => (
            <button type="button" key={l} onClick={() => set((x) => ({ ...x, length: l }))} className={`rounded-full px-4 min-h-10 text-sm font-semibold transition-all ${p.length === l ? "btn-primary !min-h-10 !px-4" : "glass text-slate-600 hover:text-brand"}`}>{l}</button>
          ))}
        </div>
        <div className="mt-6 rounded-[22px] bg-white/[0.05] border border-white/10 p-4">
          <ClaudeHandoff
            title="Research + script in your Claude"
            disabled={!p.idea.trim()}
            prompt={() => researchPrompt(brand, p)}
            onImport={(text) => { const r = parseResearchScript(text); set((x) => ({ ...x, research: r.research ?? x.research, script: r.script ?? x.script, shots: r.script ? undefined : x.shots })); }}
          />
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {gemini && <button className="btn-ghost btn-sm" disabled={!!busy || !p.idea.trim()}>{busy ? <><Spin /> Researching…</> : <><Search size={14} /> Research with Gemini</>}</button>}
          <button type="button" className="btn-ghost btn-sm" disabled={!!busy || !p.idea.trim()} onClick={() => next()}>Skip to the script <ArrowRight size={14} /></button>
        </div>
        <Err msg={err} />
      </form>

      <div className="card p-5 md:p-6 min-h-[320px]">
        {!r ? (
          <div className="h-full grid place-items-center text-center py-10">
            <div>
              <div className="mx-auto size-14 rounded-2xl glass-deep grid place-items-center"><Sparkles size={24} /></div>
              <h3 className="text-xl font-semibold mt-4">Research comes first</h3>
              <p className="text-sm text-slate-500 mt-1.5 max-w-[46ch] mx-auto">Open the prompt in your Claude. It searches what's working in Meta ads, Reels, Shorts and TikTok for your topic, then writes the script. Paste the answer back and it all lands here, ready to edit.</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="text-[20px] font-semibold">What's working right now</h2>
              <span className={`pill ${r.grounded ? "" : "!text-amber-700"}`}>{r.grounded ? "Researched on the web" : "From Gemini's knowledge"}</span>
            </div>
            <p className="text-[15px] text-slate-700">{r.summary}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Tile>
                <h3 className="label !mt-0">Angles that win</h3>
                <ul className="grid gap-2 text-sm">{r.angles.map((a, i) => <li key={i}><b className="text-ink">{a.name}.</b> <span className="text-slate-600">{a.why}</span></li>)}</ul>
              </Tile>
              <Tile>
                <h3 className="label !mt-0">Hook patterns</h3>
                <ul className="grid gap-2 text-sm text-slate-700">{r.hooks.map((h, i) => <li key={i}>“{h}”</li>)}</ul>
              </Tile>
              <Tile>
                <h3 className="label !mt-0">Seen in winning Meta ads</h3>
                <ul className="grid gap-1.5 text-sm text-slate-700 list-disc pl-4">{r.adPatterns.map((h, i) => <li key={i}>{h}</li>)}</ul>
              </Tile>
              <Tile>
                <h3 className="label !mt-0">Avoid</h3>
                <ul className="grid gap-1.5 text-sm text-slate-700 list-disc pl-4">{r.avoid.map((h, i) => <li key={i}>{h}</li>)}</ul>
              </Tile>
            </div>
            <Tile>
              <h3 className="label !mt-0">See real ads in Meta Ad Library</h3>
              <div className="flex flex-wrap gap-2">
                {r.searchTerms.map((t) => (
                  <a key={t} className="pill hover:!text-white hover:!bg-brand" target="_blank" rel="noreferrer" href={`https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IN&media_type=video&q=${encodeURIComponent(t)}&search_type=keyword_unordered`}>
                    {t} <ExternalLink size={12} />
                  </a>
                ))}
              </div>
              {r.sources.length > 0 && (
                <div className="mt-3 text-xs text-slate-500">Sources: {r.sources.map((s, i) => <a key={i} className="underline hover:text-brand mr-2" target="_blank" rel="noreferrer" href={s.url}>{s.title}</a>)}</div>
              )}
            </Tile>
            <button className="btn-primary justify-self-start" onClick={next}>{p.script ? "Edit the script" : "Write the script"} <ArrowRight size={16} /></button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- 2. script ---------------- */
export function ScriptStep({ p, set, brand, next, gemini }: StepProps) {
  const { busy, err, run } = useRun();
  const s = p.script;
  const edit = (fn: (s: Script) => Script) => set((x) => (x.script ? { ...x, script: fn(x.script) } : x));
  const gen = () => run("script", async () => { const sc = await writeScript(brand, p); set((x) => ({ ...x, script: sc, shots: undefined })); });
  if (!s)
    return (
      <div className="card p-8 text-center">
        <div className="mx-auto size-14 rounded-2xl glass-deep grid place-items-center"><Wand2 size={24} /></div>
        <h2 className="text-2xl font-semibold mt-4">Turn the idea into a script</h2>
        <p className="text-slate-500 mt-1.5 max-w-[52ch] mx-auto">Three hooks, timed beats with on-screen text, a CTA and the caption, researched in your Claude.</p>
        <div className="text-left max-w-xl mx-auto mt-6 rounded-[22px] bg-white/[0.05] border border-white/10 p-4">
          <ClaudeHandoff title="Research + script in your Claude" disabled={!p.idea.trim()} prompt={() => researchPrompt(brand, p)} onImport={(text) => { const r = parseResearchScript(text); if (!r.script) throw new Error("No script found in what you pasted."); set((x) => ({ ...x, research: r.research ?? x.research, script: r.script, shots: undefined })); }} />
        </div>
        {!p.idea.trim() && <p className="text-sm text-slate-500 mt-3">Add your idea in step 1 first.</p>}
        {gemini && <button className="btn-ghost btn-sm mt-4" disabled={!!busy || !p.idea.trim()} onClick={gen}>{busy ? <><Spin /> Writing…</> : <><Sparkles size={14} /> Or write it with Gemini</>}</button>}
        <Err msg={err} />
      </div>
    );
  return (
    <div className="grid gap-5">
      <div className="card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-[20px] font-semibold">Pick your hook</h2>
          {gemini && <button className="btn-ghost btn-sm" disabled={!!busy} onClick={gen}>{busy ? <Spin /> : <Sparkles size={14} />} Rewrite with Gemini</button>}
        </div>
        <div className="grid gap-2 md:grid-cols-3">
          {s.hooks.map((h, i) => (
            <div key={i} className={`rounded-2xl p-3 border transition-all ${s.hook === i ? "glass-deep" : "bg-white/[0.05] border-white/10"}`}>
              <button className={`text-xs font-semibold uppercase tracking-wider ${s.hook === i ? "text-white/80" : "text-brand"}`} onClick={() => edit((x) => ({ ...x, hook: i }))}>{s.hook === i ? "✓ Using this hook" : `Use hook ${i + 1}`}</button>
              <textarea aria-label={`Hook ${i + 1}`} className={`mt-1 w-full bg-transparent outline-none resize-none text-[15px] font-semibold leading-snug ${s.hook === i ? "text-white" : "text-ink"}`} rows={3} value={h} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, hooks: x.hooks.map((y, k) => (k === i ? v : y)) })); }} />
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5 md:p-6">
        <h2 className="text-[20px] font-semibold mb-1">Script</h2>
        <p className="text-sm text-slate-500 mb-4">Edit anything. Your changes are saved and used for the shots and the edit.</p>
        <div className="grid gap-3">
          {s.beats.map((b, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-[90px_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-start rounded-2xl bg-white/[0.05] border border-white/10 p-3">
              <input aria-label="Time" className="field !min-h-9 !px-3 text-sm font-semibold" value={b.time} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, beats: x.beats.map((y, k) => (k === i ? { ...y, time: v } : y)) })); }} />
              <textarea aria-label="Spoken line" className="field !min-h-[72px] text-[15px]" value={b.line} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, beats: x.beats.map((y, k) => (k === i ? { ...y, line: v } : y)) })); }} />
              <textarea aria-label="On-screen text" className="field !min-h-[72px] text-sm font-semibold" placeholder="On-screen text" value={b.onScreen} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, beats: x.beats.map((y, k) => (k === i ? { ...y, onScreen: v } : y)) })); }} />
              <textarea aria-label="Visual" className="field !min-h-[72px] text-sm" placeholder="Visual" value={b.visual} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, beats: x.beats.map((y, k) => (k === i ? { ...y, visual: v } : y)) })); }} />
              <button aria-label="Remove beat" className="size-9 grid place-items-center rounded-full text-slate-400 hover:text-rose-600 hover:bg-white/10" onClick={() => edit((x) => ({ ...x, beats: x.beats.filter((_, k) => k !== i) }))}><Trash2 size={16} /></button>
            </div>
          ))}
          <button className="btn-ghost btn-sm justify-self-start" onClick={() => edit((x) => ({ ...x, beats: [...x.beats, { time: "", line: "", onScreen: "", visual: "" }] }))}><Plus size={14} /> Add a beat</button>
        </div>
        <div className="grid gap-3 md:grid-cols-2 mt-5">
          <div>
            <label className="label" htmlFor="lab-cta">Call to action</label>
            <input id="lab-cta" className="field" value={s.cta} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, cta: v })); }} />
            <label className="label" htmlFor="lab-tags">Hashtags</label>
            <input id="lab-tags" className="field" value={s.hashtags} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, hashtags: v })); }} />
          </div>
          <div>
            <label className="label" htmlFor="lab-cap">Instagram caption</label>
            <textarea id="lab-cap" className="field !min-h-[136px]" value={s.caption} onChange={(e) => { const v = e.target.value; edit((x) => ({ ...x, caption: v })); }} />
          </div>
        </div>
        <button className="btn-primary mt-5" onClick={next}>Looks good: plan my shots <ArrowRight size={16} /></button>
      </div>
      <Err msg={err} />
    </div>
  );
}

/* ---------------- 3. shots ---------------- */
function FrameSketch({ framing }: { framing: string }) {
  const f = framing.toLowerCase();
  const r = f.includes("extreme") ? 34 : f.includes("close") ? 24 : f.includes("medium") ? 15 : f.includes("wide") ? 8 : 13;
  const cy = f.includes("top") ? 40 : 30 + r * 0.6;
  return (
    <svg viewBox="0 0 54 96" className="w-[54px] h-[96px] shrink-0 rounded-xl glass-deep" aria-hidden>
      <g stroke="#ffffff33"><line x1="18" y1="0" x2="18" y2="96" /><line x1="36" y1="0" x2="36" y2="96" /><line x1="0" y1="32" x2="54" y2="32" /><line x1="0" y1="64" x2="54" y2="64" /></g>
      <circle cx="27" cy={cy} r={r * 0.55} fill="#ffffffcc" />
      <rect x={27 - r * 0.95} y={cy + r * 0.6} width={r * 1.9} height={96} rx={r * 0.5} fill="#ffffff88" />
    </svg>
  );
}

export function ShotsStep({ p, set, brand, next, gemini }: StepProps) {
  const { busy, err, run } = useRun();
  const gen = () => run("shots", async () => { const shots = await planShots(brand, p); set((x) => ({ ...x, shots })); });
  const shots = p.shots;
  const toggle = (i: number) => set((x) => ({ ...x, shots: x.shots?.map((s, k) => (k === i ? { ...s, done: !s.done } : s)) }));
  if (!shots)
    return (
      <div className="card p-8 text-center">
        <div className="mx-auto size-14 rounded-2xl glass-deep grid place-items-center"><Camera size={24} /></div>
        <h2 className="text-2xl font-semibold mt-4">Shots and angles</h2>
        <p className="text-slate-500 mt-1.5 max-w-[52ch] mx-auto">A numbered shot list from your final script: framing, angle, movement, where to put the phone, and B-roll that makes it look premium.</p>
        <div className="text-left max-w-xl mx-auto mt-6 rounded-[22px] bg-white/[0.05] border border-white/10 p-4">
          <ClaudeHandoff title="Shot list in your Claude" note="Uses your edited script. Opens claude.ai with the prompt ready." disabled={!p.script} prompt={() => shotsPrompt(brand, p)} onImport={(text) => { const shots = parseShots(text); set((x) => ({ ...x, shots })); }} />
        </div>
        {gemini && <button className="btn-ghost btn-sm mt-4" disabled={!!busy || !p.script} onClick={gen}>{busy ? <><Spin /> Planning shots…</> : <><Clapperboard size={14} /> Or plan them with Gemini</>}</button>}
        {!p.script && <p className="text-sm text-slate-500 mt-3">Write the script first.</p>}
        <Err msg={err} />
      </div>
    );
  const done = shots.filter((s) => s.done).length;
  return (
    <div className="grid gap-5">
      <div className="card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold">Shot list</h2>
            <p className="text-sm text-slate-500">Tick shots off as you film. {done}/{shots.length} done · about {Math.round(shots.reduce((a, s) => a + (s.seconds || 0), 0))}s of footage</p>
          </div>
          <div className="flex gap-2">
            {gemini && <button className="btn-ghost btn-sm" disabled={!!busy} onClick={gen}>{busy ? <Spin /> : <Sparkles size={14} />} Redo with Gemini</button>}
            <button className="btn-ghost btn-sm" onClick={() => set((x) => ({ ...x, shots: undefined }))}>Redo in Claude</button>
            <button className="btn-primary btn-sm" onClick={next}>I've shot it <ArrowRight size={14} /></button>
          </div>
        </div>
        <div className="h-2 rounded-full bg-white/10 mt-4 overflow-hidden"><div className="h-full bg-gradient-to-r from-brand to-sky-400 transition-all" style={{ width: `${(done / Math.max(1, shots.length)) * 100}%` }} /></div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {shots.map((s: Shot, i) => (
          <div key={i} className={`card p-4 flex gap-4 transition-opacity ${s.done ? "opacity-60" : ""}`}>
            <FrameSketch framing={s.framing} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-[16px] leading-snug"><span className="num text-brand mr-1.5">{String(s.n).padStart(2, "0")}</span>{s.name}</h3>
                <button aria-label={s.done ? "Mark not shot" : "Mark shot"} onClick={() => toggle(i)} className={`shrink-0 size-8 grid place-items-center rounded-full ${s.done ? "bg-emerald-500 text-white" : "glass text-slate-400 hover:text-emerald-600"}`}><CheckCircle2 size={18} /></button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="pill">{s.framing}</span><span className="pill">{s.angle}</span><span className="pill">{s.movement}</span><span className="pill">{s.seconds}s</span>
              </div>
              <p className="text-sm mt-2 text-slate-700"><b>Phone:</b> {s.phone}</p>
              {s.line && <p className="text-sm mt-1 italic text-slate-600">“{s.line}”</p>}
              <p className="text-xs mt-2 text-brand font-medium">Pro tip: {s.tip}</p>
            </div>
          </div>
        ))}
      </div>
      <Err msg={err} />
    </div>
  );
}

/* ---------------- 4. footage + references ---------------- */
const fmtSize = (b: number) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b > 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const newId = () => "c" + Math.random().toString(36).slice(2, 10);

export function FootageStep({ p, set, brand, files, setFiles, next, projectKey, gemini }: StepProps) {
  const { err, run, setErr } = useRun();
  const [status, setStatus] = useState<Record<string, string>>({});
  const musicInput = useRef<HTMLInputElement>(null);

  async function add(list: FileList | null, kind: Clip["kind"]) {
    if (!list) return;
    const added: Clip[] = [];
    for (const f of Array.from(list)) {
      if (!f.type.startsWith("video/")) continue;
      const existing = p.clips.find((c) => c.name === f.name && c.size === f.size && c.kind === kind);
      const id = existing?.id ?? newId();
      await putFile(id, f);
      setFiles((m) => new Map(m).set(id, f));
      if (!existing) added.push({ id, name: f.name, size: f.size, kind });
    }
    if (added.length) set((x) => ({ ...x, clips: [...x.clips, ...added] }));
  }

  async function analyse(c: Clip) {
    const file = files.get(c.id);
    if (!file) throw new Error(`Add "${c.name}" again on this device first.`);
    const st = (s: string) => setStatus((m) => ({ ...m, [c.id]: s }));
    try {
      if (c.kind === "footage") {
        const analysis = await analyseClip(brand, p, file, c, st);
        set((x) => ({ ...x, clips: x.clips.map((y) => (y.id === c.id ? { ...y, analysis } : y)) }));
      } else {
        const style = await analyseReference(brand, file, c, st);
        set((x) => ({ ...x, clips: x.clips.map((y) => (y.id === c.id ? { ...y, style } : y)) }));
      }
    } finally {
      st("");
    }
  }

  const pending = p.clips.filter((c) => !(c.kind === "footage" ? c.analysis : c.style));
  const analyseAll = () => run("all", async () => { for (const c of pending) await analyse(c); });
  const anyBusy = Object.values(status).some(Boolean);
  const ready = p.clips.some((c) => c.kind === "footage" && c.analysis);
  const musicKey = `music-${projectKey}`;

  const Zone = ({ kind, title, sub, icon }: { kind: Clip["kind"]; title: string; sub: string; icon: React.ReactNode }) => {
    const clips = p.clips.filter((c) => c.kind === kind);
    return (
      <div className="card p-5 md:p-6">
        <label
          className="block rounded-[22px] border-2 border-dashed border-brand/30 bg-white/[0.03] hover:bg-white/[0.07] transition-colors p-6 text-center cursor-pointer"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files, kind); }}
        >
          <input type="file" accept="video/*" multiple className="sr-only" onChange={(e) => { void add(e.target.files, kind); e.target.value = ""; }} />
          <div className="mx-auto size-12 rounded-2xl glass-deep grid place-items-center">{icon}</div>
          <h3 className="text-lg font-semibold mt-3">{title}</h3>
          <p className="text-sm text-slate-500 mt-1">{sub}</p>
          <span className="btn-ghost btn-sm mt-3 pointer-events-none"><Upload size={14} /> Choose videos</span>
        </label>
        <div className="grid gap-2 mt-4">
          {clips.map((c) => {
            const ok = kind === "footage" ? c.analysis : c.style;
            const missing = !files.has(c.id);
            return (
              <div key={c.id} className="rounded-2xl bg-white/[0.05] border border-white/10 p-3">
                <div className="flex items-center gap-3">
                  <div className={`size-9 shrink-0 rounded-xl grid place-items-center ${ok ? "bg-emerald-500 text-white" : "bg-sky text-brand"}`}>{status[c.id] ? <Spin /> : ok ? <CheckCircle2 size={18} /> : <Film size={16} />}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{c.name}</div>
                    <div className="text-xs text-slate-500">{fmtSize(c.size)}{c.analysis ? ` · ${c.analysis.duration.toFixed(1)}s · ${c.analysis.moments.length} usable moments` : ""}{missing ? " · not on this device, add it again" : ""}{status[c.id] ? ` · ${status[c.id]}` : ""}</div>
                  </div>
                  {!ok && !status[c.id] && !missing && <button className="btn-ghost btn-sm" disabled={anyBusy} onClick={() => run(c.id, () => analyse(c))}>Analyse</button>}
                  <button aria-label={`Remove ${c.name}`} className="size-8 grid place-items-center rounded-full text-slate-400 hover:text-rose-600" onClick={() => { void removeFile(c.id); setFiles((m) => { const n = new Map(m); n.delete(c.id); return n; }); set((x) => ({ ...x, clips: x.clips.filter((y) => y.id !== c.id), plan: x.plan ? { ...x.plan, segments: x.plan.segments.filter((s) => s.clipId !== c.id) } : x.plan })); }}><Trash2 size={15} /></button>
                </div>
                {c.analysis && <p className="text-xs text-slate-600 mt-2">{c.analysis.summary}{c.analysis.issues ? ` · ${c.analysis.issues}` : ""}</p>}
                {c.style && <p className="text-xs text-slate-600 mt-2">Cuts every ~{c.style.avgCutSeconds}s · {c.style.captionStyle} captions · {c.style.grade} look · {c.style.pacing}</p>}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="grid gap-5">
      {!gemini && (
        <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600 max-w-[70ch]"><b className="text-ink">Editing in your other Claude?</b> Skip this step. Footage analysis and automatic editing here need an optional free Gemini key.</p>
          <button className="btn-primary btn-sm" onClick={next}>Go to edit &amp; post <ArrowRight size={14} /></button>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Zone kind="footage" title="Your raw footage" sub="Every take you shot. Gemini watches each clip, transcribes it and finds the best moments." icon={<Film size={20} />} />
        <Zone kind="reference" title="Reference reels" sub="1-3 reels whose editing you love. Mithu copies their pace, captions, zooms and look." icon={<Sparkles size={20} />} />
      </div>
      <div className="card p-5 md:p-6 flex flex-wrap items-center gap-4 justify-between">
        <div className="text-sm text-slate-600 max-w-[60ch]">
          <b className="text-ink">Footage on Google Drive?</b> Open the Drive app, download the clips to this phone or laptop, then add them here. Clips stay on this device; only Gemini sees them, and Mithu deletes them from Gemini right after analysing.
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={musicInput} type="file" accept="audio/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; await putFile(musicKey, f); setFiles((m) => new Map(m).set(musicKey, f)); set((x) => ({ ...x, music: f.name })); e.target.value = ""; }} />
          <button className="btn-ghost btn-sm" onClick={() => musicInput.current?.click()}><Music2 size={14} /> {p.music ? `Music: ${p.music}` : "Add background music (optional)"}</button>
          {p.music && <button className="btn-ghost btn-sm" onClick={() => { void removeFile(musicKey); setFiles((m) => { const n = new Map(m); n.delete(musicKey); return n; }); set((x) => ({ ...x, music: undefined })); }}>Remove music</button>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {pending.length > 0 && gemini && <button className="btn-primary" disabled={anyBusy} onClick={() => { setErr(""); analyseAll(); }}>{anyBusy ? <><Spin /> Analysing…</> : <><Wand2 size={16} /> Analyse {pending.length} video{pending.length > 1 ? "s" : ""}</>}</button>}
        <button className={ready && !pending.length ? "btn-primary" : "btn-ghost"} disabled={!ready || anyBusy} onClick={next}>Edit my video <ArrowRight size={16} /></button>
      </div>
      <Err msg={err} />
    </div>
  );
}
