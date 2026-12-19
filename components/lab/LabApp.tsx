"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, Plus, Trash2, Lightbulb, PenLine, Camera, Film, Scissors, Check, ExternalLink, Cloud, CloudOff } from "lucide-react";
import { listVideoProjects, saveVideoProject, deleteVideoProject, type ProjectRow } from "@/app/(app)/lab/actions";
import { getConfig, saveLocalConfig, clearLocalKey, DEFAULT_MODEL, type GeminiConfig } from "./gemini";
import { getFile, putFile, removeFile } from "./files";
import { IdeaStep, ScriptStep, ShotsStep, FootageStep, type StepProps } from "./Steps";
import { EditStep } from "./EditStep";
import { emptyProject, type Project, type Stage } from "./types";

const STEPS: { id: Stage; label: string; icon: typeof Lightbulb }[] = [
  { id: "idea", label: "Idea & research", icon: Lightbulb },
  { id: "script", label: "Script", icon: PenLine },
  { id: "shots", label: "Shots & angles", icon: Camera },
  { id: "footage", label: "Footage (optional)", icon: Film },
  { id: "edit", label: "Edit & post", icon: Scissors },
];

const doneFor = (p: Project): Record<Stage, boolean> => ({
  idea: !!p.research,
  script: !!p.script,
  shots: !!p.shots,
  footage: p.clips.some((c) => c.analysis),
  edit: !!p.plan || !!p.posted,
});

const titleOf = (p: Project) => (p.idea.trim() || "Untitled video").slice(0, 70);

export function LabApp({ brand }: { brand: string }) {
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [id, setId] = useState<string | undefined>();
  const [p, setP] = useState<Project>(emptyProject);
  const [stage, setStage] = useState<Stage>("idea");
  const [files, setFiles] = useState<Map<string, Blob>>(new Map());
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error" | "idle">("idle");
  const [saveErr, setSaveErr] = useState("");
  const [keyOpen, setKeyOpen] = useState(false);
  const [cfg, setCfg] = useState<GeminiConfig | null | undefined>(undefined);
  const dirty = useRef(false);
  const localKey = useRef("new-" + Math.random().toString(36).slice(2, 8));

  useEffect(() => {
    getConfig().then(setCfg);
    listVideoProjects().then(setRows).catch((e) => { setSaveState("error"); setSaveErr((e as Error).message); });
  }, []);

  // load clip files from this device for the open project
  useEffect(() => {
    let alive = true;
    (async () => {
      const m = new Map<string, Blob>();
      const keys = [...p.clips.map((c) => c.id), `music-${id ?? localKey.current}`];
      for (const k of keys) {
        const f = await getFile(k);
        if (f) m.set(k, f);
      }
      if (alive) setFiles(m);
    })();
    return () => { alive = false; };
    // only when switching projects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set = useCallback((fn: (p: Project) => Project) => {
    dirty.current = true;
    setP(fn);
  }, []);

  // autosave
  useEffect(() => {
    if (!dirty.current || !p.idea.trim()) return;
    const h = setTimeout(async () => {
      setSaveState("saving");
      try {
        const row = await saveVideoProject({ id, title: titleOf(p), data: p });
        dirty.current = false;
        if (!id) {
          // move device files saved under the temporary key
          const tmp = `music-${localKey.current}`;
          const music = await getFile(tmp);
          if (music) {
            await putFile(`music-${row.id}`, music);
            await removeFile(tmp);
            setFiles((m) => { const n = new Map(m); n.delete(tmp); n.set(`music-${row.id}`, music); return n; });
          }
          setId(row.id);
        }
        setRows((r) => [row, ...r.filter((x) => x.id !== row.id)]);
        setSaveState("saved");
      } catch (e) {
        setSaveState("error");
        setSaveErr((e as Error).message);
      }
    }, 900);
    return () => clearTimeout(h);
  }, [p, id]);

  function open(row?: ProjectRow) {
    dirty.current = false;
    localKey.current = "new-" + Math.random().toString(36).slice(2, 8);
    const data = row ? ({ ...emptyProject(), ...(row.data as Project) }) : emptyProject();
    setP(data);
    setId(row?.id);
    const d = doneFor(data);
    setStage(d.edit || d.footage || d.shots ? "edit" : d.script ? "shots" : "idea");
    setSaveState("idle");
  }

  async function remove(row: ProjectRow) {
    if (!confirm(`Delete "${row.title}"? Its clips stay on your device until you remove them.`)) return;
    await deleteVideoProject(row.id);
    const data = row.data as Project;
    data.clips?.forEach((c) => void removeFile(c.id));
    setRows((r) => r.filter((x) => x.id !== row.id));
    if (row.id === id) open();
  }

  const done = doneFor(p);
  const idx = STEPS.findIndex((s) => s.id === stage);
  const next = () => setStage(stage === "shots" && !cfg ? "edit" : STEPS[Math.min(STEPS.length - 1, idx + 1)].id);
  const props: StepProps = { p, set, brand, files, setFiles, next, projectKey: id ?? localKey.current, gemini: !!cfg };

  return (
    <div className="grid gap-5">
      {/* hero */}
      <section className="glass-deep rounded-[30px] p-6 md:p-8 relative overflow-hidden">
        <div className="absolute -right-20 -top-24 size-72 rounded-full bg-white/15 blur-3xl" aria-hidden />
        <div className="absolute right-24 -bottom-28 size-64 rounded-full bg-sky-300/30 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1 text-xs font-semibold tracking-wide">MITHU VIDEO LAB · RUNS ON YOUR CLAUDE PLAN</span>
            <h1 className="text-[38px] md:text-[56px] font-extrabold leading-[0.95] mt-3">Idea in.<br />Edited reel out.</h1>
            <p className="text-white/80 mt-3 max-w-[56ch]">Your Claude researches what's winning in Meta ads and reels and writes the script. You edit it here, get the shot list, then take the edit brief to the Claude you edit with.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setKeyOpen((v) => !v)} className="inline-flex items-center gap-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 px-4 min-h-11 text-sm font-semibold transition">
              <KeyRound size={16} /> {cfg ? "AI edit on (Gemini)" : "AI edit (optional)"}
            </button>
            <button onClick={() => open()} className="inline-flex items-center gap-2 rounded-full bg-white text-brand px-5 min-h-11 text-sm font-bold shadow-lg hover:scale-[1.02] transition"><Plus size={16} /> New video</button>
          </div>
        </div>
        {/* stepper */}
        <nav className="relative mt-7 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Steps">
          {STEPS.map((s, i) => {
            const active = s.id === stage;
            const Icon = s.icon;
            return (
              <button key={s.id} onClick={() => setStage(s.id)} aria-current={active ? "step" : undefined} className={`shrink-0 inline-flex items-center gap-2 rounded-full pl-2 pr-4 min-h-11 text-sm font-semibold border transition-all ${active ? "bg-white text-[#0a1330] border-white shadow-xl" : "bg-white/10 text-white border-white/25 hover:bg-white/20"}`}>
                <span className={`size-7 rounded-full grid place-items-center text-xs ${done[s.id] ? "bg-emerald-400 text-white" : active ? "bg-brand text-white" : "bg-white/20"}`}>{done[s.id] ? <Check size={14} /> : <Icon size={14} />}</span>
                <span className="opacity-60 num">{i + 1}</span> {s.label}
              </button>
            );
          })}
        </nav>
      </section>

      {keyOpen && <KeyPanel cfg={cfg ?? null} onSaved={async () => { const c = await getConfig(); setCfg(c); if (c) setKeyOpen(false); }} />}

      {/* projects */}
      {rows.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {rows.map((r) => (
            <div key={r.id} className={`shrink-0 inline-flex items-center rounded-full border transition ${r.id === id ? "btn-primary !px-0 !min-h-10" : "glass"}`}>
              <button onClick={() => open(r)} className={`pl-4 pr-2 min-h-10 text-sm font-semibold max-w-[240px] truncate ${r.id === id ? "text-white" : "text-slate-700 hover:text-brand"}`}>{r.title}</button>
              <button aria-label={`Delete ${r.title}`} onClick={() => remove(r)} className={`pr-3 pl-1 min-h-10 ${r.id === id ? "text-white/70 hover:text-white" : "text-slate-400 hover:text-rose-600"}`}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-500 -mt-2">
        {saveState === "error" ? <><CloudOff size={14} className="text-rose-500" /> <span className="text-rose-600">Couldn't save: {saveErr}</span></> : saveState === "saving" ? <><Cloud size={14} /> Saving…</> : saveState === "saved" ? <><Cloud size={14} className="text-emerald-600" /> Saved</> : null}
      </div>

      {stage === "idea" && <IdeaStep {...props} />}
      {stage === "script" && <ScriptStep {...props} />}
      {stage === "shots" && <ShotsStep {...props} />}
      {stage === "footage" && <FootageStep {...props} />}
      {stage === "edit" && <EditStep {...props} />}
    </div>
  );
}

function KeyPanel({ cfg, onSaved }: { cfg: GeminiConfig | null; onSaved: () => void }) {
  const [key, setKey] = useState("");
  const [model, setModel] = useState(cfg?.model ?? DEFAULT_MODEL);
  return (
    <div className="card p-5 md:p-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <h2 className="text-[20px] font-semibold">Optional: AI editing with Gemini (free)</h2>
        <p className="text-sm text-slate-500 mt-1">Research, scripts and shots run on your Claude plan and don't need this. A Gemini key only adds footage analysis and automatic editing in Mithu.</p>
        <ol className="mt-2 text-sm text-slate-600 grid gap-1.5 list-decimal pl-5">
          <li>Open <a className="text-brand font-semibold inline-flex items-center gap-1" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio <ExternalLink size={12} /></a> and sign in with Google.</li>
          <li>Click <b>Create API key</b> and copy it. No card needed on the free tier.</li>
          <li>Paste it here to use it on this device, or add it in Vercel as <code className="text-xs bg-white/10 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> so it works on every device you sign in on.</li>
        </ol>
        <p className="text-xs text-slate-500 mt-3">Free keys have per-minute and daily limits, and Google may use free-tier prompts to improve its products. {cfg ? `Now using ${cfg.source === "server" ? "the key from Vercel" : "a key saved on this device"} with ${cfg.model}.` : ""}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); saveLocalConfig(key, model); onSaved(); }}>
        <label className="label !mt-0" htmlFor="gk">API key</label>
        <input id="gk" className="field" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={cfg ? "Saved. Paste a new key to replace it" : "AIza…"} />
        <label className="label" htmlFor="gm">Model</label>
        <input id="gm" className="field" value={model} onChange={(e) => setModel(e.target.value)} />
        <div className="flex gap-2 mt-4">
          <button className="btn-primary" disabled={!key.trim() && !cfg}>Save</button>
          {cfg?.source === "browser" && <button type="button" className="btn-ghost" onClick={() => { clearLocalKey(); onSaved(); }}>Remove key</button>}
        </div>
      </form>
    </div>
  );
}
