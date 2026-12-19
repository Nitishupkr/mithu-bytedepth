import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { askJson, brandContext, S, AiError } from "@/lib/claude";
import { getSettings, getBusinessDays, getAdBreakdowns, getInstagram, totals, postStats, groupAvg } from "@/lib/data";
import { STAGES } from "@/lib/constants";

export const maxDuration = 300;

const SHOT_SIZES = ["Extreme wide", "Wide", "Medium", "Medium close-up", "Close-up", "Extreme close-up", "Top-down", "POV", "Over the shoulder", "Screen recording", "Slide"];

const planSchema = S.obj({
  title: S.str(),
  angle: S.str("The unique take, one sentence"),
  hooks: S.arr(S.obj({ line: S.str(), style: S.str("bold claim, question, or story/number"), why: S.str() })),
  script: S.arr(S.obj({ t: S.str("e.g. 0-3s"), vo: S.str("What to say; empty if none"), text: S.str("On-screen text"), shot: S.num() })),
  shots: S.arr(
    S.obj({
      n: S.num(),
      name: S.str(),
      size: { type: "string", enum: SHOT_SIZES },
      position: S.str("Where the phone goes: height, distance, support"),
      angle: S.str(),
      move: S.str("Camera movement and how to do it by hand"),
      settings: S.str("fps, lens 0.5x/1x/2x, exposure lock, etc"),
      how: S.str("Step by step for a beginner, 1-3 sentences"),
      dur: S.str(),
      broll: S.bool(),
    }),
  ),
  lighting: S.str(),
  audio: S.str(),
  edit: S.arr(S.str()),
  music: S.str("Mood and tempo"),
  caption: S.str(),
  hashtags: S.arr(S.str()),
  cta: S.str(),
  cover: S.str("What the cover shows and its text"),
  batch: S.str("One tip to shoot faster or reuse footage"),
  adAngle: S.str("How this video could be cut into a Meta ad for the brand, or 'not suitable'"),
});

const insightSchema = S.obj({
  headline: S.str("The single most important finding, as a sentence with a number"),
  health: S.num(),
  healthNote: S.str(),
  insights: S.arr(S.obj({ title: S.str(), detail: S.str(), metric: S.str("The key number"), tone: { type: "string", enum: ["good", "bad", "watch"] } })),
  actions: S.arr(S.obj({ title: S.str(), why: S.str(), impact: { type: "string", enum: ["high", "medium", "low"] }, area: { type: "string", enum: ["Ads", "Content", "Store", "Product", "Operations"] } })),
  content: S.arr(S.obj({ title: S.str(), hook: S.str(), reason: S.str() })),
  missing: S.arr(S.str("Data that would sharpen the analysis")),
});

export async function POST(req: Request) {
  const auth = await apiUser();
  if (!auth) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { kind, input = {} } = (await req.json()) as { kind: string; input?: Record<string, string> };
  const settings = await getSettings();
  const ctx = brandContext(settings);

  try {
    if (kind === "plan") {
      const system = `You are a top Instagram content director and cinematographer coaching a creator who has never filmed before. ${ctx}`;
      const prompt = `Make a complete, filmable plan for one Instagram ${input.format} (${input.len}) in the "${input.pillar}" pillar.
Idea: """${input.idea}"""
Gear: ${input.gear}. Location: ${input.place}.
Rules: give 3 hooks of different styles that stop the scroll in 1.5 seconds; vertical 9:16; explain every shot so a beginner can do it alone (phone position, height, distance, movement, what to do with hands); realistic to shoot alone in under 60 minutes. For cinematic or aesthetic formats there is no talking: focus on mood, light, textures, match cuts and sound design, and keep vo empty. For a carousel, shots are slides and "how" explains the design. Edit steps: 5-7, specific. Hashtags: 8-12.`;
      return NextResponse.json(await askJson(system, prompt, planSchema, "medium"));
    }

    if (kind === "ideas") {
      const ig = await getInstagram();
      const recent = ig.posts.slice(0, 15).map((p) => `${p.title} (${p.pillar}, ${p.views} views)`).join("; ");
      const r = await askJson(
        `You are an Instagram strategist for founder-led brands. ${ctx}`,
        `Pillar: ${input.pillar}. Format: ${input.format}. ${recent ? "Recent posts and views: " + recent + "." : ""}
Give 8 specific, non-generic reel ideas this creator can film this week, drawing on real experiences of running a D2C brand where possible.`,
        S.obj({ ideas: S.arr(S.obj({ title: S.str(), hook: S.str(), why: S.str() })) }),
        "low",
      );
      return NextResponse.json(r);
    }

    if (kind === "insights" || kind === "week") {
      const range = Number(input.range) || 30;
      const [biz, breakdown, ig] = await Promise.all([getBusinessDays(range), getAdBreakdowns(range), getInstagram()]);
      const cur = totals(biz.current);
      const prev = totals(biz.previous);
      const fmt = (t: ReturnType<typeof totals>) =>
        `spend ${t.spend.toFixed(0)}, meta revenue ${t.metaRevenue.toFixed(0)}, ROAS ${t.roas.toFixed(2)}, purchases ${t.purchases}, CPA ${t.cpa.toFixed(0)}, CTR ${t.ctr.toFixed(2)}%, CPM ${t.cpm.toFixed(0)}, store revenue ${t.storeRevenue.toFixed(0)}, orders ${t.orders}, AOV ${t.aov.toFixed(0)}, MER ${t.mer.toFixed(2)}, meta share ${t.metaShare.toFixed(0)}%`;
      const daily = biz.current.map((d) => `${d.day}: spend ${d.spend.toFixed(0)} rev ${d.metaRevenue.toFixed(0)} purch ${d.purchases} store ${d.storeRevenue.toFixed(0)}`).join("\n");
      const camps = breakdown.campaigns.slice(0, 12).map((c) => `${c.name}: spend ${c.spend.toFixed(0)}, rev ${c.revenue.toFixed(0)}, ROAS ${(c.spend ? c.revenue / c.spend : 0).toFixed(2)}, purch ${c.purchases}, freq ${c.frequency.toFixed(1)}`).join("\n");
      const adsList = breakdown.ads.slice(0, 12).map((c) => `${c.name}: spend ${c.spend.toFixed(0)}, ROAS ${(c.spend ? c.revenue / c.spend : 0).toFixed(2)}, CTR ${(c.impressions ? (c.clicks / c.impressions) * 100 : 0).toFixed(2)}%`).join("\n");
      const ps = postStats(ig.posts);
      const pillars = groupAvg(ig.posts, "pillar").map((g) => `${g.name}: ${g.avgViews} avg views over ${g.posts} posts, eng ${g.engRate}%`).join("; ");
      const top = [...ig.posts].sort((a, b) => b.views - a.views).slice(0, 5).map((p) => `${p.title} (${p.views} views, ${p.saves} saves)`).join("; ");
      const ue = settings.ue ? `AOV ${settings.ue.aov}, product cost ${settings.ue.cogs}, shipping ${settings.ue.ship}, payment fee ${settings.ue.fee}%, RTO ${settings.ue.rto}%, ad CPA ${settings.ue.cpa}` : "not set";
      const data = `Period: last ${range} days (${biz.since} to ${biz.until}). Data sources: ads ${biz.sources.ads}, store ${biz.sources.store}, instagram ${ig.live ? "live" : "manual log"}.
This period: ${fmt(cur)}
Previous period: ${fmt(prev)}
Daily:\n${daily}
Campaigns:\n${camps || "none"}
Top ads:\n${adsList || "none"}
Instagram: ${ig.account ? ig.account.followers_count + " followers. " : ""}${ps.count} posts, avg views ${ps.avgViews.toFixed(0)}, engagement ${ps.engRate.toFixed(2)}%, save rate ${ps.saveRate.toFixed(2)}%. By pillar: ${pillars || "none"}. Top posts: ${top || "none"}.
Unit economics: ${ue}.`;

      if (kind === "insights") {
        const r = await askJson(
          `You are Mithu, a sharp growth analyst for an Indian D2C founder. You read ads, store and Instagram data together and say what matters in plain words. Never invent numbers; if data is missing, say so in "missing". ${ctx}`,
          `${data}\n\nGive: a headline finding; a business health score 0-100 with a one-line note; 5-7 insights (each with its key number and tone); 5 prioritised actions for the next 7 days; 3 content ideas that would also work as ads; and what data is missing.`,
          insightSchema,
          "medium",
        );
        await auth.sb.from("insights").insert({ kind: "overview", content: r });
        return NextResponse.json(r);
      }

      const { data: ideas } = await auth.sb.from("ideas").select("title,stage");
      const board = STAGES.map((s) => `${s}: ${(ideas ?? []).filter((i) => i.stage === s).map((i) => i.title).join(", ")}`).join("\n");
      const r = await askJson(
        `You are Mithu, a business and content operator for a solo D2C founder. ${ctx}`,
        `${data}\nContent board:\n${board}\n\nPlan the coming week: a one-sentence focus, the single most important insight, 6-8 specific tasks across content, ads, store and customers (each starts with a verb, one line), and a batch shoot plan for 3 reels in one session.`,
        S.obj({ focus: S.str(), insight: S.str(), tasks: S.arr(S.str()), shootDay: S.str() }),
        "medium",
      );
      return NextResponse.json(r);
    }

    return NextResponse.json({ error: "Unknown request" }, { status: 400 });
  } catch (e) {
    const status = e instanceof AiError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message || "Something went wrong" }, { status });
  }
}
