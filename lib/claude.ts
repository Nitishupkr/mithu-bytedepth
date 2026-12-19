import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Settings } from "./constants";

let _client: Anthropic | null = null;
const getClient = () => (_client ??= new Anthropic());
export const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

type Schema = Record<string, unknown>;
/** Small helpers to write strict JSON schemas for structured outputs. */
export const S = {
  str: (description?: string): Schema => ({ type: "string", ...(description ? { description } : {}) }),
  num: (): Schema => ({ type: "number" }),
  bool: (): Schema => ({ type: "boolean" }),
  arr: (items: Schema): Schema => ({ type: "array", items }),
  obj: (properties: Record<string, Schema>): Schema => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false }),
};

export function brandContext(s: Settings) {
  return [
    `Creator: Nitish, Instagram @${s.handle || "nitisfoundry"}.`,
    `Business: ${s.brand || "Bytedepth"}, a D2C brand.`,
    `What it sells: ${s.what || "not given yet"}.`,
    `Customers: ${s.audience || "not given yet"}.`,
    `On-camera style: ${s.voice || "confident, simple English with light Hinglish; a founder sharing real lessons"}.`,
    `Currency: ${s.currency || "₹"}. Gross margin: ${s.margin ?? "unknown"}%. Monthly revenue target: ${s.target ?? "not set"}.`,
  ].join(" ");
}

export class AiError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
  }
}

/** Ask Claude for JSON that matches `schema`. Refused requests fall back server-side to another model. */
export async function askJson<T>(system: string, prompt: string, schema: Schema, effort: "low" | "medium" | "high" = "medium"): Promise<T> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError("AI writing is off: no ANTHROPIC_API_KEY is set. Use the free Mithu Studio on claude.ai for scripts, or add a key in Vercel later.", 503);
  try {
    const stream = getClient().beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      output_config: { effort, format: { type: "json_schema", schema } },
      messages: [{ role: "user", content: prompt }],
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") throw new AiError("Claude declined this request. Try rewording it.", 422);
    if (msg.stop_reason === "max_tokens") throw new AiError("The answer was too long and got cut off. Try a shorter video length.", 422);
    const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return JSON.parse(text) as T;
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("The ANTHROPIC_API_KEY is invalid.", 503);
    if (e instanceof Anthropic.RateLimitError) throw new AiError("Too many AI requests right now. Wait a minute and try again.", 429);
    if (e instanceof Anthropic.APIError) throw new AiError(`Claude API error: ${e.message}`, 502);
    if (e instanceof SyntaxError) throw new AiError("Claude's answer couldn't be read. Try again.", 502);
    throw e;
  }
}
