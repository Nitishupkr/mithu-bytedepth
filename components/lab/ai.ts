"use client";
import { askJson, askResearch, uploadVideo, deleteUploaded, type Part } from "./gemini";
import type { Clip, ClipAnalysis, EditPlan, Project, RefStyle, Research, Script, Shot } from "./types";

type Schema = Record<string, unknown>;
const S = {
  str: (description?: string): Schema => ({ type: "string", ...(description ? { description } : {}) }),
  num: (description?: string): Schema => ({ type: "number", ...(description ? { description } : {}) }),
  int: (): Schema => ({ type: "integer" }),
  arr: (items: Schema): Schema => ({ type: "array", items }),
  en: (values: string[], description?: string): Schema => ({ type: "string", enum: values, ...(description ? { description } : {}) }),
  obj: (properties: Record<string, Schema>): Schema => ({ type: "object", properties, required: Object.keys(properties), propertyOrdering: Object.keys(properties) }),
};

const CREATOR = (brand: string) =>
  `You are Mithu, a senior short-form video strategist, performance-ads creative director and reels editor working for one creator. ${brand} Write in the creator's voice: confident, simple English with light Hinglish where it feels natural. Be specific, never generic. Vertical 9:16 Instagram Reels that also work as Meta ads.`;

/* ---------- 1. research ---------- */
export async function research(brand: string, idea: string): Promise<Research> {
  const r = await askResearch(
    CREATOR(brand) + " Research what currently works for this topic in Meta (Facebook and Instagram) ads, Instagram Reels, YouTube Shorts and TikTok.",
    `Video idea: "${idea}".
Research what's working right now for this topic and audience: winning ad angles, hook formats, offers or proof styles, video formats and pacing, comment-section objections, and what's overdone. Prefer recent examples. Be concrete.`,
  );
  const s = await askJson<Omit<Research, "sources" | "grounded">>(
    CREATOR(brand),
    [{ text: `Turn these research notes into a brief for the video idea "${idea}".\n\nNOTES:\n${r.text}` }],
    S.obj({
      summary: S.str("2-3 sentences: what's working for this topic right now"),
      angles: S.arr(S.obj({ name: S.str(), why: S.str("why it works, one line") })),
      hooks: S.arr(S.str("a hook pattern that's working, written as an example line")),
      adPatterns: S.arr(S.str("a pattern seen in winning Meta ads for this niche")),
      avoid: S.arr(S.str("what's overdone or kills retention")),
      searchTerms: S.arr(S.str("a short keyword to search in Meta Ad Library")),
    }),
  );
  return { ...s, sources: r.sources, grounded: r.grounded };
}

/* ---------- 2. script ---------- */
export async function writeScript(brand: string, p: Project): Promise<Script> {
  const res = p.research;
  return askJson<Script>(
    CREATOR(brand),
    [
      {
        text: `Write a ${p.length} reel script for this idea: "${p.idea}".
${res ? `Research brief:\n- What's working: ${res.summary}\n- Angles: ${res.angles.map((a) => a.name + " (" + a.why + ")").join("; ")}\n- Hook patterns: ${res.hooks.join(" | ")}\n- Ad patterns: ${res.adPatterns.join(" | ")}\n- Avoid: ${res.avoid.join(" | ")}` : ""}
Give 3 different scroll-stopping hooks (first 1-3 seconds), then the beats of the script with timings that add up to the length. Each beat: the exact spoken line, the bold on-screen text (max 6 words), and the visual. Then a CTA, an Instagram caption and 5-8 hashtags. Set hook to 0.`,
      },
    ],
    S.obj({
      hooks: S.arr(S.str()),
      hook: S.int(),
      beats: S.arr(S.obj({ time: S.str("e.g. 0-3s"), line: S.str("spoken words"), onScreen: S.str("on-screen text"), visual: S.str("what we see") })),
      cta: S.str(),
      caption: S.str(),
      hashtags: S.str(),
    }),
  );
}

export const scriptText = (s: Script) =>
  [`HOOK: ${s.hooks[s.hook] ?? s.hooks[0] ?? ""}`, ...s.beats.map((b) => `[${b.time}] ${b.line}  (on screen: ${b.onScreen}; visual: ${b.visual})`), `CTA: ${s.cta}`].join("\n");

/* ---------- 3. shots ---------- */
export async function planShots(brand: string, p: Project): Promise<Shot[]> {
  const r = await askJson<{ shots: Shot[] }>(
    CREATOR(brand) + " You are also a cinematographer who shoots on a phone.",
    [
      {
        text: `Make a shot list for this final script. Cover every line, add 2-4 B-roll or cutaway shots that make it feel premium, and number them in shooting order (group shots by setup so the creator moves the phone as little as possible).
For each shot: name, framing (extreme close-up / close-up / medium / wide / over-shoulder / top-down / POV), camera angle (eye level / low / high / dutch / top-down), movement (static / push-in / pull-out / pan / handheld walk / orbit), where to put the phone (height, distance, tripod or handheld, which lens), the line spoken (or "B-roll"), seconds, and one pro tip.

SCRIPT:
${p.script ? scriptText(p.script) : p.idea}`,
      },
    ],
    S.obj({ shots: S.arr(S.obj({ n: S.int(), name: S.str(), framing: S.str(), angle: S.str(), movement: S.str(), phone: S.str(), line: S.str(), seconds: S.num(), tip: S.str() })) }),
  );
  return r.shots;
}

/* ---------- 4. footage + references ---------- */
async function withUpload<T>(file: Blob, name: string, onStatus: (s: string) => void, fn: (part: Part) => Promise<T>): Promise<T> {
  const up = await uploadVideo(file, name, onStatus);
  try {
    onStatus("Gemini is studying it…");
    return await fn({ file_data: { mime_type: up.mimeType, file_uri: up.uri } });
  } finally {
    deleteUploaded(up.name);
  }
}

export async function analyseClip(brand: string, p: Project, file: Blob, clip: Clip, onStatus: (s: string) => void): Promise<ClipAnalysis> {
  return withUpload(file, clip.name, onStatus, (part) =>
    askJson<ClipAnalysis>(
      CREATOR(brand) + " You are logging raw footage for an editor. Timestamps are in seconds from the start of this file, with decimals.",
      [
        part,
        {
          text: `This is raw footage "${clip.name}" for a reel. ${p.script ? "Script:\n" + scriptText(p.script) : "Idea: " + p.idea}
Log it: a one-line summary, the exact duration in seconds, a transcript of everything spoken (short phrases of 2-6 words with start and end times, accurate to 0.1s), and the usable moments (good takes, B-roll, reactions) with start, end, a label naming which script line or shot it covers, a score 1-5 for energy and delivery, and a note. Mark fumbled or repeated takes with a low score. Then any issues (focus, exposure, noise, shaky).`,
        },
      ],
      S.obj({
        summary: S.str(),
        duration: S.num(),
        transcript: S.arr(S.obj({ start: S.num(), end: S.num(), text: S.str() })),
        moments: S.arr(S.obj({ start: S.num(), end: S.num(), label: S.str(), score: S.int(), note: S.str() })),
        issues: S.str(),
      }),
      { lowRes: true, temperature: 0.2 },
    ),
  );
}

const STYLE_SCHEMA = S.obj({
  avgCutSeconds: S.num("average seconds between cuts"),
  hookStyle: S.str("how the first 2 seconds grab attention"),
  captionStyle: S.en(["bold-pop", "clean", "boxed", "none"], "bold-pop = big word-by-word highlighted captions; clean = simple sentence subtitles; boxed = text on solid boxes"),
  captionNotes: S.str("font feel, colours, position, emoji"),
  zooms: S.str("how zooms and punch-ins are used"),
  grade: S.en(["none", "warm", "cool", "punchy", "film", "bw"]),
  pacing: S.str(),
  textOverlays: S.str("titles and on-screen text"),
  music: S.str("music energy and how it's used"),
});

export async function analyseReference(brand: string, file: Blob, clip: Clip, onStatus: (s: string) => void): Promise<RefStyle> {
  return withUpload(file, clip.name, onStatus, (part) =>
    askJson<RefStyle>(
      CREATOR(brand),
      [part, { text: "This is a reference reel the creator wants their edit to feel like. Break down its editing style precisely so an editor can copy it." }],
      STYLE_SCHEMA,
      { lowRes: true, temperature: 0.2 },
    ),
  );
}

/* ---------- 5. edit plan + revisions ---------- */
const PLAN_SCHEMA = S.obj({
  summary: S.str("2 sentences on the edit: structure and feel"),
  captionStyle: S.en(["bold-pop", "clean", "boxed", "none"]),
  accent: S.str("hex colour for highlighted caption words, e.g. #FFE14D"),
  grade: S.en(["none", "warm", "cool", "punchy", "film", "bw"]),
  musicVolume: S.num("0 to 1; background music level if music is added, around 0.15-0.3 under speech"),
  segments: S.arr(
    S.obj({
      clipId: S.str("id of the footage clip"),
      start: S.num("seconds in the source clip"),
      end: S.num("seconds in the source clip"),
      zoom: S.en(["none", "punch", "slow-push", "pull-out"]),
      transition: S.en(["cut", "flash", "fade", "whip"], "how this segment comes in"),
      overlay: S.str("big on-screen title for this segment, max 6 words, or empty"),
      captions: S.arr(S.obj({ start: S.num("seconds in the source clip"), end: S.num(), text: S.str("2-5 words") })),
      why: S.str("one line: why this take and cut"),
    }),
  ),
});

function footageBrief(p: Project) {
  return p.clips
    .filter((c) => c.kind === "footage" && c.analysis)
    .map((c) => {
      const a = c.analysis!;
      return `CLIP id=${c.id} "${c.name}" (${a.duration.toFixed(1)}s): ${a.summary}
  transcript: ${a.transcript.map((t) => `[${t.start.toFixed(1)}-${t.end.toFixed(1)}] ${t.text}`).join(" ")}
  moments: ${a.moments.map((m) => `[${m.start.toFixed(1)}-${m.end.toFixed(1)}] ${m.label} (score ${m.score}; ${m.note})`).join(" | ")}
  issues: ${a.issues || "none"}`;
    })
    .join("\n");
}

function styleBrief(p: Project) {
  const refs = p.clips.filter((c) => c.kind === "reference" && c.style);
  if (!refs.length) return "No reference videos: use a punchy, premium founder-reel style (bold-pop captions, cuts every 1.5-2.5s, punch-ins on key words).";
  return refs.map((r) => `REFERENCE "${r.name}": ${JSON.stringify(r.style)}`).join("\n");
}

const PLAN_RULES = `Rules: use only clip ids listed. Every segment's start/end must be inside that clip's duration, and end > start. Captions use the same source-clip seconds and must sit inside their segment, matching the transcript words exactly (fix obvious transcription typos). Cut out fumbles, repeats, silences and "umm"s by splitting into tighter segments. Open on the strongest hook within the first 1.5s. Match the reference's cut pace, caption style, zooms and grade. Put B-roll over long talking stretches. Keep the total close to the target length.`;

export async function planEdit(brand: string, p: Project): Promise<EditPlan> {
  return askJson<EditPlan>(
    CREATOR(brand) + " You are now the editor. You build edit decision lists that a renderer follows exactly.",
    [
      {
        text: `Edit a ${p.length} reel.
SCRIPT:
${p.script ? scriptText(p.script) : p.idea}

FOOTAGE LOG:
${footageBrief(p)}

STYLE TO MATCH:
${styleBrief(p)}

${PLAN_RULES}`,
      },
    ],
    PLAN_SCHEMA,
    { temperature: 0.4 },
  );
}

export async function reviseEdit(brand: string, p: Project, ask: string): Promise<EditPlan> {
  return askJson<EditPlan>(
    CREATOR(brand) + " You are the editor revising your cut based on the creator's notes.",
    [
      {
        text: `The creator wants this change: "${ask}"

CURRENT EDIT (JSON):
${JSON.stringify(p.plan)}

SCRIPT:
${p.script ? scriptText(p.script) : p.idea}

FOOTAGE LOG:
${footageBrief(p)}

STYLE:
${styleBrief(p)}

Return the full revised edit. Change what they asked for and keep everything else the same. ${PLAN_RULES}`,
      },
    ],
    PLAN_SCHEMA,
    { temperature: 0.4 },
  );
}

/** Clamp the plan to real clip lengths so a model slip can't break playback. */
export function sanitizePlan(plan: EditPlan, p: Project): EditPlan {
  const dur = new Map(p.clips.filter((c) => c.kind === "footage").map((c) => [c.id, c.analysis?.duration ?? Infinity]));
  const segments = plan.segments
    .filter((s) => dur.has(s.clipId))
    .map((s) => {
      const d = dur.get(s.clipId)!;
      const start = Math.max(0, Math.min(s.start, d - 0.2));
      const end = Math.max(start + 0.2, Math.min(s.end, d));
      return { ...s, start, end, overlay: s.overlay ?? "", captions: (s.captions ?? []).filter((c) => c.end > start && c.start < end) };
    });
  const accent = /^#[0-9a-f]{6}$/i.test(plan.accent) ? plan.accent : "#FFE14D";
  return { ...plan, accent, musicVolume: Math.min(1, Math.max(0, plan.musicVolume ?? 0.2)), segments };
}
