"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Wand2, Download, Sparkles, Loader2, Copy, Send, RotateCcw, Clapperboard, ExternalLink } from "lucide-react";
import { Renderer, pickMime } from "./renderer";
import { planEdit, reviseEdit, sanitizePlan } from "./ai";
import { captionFont } from "./fonts";
import { Err, Tile, useRun, type StepProps } from "./Steps";
import { editBrief, openInClaude } from "./handoff";
import { planDuration, type CaptionStyle, type EditPlan, type Grade } from "./types";

const QUICK = ["Make the hook punchier and faster", "Cut it under 20 seconds", "Faster cuts, more energy", "Add more zoom punch-ins", "Remove the slow part in the middle", "Use clean subtitles instead"];
const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const CAPTIONS: { v: CaptionStyle; l: string }[] = [{ v: "bold-pop", l: "Bold pop" }, { v: "clean", l: "Clean" }, { v: "boxed", l: "Boxed" }, { v: "none", l: "Off" }];
const GRADES: Grade[] = ["none", "warm", "cool", "punchy", "film", "bw"];
const SEG_COLORS = ["#2f5bff", "#5f86ff", "#1a2f86", "#7aa2ff", "#3b4fd8", "#94b4ff"];

function cssFont(v: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const f = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  return f || fallback;
}

export function EditStep({ p, set, brand, files, gemini }: StepProps) {
  const { busy, err, run } = useRun();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rRef = useRef<Renderer | null>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [ask, setAsk] = useState("");
  const [rec, setRec] = useState<{ progress: number } | null>(null);
  const [out, setOut] = useState<{ url: string; ext: string; size: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [recErr, alertErr] = useState("");
  const plan = p.plan;

  const musicKey = useMemo(() => [...files.keys()].find((k) => k.startsWith("music-")), [files]);
  const missing = p.clips.filter((c) => c.kind === "footage" && plan?.segments.some((s) => s.clipId === c.id) && !files.has(c.id));

  // object URLs for clips on this device
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const m = new Map<string, string>();
    files.forEach((f, id) => m.set(id, URL.createObjectURL(f)));
    setUrls(m);
    return () => m.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const planKey = JSON.stringify(plan);
  useEffect(() => {
    if (!plan || !canvasRef.current || !plan.segments.length || missing.length || !plan.segments.every((g) => urls.has(g.clipId))) return;
    setReady(false);
    const r = new Renderer(
      canvasRef.current,
      plan,
      urls,
      { caption: captionFont.style.fontFamily, title: cssFont("--font-head", "system-ui"), body: cssFont("--font-body", "system-ui") },
      musicKey ? urls.get(musicKey) : undefined,
    );
    r.onTime = setT;
    r.onState = setPlaying;
    rRef.current = r;
    let alive = true;
    r.prepare().then(() => alive && setReady(true));
    return () => {
      alive = false;
      r.destroy();
      rRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey, urls, musicKey, missing.length]);

  const setPlan = (fn: (pl: EditPlan) => EditPlan) => {
    setOut(null);
    set((x) => (x.plan ? { ...x, plan: fn(x.plan) } : x));
  };

  const make = () => run("make", async () => {
    const pl = sanitizePlan(await planEdit(brand, p), p);
    if (!pl.segments.length) throw new Error("Gemini didn't pick any usable shots. Try analysing the clips again.");
    setOut(null);
    set((x) => ({ ...x, plan: pl, revisions: [{ at: new Date().toISOString(), ask: "First cut", summary: pl.summary }] }));
  });

  const revise = (text: string) => run("revise", async () => {
    if (!text.trim()) return;
    const pl = sanitizePlan(await reviseEdit(brand, p, text), p);
    if (!pl.segments.length) throw new Error("That change left no shots in the edit. Try wording it differently.");
    setOut(null);
    setAsk("");
    set((x) => ({ ...x, plan: pl, revisions: [...x.revisions, { at: new Date().toISOString(), ask: text, summary: pl.summary }] }));
  });

  async function exportVideo() {
    const r = rRef.current;
    if (!r) return;
    setOut(null);
    setRec({ progress: 0 });
    try {
      const { blob, mime } = await r.record((pr) => setRec({ progress: pr }));
      setOut({ url: URL.createObjectURL(blob), ext: mime.includes("mp4") ? "mp4" : "webm", size: blob.size });
    } catch (e) {
      alertErr((e as Error).message);
    }
    setRec(null);
  }
  if (!plan)
    return (
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <div className="card p-6 md:p-8">
          <div className="size-14 rounded-2xl glass-deep grid place-items-center"><Clapperboard size={24} /></div>
          <h2 className="text-2xl font-bold mt-4">Edit in your other Claude</h2>
          <p className="text-slate-500 mt-2">Copy the edit brief (script, shot list, caption) into the Claude you edit with, then upload your clips and reference reels there.</p>
          <div className="flex flex-wrap gap-2 mt-5">
            <button className="btn-primary" onClick={() => { void navigator.clipboard.writeText(editBrief(p)); setCopied(true); setTimeout(() => setCopied(false), 1500); }}><Copy size={16} /> {copied ? "Copied" : "Copy edit brief"}</button>
            <button className="btn-ghost" onClick={() => openInClaude(editBrief(p))}><ExternalLink size={16} /> Open in Claude</button>
          </div>
          {p.script && (
            <Tile className="mt-5">
              <div className="label !mt-0">Caption for Instagram</div>
              <p className="text-sm whitespace-pre-wrap">{p.script.caption}{"\n\n"}{p.script.hashtags}</p>
              <button className="btn-ghost btn-sm mt-3" onClick={() => void navigator.clipboard.writeText(`${p.script!.caption}\n\n${p.script!.hashtags}`)}><Copy size={14} /> Copy caption</button>
            </Tile>
          )}
          <label className="flex items-center gap-2 mt-5 text-sm font-semibold cursor-pointer">
            <input type="checkbox" className="size-4 accent-[#4f7bff]" checked={!!p.posted} onChange={(e) => { const v = e.target.checked; set((x) => ({ ...x, posted: v })); }} /> Posted on Instagram
          </label>
        </div>
        <div className="card p-6 md:p-8">
          <span className="pill">Optional</span>
          <h2 className="text-xl font-semibold mt-3">Or let Mithu edit it</h2>
          <p className="text-slate-500 mt-2 text-sm">With a free Gemini key, Mithu watches your footage, picks the best takes, captions every word and renders the video here. Add clips in the Footage step first.</p>
          <button className="btn-ghost mt-5" disabled={!!busy || !gemini || !p.clips.some((c) => c.analysis)} onClick={make}>{busy ? <><Loader2 size={16} className="animate-spin" /> Editing your video…</> : <><Wand2 size={16} /> Make the edit</>}</button>
          {!gemini && <p className="text-xs text-slate-500 mt-2">Needs a free Gemini key (the "AI edit" button at the top).</p>}
          <Err msg={err} />
        </div>
      </div>
    );

  const total = planDuration(plan);
  const mime = typeof window !== "undefined" ? pickMime() : "";

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] items-start">
      {/* ---------- player ---------- */}
      <div className="card p-4 md:p-5 xl:sticky xl:top-6">
        <div className="relative mx-auto w-full max-w-[340px] rounded-[34px] p-2.5 bg-gradient-to-b from-[#1a2f86] to-[#0a1330] shadow-[0_30px_60px_-25px_rgba(29,63,214,0.8)]">
          <canvas ref={canvasRef} className="block w-full aspect-[9/16] rounded-[26px] bg-black" onClick={() => (playing ? rRef.current?.pause() : rRef.current?.play())} />
          {(!ready || missing.length > 0) && (
            <div className="absolute inset-2.5 rounded-[26px] grid place-items-center bg-black/70 text-white text-sm text-center p-6">
              {missing.length ? <span>Add these clips again on this device (Footage step): {missing.map((m) => m.name).join(", ")}</span> : <Loader2 className="animate-spin" />}
            </div>
          )}
          {rec && (
            <div className="absolute inset-x-6 bottom-6 rounded-full bg-black/60 backdrop-blur px-4 py-2 text-white text-xs font-semibold flex items-center gap-2">
              <span className="size-2 rounded-full bg-rose-500 animate-pulse" /> Rendering {Math.round(rec.progress * 100)}%
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 mt-4">
          <button aria-label={playing ? "Pause" : "Play"} disabled={!ready || !!rec} className="btn-primary !min-h-11 !w-11 !px-0" onClick={() => (playing ? rRef.current?.pause() : rRef.current?.play())}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          <input aria-label="Seek" type="range" min={0} max={total} step={0.05} value={Math.min(t, total)} disabled={!ready || !!rec} onChange={(e) => void rRef.current?.seek(+e.target.value)} className="flex-1 accent-[#2f5bff]" />
          <span className="num text-sm text-slate-600 w-[78px] text-right">{fmt(t)} / {fmt(total)}</span>
        </div>
        {/* segment strip */}
        <div className="flex h-9 gap-[2px] mt-3 rounded-xl overflow-hidden">
          {plan.segments.map((s, i) => (
            <button key={i} title={`${s.overlay || s.captions[0]?.text || "Shot " + (i + 1)} · ${s.why}`} onClick={() => void rRef.current?.seek(plan.segments.slice(0, i).reduce((a, g) => a + g.end - g.start, 0))} className="h-full hover:brightness-125 transition" style={{ flexGrow: s.end - s.start, background: SEG_COLORS[i % SEG_COLORS.length] }} />
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-1.5">{plan.segments.length} cuts · tap a block to jump</p>

        <div className="grid gap-2 mt-5">
          <button className="btn-primary !min-h-12 text-base" disabled={!ready || !!rec || !mime} onClick={exportVideo}>{rec ? <><Loader2 size={18} className="animate-spin" /> Rendering… keep this tab open</> : <><Sparkles size={18} /> Render final video</>}</button>
          {rec && <button className="btn-ghost btn-sm" onClick={() => rRef.current?.cancelRecording()}>Cancel</button>}
          {!mime && <p className="text-xs text-rose-600">This browser can't render video. Use Chrome on a laptop.</p>}
          <p className="text-xs text-slate-500">Rendering plays the edit once in real time ({fmt(total)}), so stay on this tab. {mime.includes("mp4") ? "You'll get an MP4." : "Chrome on this device gives WebM; Instagram on desktop accepts it, or use Chrome 130+ for MP4."}</p>
          {recErr && <Err msg={recErr} />}
        </div>
      </div>

      {/* ---------- right side ---------- */}
      <div className="grid gap-5 min-w-0">
        {out && (
          <div className="card p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-bold">Your video is ready</h2>
                <p className="text-sm text-slate-500">{out.ext.toUpperCase()} · {(out.size / 1e6).toFixed(1)} MB · 1080×1920</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a className="btn-primary" href={out.url} download={`mithu-${(p.idea || "reel").slice(0, 30).replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.${out.ext}`}><Download size={16} /> Download</a>
                {p.script && <button className="btn-ghost" onClick={() => { void navigator.clipboard.writeText(`${p.script!.caption}\n\n${p.script!.hashtags}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}><Copy size={16} /> {copied ? "Copied" : "Copy caption"}</button>}
                <a className="btn-ghost" href="https://www.instagram.com/" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open Instagram</a>
              </div>
            </div>
            <video src={out.url} controls playsInline className="mt-4 w-full max-w-[320px] aspect-[9/16] rounded-2xl bg-black" />
          </div>
        )}

        <div className="card p-5 md:p-6">
          <h2 className="text-[20px] font-semibold">Ask for changes</h2>
          <p className="text-sm text-slate-500 mt-0.5">Say it like you'd tell an editor. Mithu re-cuts and you see it instantly.</p>
          <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); revise(ask); }}>
            <input className="field" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="e.g. start with the line about losing ₹50k, and make captions yellow" />
            <button className="btn-primary !px-4 shrink-0" disabled={!!busy || !ask.trim()} aria-label="Send change">{busy === "revise" ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}</button>
          </form>
          <div className="flex flex-wrap gap-2 mt-3">
            {QUICK.map((q) => <button key={q} className="pill hover:!bg-brand hover:!text-white transition-colors" disabled={!!busy} onClick={() => revise(q)}>{q}</button>)}
          </div>
          <Err msg={err} />
        </div>

        <div className="card p-5 md:p-6">
          <h2 className="text-[20px] font-semibold mb-3">Style</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="label !mt-0">Captions</div>
              <div className="flex flex-wrap gap-2">{CAPTIONS.map((c) => <button key={c.v} onClick={() => setPlan((x) => ({ ...x, captionStyle: c.v }))} className={`rounded-full px-4 min-h-9 text-sm font-semibold ${plan.captionStyle === c.v ? "btn-primary !min-h-9 !px-4" : "glass text-slate-600"}`}>{c.l}</button>)}</div>
            </div>
            <div>
              <div className="label !mt-0">Look</div>
              <div className="flex flex-wrap gap-2">{GRADES.map((g) => <button key={g} onClick={() => setPlan((x) => ({ ...x, grade: g }))} className={`rounded-full px-4 min-h-9 text-sm font-semibold capitalize ${plan.grade === g ? "btn-primary !min-h-9 !px-4" : "glass text-slate-600"}`}>{g === "bw" ? "B&W" : g}</button>)}</div>
            </div>
            <div>
              <label className="label" htmlFor="lab-accent">Highlight colour</label>
              <div className="flex items-center gap-2">
                <input id="lab-accent" type="color" value={plan.accent} onChange={(e) => { const v = e.target.value; setPlan((x) => ({ ...x, accent: v })); }} className="h-11 w-14 rounded-full border border-white bg-transparent cursor-pointer" />
                {["#FFE14D", "#2f5bff", "#22d3ee", "#ff5c8a", "#a3ff4d"].map((c) => <button key={c} aria-label={`Use ${c}`} onClick={() => setPlan((x) => ({ ...x, accent: c }))} className="size-8 rounded-full border-2 border-white shadow" style={{ background: c }} />)}
              </div>
            </div>
            {p.music && (
              <div>
                <label className="label" htmlFor="lab-mvol">Music volume</label>
                <input id="lab-mvol" type="range" min={0} max={1} step={0.05} value={plan.musicVolume} onChange={(e) => { const v = +e.target.value; rRef.current?.setMusicVolume(v); set((x) => (x.plan ? { ...x, plan: { ...x.plan, musicVolume: v } } : x)); }} className="w-full accent-[#2f5bff]" />
              </div>
            )}
          </div>
          <p className="text-sm text-slate-600 mt-4">{plan.summary}</p>
        </div>

        <div className="card p-5 md:p-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-[20px] font-semibold">Edit history</h2>
            <button className="btn-ghost btn-sm" disabled={!!busy} onClick={make}><RotateCcw size={14} /> Start over</button>
          </div>
          <ol className="grid gap-2">
            {p.revisions.map((r, i) => (
              <Tile key={i} className="!p-3">
                <div className="text-sm font-semibold">{i === 0 ? "First cut" : `“${r.ask}”`}</div>
                <div className="text-xs text-slate-500 mt-0.5">{new Date(r.at).toLocaleString()} · {r.summary}</div>
              </Tile>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
