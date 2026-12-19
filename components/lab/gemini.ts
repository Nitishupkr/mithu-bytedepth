"use client";
/**
 * Browser-side Gemini client. The browser talks to Gemini directly so raw footage
 * (often hundreds of MB) never has to pass through Vercel's small request limit.
 */
const BASE = "https://generativelanguage.googleapis.com";
export const DEFAULT_MODEL = "gemini-3.8-flash";
const LS_KEY = "mithu.gemini.key";
const LS_MODEL = "mithu.gemini.model";

type Json = Record<string, unknown>;
export type GeminiConfig = { key: string; model: string; source: "server" | "browser" };

let cached: GeminiConfig | null = null;

export async function getConfig(): Promise<GeminiConfig | null> {
  if (cached) return cached;
  const localKey = typeof window !== "undefined" ? localStorage.getItem(LS_KEY) : null;
  const localModel = typeof window !== "undefined" ? localStorage.getItem(LS_MODEL) : null;
  try {
    const r = await fetch("/api/gemini-key", { cache: "no-store" });
    if (r.ok) {
      const j = (await r.json()) as { key: string | null; model: string | null };
      if (j.key) return (cached = { key: j.key, model: localModel || j.model || DEFAULT_MODEL, source: "server" });
    }
  } catch {}
  if (localKey) return (cached = { key: localKey, model: localModel || DEFAULT_MODEL, source: "browser" });
  return null;
}

export function saveLocalConfig(key: string, model: string) {
  if (key) localStorage.setItem(LS_KEY, key.trim());
  if (model && model !== DEFAULT_MODEL) localStorage.setItem(LS_MODEL, model.trim());
  else localStorage.removeItem(LS_MODEL);
  cached = null;
}

export function clearLocalKey() {
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem(LS_MODEL);
  cached = null;
}

export class GeminiError extends Error {}

async function need(): Promise<GeminiConfig> {
  const c = await getConfig();
  if (!c) throw new GeminiError("Add your free Gemini key first (the key button at the top of Video Lab).");
  return c;
}

function explain(status: number, body: string): string {
  let msg = body;
  try {
    msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message || body;
  } catch {}
  if (status === 429) return "Gemini's free limit was hit. Wait a minute and try again (free keys allow only a few requests per minute).";
  if (status === 400 && /API key not valid/i.test(msg)) return "That Gemini key isn't valid. Paste it again from aistudio.google.com/apikey.";
  if (status === 403) return `Gemini refused the request: ${msg}`;
  if (status === 404) return `Gemini model not found: ${msg}. Change the model name under the key button.`;
  return `Gemini error (${status}): ${msg.slice(0, 300)}`;
}

export type Part = { text: string } | { file_data: { mime_type: string; file_uri: string } };

/** Ask Gemini for JSON matching `schema`. */
export async function askJson<T>(system: string, parts: Part[], schema: Json, opts: { lowRes?: boolean; temperature?: number } = {}): Promise<T> {
  const c = await need();
  const body: Json = {
    system_instruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      temperature: opts.temperature ?? 0.8,
      ...(opts.lowRes ? { mediaResolution: "MEDIA_RESOLUTION_LOW" } : {}),
    },
  };
  const r = await fetch(`${BASE}/v1beta/models/${encodeURIComponent(c.model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": c.key },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new GeminiError(explain(r.status, text));
  const j = JSON.parse(text) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
  if (j.promptFeedback?.blockReason) throw new GeminiError(`Gemini blocked this request (${j.promptFeedback.blockReason}). Try rewording it.`);
  const cand = j.candidates?.[0];
  const out = cand?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!out) throw new GeminiError(`Gemini returned nothing (${cand?.finishReason ?? "no reason given"}). Try again.`);
  try {
    return JSON.parse(out) as T;
  } catch {
    throw new GeminiError(cand?.finishReason === "MAX_TOKENS" ? "Gemini's answer got cut off. Try fewer or shorter clips." : "Gemini's answer couldn't be read. Try again.");
  }
}

/**
 * Plain-text answer with Google Search grounding. Search grounding isn't on every free tier,
 * so on refusal this retries without it and says so.
 */
export async function askResearch(system: string, prompt: string): Promise<{ text: string; sources: { title: string; url: string }[]; grounded: boolean }> {
  const c = await need();
  const call = async (grounded: boolean) => {
    const r = await fetch(`${BASE}/v1beta/models/${encodeURIComponent(c.model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": c.key },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        ...(grounded ? { tools: [{ google_search: {} }] } : {}),
      }),
    });
    return { r, text: await r.text() };
  };
  let grounded = true;
  let res = await call(true);
  if (!res.r.ok && res.r.status !== 429) {
    grounded = false;
    res = await call(false);
  }
  if (!res.r.ok) throw new GeminiError(explain(res.r.status, res.text));
  const j = JSON.parse(res.text) as {
    candidates?: { content?: { parts?: { text?: string }[] }; groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] } }[];
  };
  const cand = j.candidates?.[0];
  const sources = (cand?.groundingMetadata?.groundingChunks ?? []).flatMap((g) => (g.web?.uri ? [{ title: g.web.title || g.web.uri, url: g.web.uri }] : []));
  return { text: cand?.content?.parts?.map((p) => p.text ?? "").join("") ?? "", sources: sources.slice(0, 8), grounded: grounded && sources.length > 0 };
}

export type UploadedFile = { name: string; uri: string; mimeType: string };

/** Upload a video with the Files API (resumable) and wait until Gemini has processed it. */
export async function uploadVideo(file: Blob, displayName: string, onStatus?: (s: string) => void): Promise<UploadedFile> {
  const c = await need();
  const mime = file.type || "video/mp4";
  onStatus?.("Uploading to Gemini…");
  const start = await fetch(`${BASE}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": c.key,
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(file.size),
      "X-Goog-Upload-Header-Content-Type": mime,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: displayName.slice(0, 120) } }),
  });
  if (!start.ok) throw new GeminiError(explain(start.status, await start.text()));
  const url = start.headers.get("x-goog-upload-url");
  if (!url) throw new GeminiError("Gemini didn't return an upload address. Your browser may be blocking it; try Chrome.");
  const up = await fetch(url, { method: "POST", headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" }, body: file });
  const upText = await up.text();
  if (!up.ok) throw new GeminiError(explain(up.status, upText));
  const f = (JSON.parse(upText) as { file: { name: string; uri: string; mimeType: string; state?: string } }).file;
  let state = f.state;
  for (let i = 0; state !== "ACTIVE" && i < 120; i++) {
    if (state === "FAILED") throw new GeminiError(`Gemini couldn't process ${displayName}. Try exporting it as MP4.`);
    onStatus?.("Gemini is watching the video…");
    await new Promise((r) => setTimeout(r, 2500));
    const g = await fetch(`${BASE}/v1beta/${f.name}`, { headers: { "x-goog-api-key": c.key } });
    if (g.ok) state = ((await g.json()) as { state?: string }).state;
  }
  if (state !== "ACTIVE") throw new GeminiError(`Gemini took too long to process ${displayName}.`);
  return { name: f.name, uri: f.uri, mimeType: f.mimeType || mime };
}

export async function deleteUploaded(name: string) {
  const c = await getConfig();
  if (!c) return;
  await fetch(`${BASE}/v1beta/${name}`, { method: "DELETE", headers: { "x-goog-api-key": c.key } }).catch(() => {});
}
