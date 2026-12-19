"use client";
/**
 * Hand-off to the creator's own Claude plan (claude.ai chat, with web search) instead of a paid API:
 * Mithu writes the prompt, the creator runs it in Claude and pastes the answer back.
 */
import { scriptText } from "./ai";
import type { Project, Research, Script, Shot } from "./types";

const intro = (brand: string) =>
  `You are my short-form video strategist and performance-ads creative director. ${brand} I make vertical 9:16 Instagram Reels that also run as Meta ads. Write in my voice: confident, simple English with light Hinglish where natural.`;

export function researchPrompt(brand: string, p: Project) {
  return `${intro(brand)}

My video idea: "${p.idea}"
Length: ${p.length}

STEP 1. RESEARCH (use web search). Look at what's working for this topic right now in Meta ads (Meta Ad Library, ad breakdowns, D2C ad case studies), Instagram Reels, YouTube Shorts and TikTok. Find winning angles, hook patterns, proof or offer styles, formats and pacing, objections in comments, and what's overdone. Prefer recent examples (last 6 months) and cite sources.

STEP 2. SCRIPT. Using the research, write the reel: 3 different scroll-stopping hooks for the first 1-3 seconds, then timed beats that add up to ${p.length}. Each beat gets the exact spoken line, bold on-screen text (6 words max) and the visual. Then add a CTA, an Instagram caption and 5-8 hashtags.

Show your findings and the script normally. Then, at the very end, add ONE fenced \`\`\`json block exactly in this shape so I can paste it into my app:
{
  "research": {
    "summary": "2-3 sentences on what's working",
    "angles": [{"name": "", "why": ""}],
    "hooks": ["example hook line"],
    "adPatterns": ["pattern seen in winning Meta ads"],
    "avoid": ["what's overdone"],
    "searchTerms": ["short Meta Ad Library keyword"],
    "sources": [{"title": "", "url": ""}]
  },
  "script": {
    "hooks": ["", "", ""],
    "hook": 0,
    "beats": [{"time": "0-3s", "line": "", "onScreen": "", "visual": ""}],
    "cta": "",
    "caption": "",
    "hashtags": "#a #b"
  }
}`;
}

export function shotsPrompt(brand: string, p: Project) {
  return `${intro(brand)} You're also a cinematographer who shoots on a phone.

Make a shot list for my final script below. Cover every line and add 2-4 B-roll or cutaway shots that make it feel premium. Number the shots in shooting order, grouped by setup so I move the phone as little as possible. For each shot give: the name, framing (extreme close-up, close-up, medium, wide, over-shoulder, top-down or POV), camera angle, movement, where to put the phone (height, distance, tripod or handheld, which lens), the line spoken (or "B-roll"), seconds, and one pro tip.

SCRIPT:
${p.script ? scriptText(p.script) : p.idea}

Show the shot list normally. Then, at the very end, add ONE fenced \`\`\`json block in this shape:
{"shots": [{"n": 1, "name": "", "framing": "", "angle": "", "movement": "", "phone": "", "line": "", "seconds": 3, "tip": ""}]}`;
}

export function editBrief(p: Project) {
  const shots = (p.shots ?? []).map((s) => `${s.n}. ${s.name} (${s.framing}, ${s.angle}, ${s.movement}): ${s.line}`).join("\n");
  return `I'm editing a ${p.length} vertical Instagram Reel (9:16, 1080x1920) that will also run as a Meta ad. I'll upload my raw clips and reference reels. Please act as my editor: tell me which takes to use, the exact cut points, the order, where to add zoom punch-ins, B-roll, on-screen text, captions style, music and transitions, so it matches the reference reels' pacing and style. Then, as I share new versions, give me precise revision notes.

SCRIPT:
${p.script ? scriptText(p.script) : p.idea}
${shots ? `\nSHOT LIST:\n${shots}` : ""}
${p.script ? `\nCAPTION: ${p.script.caption}\n${p.script.hashtags}` : ""}`;
}

/** Claude chat with the prompt typed in. Long prompts are copied too, in case the link trims them. */
export function openInClaude(prompt: string) {
  void navigator.clipboard?.writeText(prompt).catch(() => {});
  const url = prompt.length < 6000 ? `https://claude.ai/new?q=${encodeURIComponent(prompt)}` : "https://claude.ai/new";
  window.open(url, "_blank", "noopener");
}

function extractJson(text: string): unknown {
  const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
  const candidates = blocks.length ? blocks.reverse() : [text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)];
  for (const c of candidates) {
    try {
      return JSON.parse(c.trim());
    } catch {}
  }
  throw new Error("Couldn't find the JSON block in what you pasted. Copy Claude's whole answer, including the ```json part at the end.");
}

const arr = <T>(v: unknown, map: (x: never) => T): T[] => (Array.isArray(v) ? v.map((x) => map(x as never)) : []);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export function parseResearchScript(text: string): { research?: Research; script?: Script } {
  const j = extractJson(text) as { research?: Record<string, unknown>; script?: Record<string, unknown> };
  const r = j.research;
  const s = j.script;
  if (!r && !s) throw new Error("The JSON doesn't have research or script in it. Ask Claude to add the JSON block in the format from the prompt.");
  return {
    research: r
      ? {
          summary: str(r.summary),
          angles: arr(r.angles, (a: { name?: unknown; why?: unknown }) => ({ name: str(a?.name), why: str(a?.why) })),
          hooks: arr(r.hooks, str),
          adPatterns: arr(r.adPatterns, str),
          avoid: arr(r.avoid, str),
          searchTerms: arr(r.searchTerms, str),
          sources: arr(r.sources, (x: { title?: unknown; url?: unknown }) => ({ title: str(x?.title) || str(x?.url), url: str(x?.url) })).filter((x) => /^https?:\/\//.test(x.url)),
          grounded: true,
        }
      : undefined,
    script: s
      ? {
          hooks: arr(s.hooks, str).slice(0, 3),
          hook: Math.max(0, Math.min(2, Number(s.hook) || 0)),
          beats: arr(s.beats, (b: Record<string, unknown>) => ({ time: str(b?.time), line: str(b?.line), onScreen: str(b?.onScreen), visual: str(b?.visual) })),
          cta: str(s.cta),
          caption: str(s.caption),
          hashtags: Array.isArray(s.hashtags) ? s.hashtags.map(str).join(" ") : str(s.hashtags),
        }
      : undefined,
  };
}

export function parseShots(text: string): Shot[] {
  const j = extractJson(text) as { shots?: unknown } | unknown[];
  const list = Array.isArray(j) ? j : (j as { shots?: unknown }).shots;
  const shots = arr(list, (s: Record<string, unknown>) => ({
    n: Number(s?.n) || 0,
    name: str(s?.name),
    framing: str(s?.framing),
    angle: str(s?.angle),
    movement: str(s?.movement),
    phone: str(s?.phone),
    line: str(s?.line),
    seconds: Number(s?.seconds) || 0,
    tip: str(s?.tip),
  })).map((s, i) => ({ ...s, n: s.n || i + 1 }));
  if (!shots.length) throw new Error("No shots found in what you pasted. Copy Claude's whole answer, including the ```json part.");
  return shots;
}
