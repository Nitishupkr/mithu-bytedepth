import "server-only";
import { supabaseServer } from "./supabase/server";
import { DEFAULT_SETTINGS, type Settings } from "./constants";
import { dayList, daysAgo } from "./format";
import { metaAdDays, metaAdsConfigured, metaCampaigns, metaTopAds, type AdBreakdown, igConfigured, igAccount, igMedia, igDailyReach, type IgAccount, type IgMedia } from "./meta";
import { shopifyConfigured, shopifyDays } from "./shopify";
import { sheetConfigured, sheetDays } from "./sheet";

export async function getSettings(): Promise<Settings> {
  const sb = await supabaseServer();
  const { data } = await sb.from("settings").select("value").eq("key", "main").maybeSingle();
  return { ...DEFAULT_SETTINGS, ...((data?.value as Partial<Settings>) ?? {}) };
}

export type Day = {
  day: string;
  spend: number;
  impressions: number;
  clicks: number;
  purchases: number;
  metaRevenue: number;
  orders: number;
  storeRevenue: number;
};

export type Totals = Omit<Day, "day"> & { roas: number; mer: number; cpa: number; ctr: number; cpc: number; cpm: number; aov: number; metaShare: number; cvr: number };

export function totals(days: Day[]): Totals {
  const t = days.reduce(
    (a, d) => ({
      spend: a.spend + d.spend,
      impressions: a.impressions + d.impressions,
      clicks: a.clicks + d.clicks,
      purchases: a.purchases + d.purchases,
      metaRevenue: a.metaRevenue + d.metaRevenue,
      orders: a.orders + d.orders,
      storeRevenue: a.storeRevenue + d.storeRevenue,
    }),
    { spend: 0, impressions: 0, clicks: 0, purchases: 0, metaRevenue: 0, orders: 0, storeRevenue: 0 },
  );
  const div = (a: number, b: number) => (b ? a / b : 0);
  return {
    ...t,
    roas: div(t.metaRevenue, t.spend),
    mer: div(t.storeRevenue, t.spend),
    cpa: div(t.spend, t.purchases),
    ctr: div(t.clicks, t.impressions) * 100,
    cpc: div(t.spend, t.clicks),
    cpm: div(t.spend, t.impressions) * 1000,
    aov: div(t.storeRevenue, t.orders),
    metaShare: div(t.metaRevenue, t.storeRevenue) * 100,
    cvr: div(t.purchases, t.clicks) * 100,
  };
}

export type Sources = { ads: "meta" | "manual"; store: "sheet" | "shopify" | "manual"; ig: "live" | "manual"; errors: string[] };

/** Daily ads + store numbers for the last `range` days and the period before it (for comparisons). */
export async function getBusinessDays(range: number) {
  const until = daysAgo(0);
  const since = daysAgo(range * 2 - 1);
  const sb = await supabaseServer();
  const errors: string[] = [];
  const sources: Sources = { ads: "manual", store: "manual", ig: igConfigured() ? "live" : "manual", errors };

  let ads: { day: string; spend: number; impressions: number; clicks: number; purchases: number; revenue: number }[] = [];
  if (metaAdsConfigured()) {
    try {
      ads = await metaAdDays(since, until);
      sources.ads = "meta";
    } catch (e) {
      errors.push("Meta Ads: " + (e as Error).message);
    }
  }
  if (sources.ads === "manual") {
    const { data } = await sb.from("ad_days").select("*").gte("day", since).lte("day", until);
    ads = (data ?? []).map((r) => ({ day: r.day, spend: +r.spend, impressions: +r.impressions, clicks: +r.clicks, purchases: +r.purchases, revenue: +r.revenue }));
  }

  let store: { day: string; orders: number; revenue: number }[] = [];
  if (sheetConfigured()) {
    try {
      store = await sheetDays(since, until);
      sources.store = "sheet";
    } catch (e) {
      errors.push("Bytedepth sales sheet: " + (e as Error).message);
    }
  }
  if (sources.store === "manual" && shopifyConfigured()) {
    try {
      store = await shopifyDays(since, until);
      sources.store = "shopify";
    } catch (e) {
      errors.push("Shopify: " + (e as Error).message);
    }
  }
  if (sources.store === "manual") {
    const { data } = await sb.from("store_days").select("*").gte("day", since).lte("day", until);
    store = (data ?? []).map((r) => ({ day: r.day, orders: +r.orders, revenue: +r.revenue }));
  }

  const adMap = new Map(ads.map((a) => [a.day, a]));
  const stMap = new Map(store.map((s) => [s.day, s]));
  const all: Day[] = dayList(since, until).map((day) => {
    const a = adMap.get(day);
    const s = stMap.get(day);
    return {
      day,
      spend: a?.spend ?? 0,
      impressions: a?.impressions ?? 0,
      clicks: a?.clicks ?? 0,
      purchases: a?.purchases ?? 0,
      metaRevenue: a?.revenue ?? 0,
      orders: s?.orders ?? 0,
      storeRevenue: s?.revenue ?? 0,
    };
  });
  const current = all.slice(-range);
  const previous = all.slice(0, all.length - range);
  return { current, previous, sources, since: current[0]?.day ?? since, until };
}

export async function getAdBreakdowns(range: number): Promise<{ campaigns: AdBreakdown[]; ads: AdBreakdown[]; error?: string }> {
  if (!metaAdsConfigured()) return { campaigns: [], ads: [] };
  try {
    const since = daysAgo(range - 1);
    const until = daysAgo(0);
    const [campaigns, ads] = await Promise.all([metaCampaigns(since, until), metaTopAds(since, until)]);
    return { campaigns, ads };
  } catch (e) {
    return { campaigns: [], ads: [], error: (e as Error).message };
  }
}

export type Post = {
  id: string;
  date: string;
  title: string;
  pillar: string;
  format: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
  follows: number;
  permalink?: string;
  thumb?: string;
  live: boolean;
};

export async function getInstagram(): Promise<{ account: IgAccount | null; posts: Post[]; daily: { day: string; reach: number; followers: number }[]; error?: string; live: boolean }> {
  const sb = await supabaseServer();
  if (igConfigured()) {
    try {
      const [account, media, daily, tags] = await Promise.all([
        igAccount(),
        igMedia(50),
        igDailyReach(daysAgo(29), daysAgo(0)),
        sb.from("media_tags").select("*"),
      ]);
      const tagMap = new Map((tags.data ?? []).map((t) => [t.media_id, t.pillar]));
      const fmt = (m: IgMedia) => (m.media_product_type === "REELS" ? "Reel" : m.media_type === "CAROUSEL_ALBUM" ? "Carousel post" : m.media_type === "VIDEO" ? "Video" : "Photo");
      const posts: Post[] = media.map((m) => ({
        id: m.id,
        date: m.timestamp.slice(0, 10),
        title: (m.caption || "(no caption)").split("\n")[0].slice(0, 90),
        pillar: tagMap.get(m.id) ?? "Untagged",
        format: fmt(m),
        views: m.views,
        reach: m.reach,
        likes: m.like_count ?? 0,
        comments: m.comments_count ?? 0,
        saves: m.saved,
        shares: m.shares,
        follows: 0,
        permalink: m.permalink,
        thumb: m.thumbnail_url || (m.media_type === "IMAGE" ? m.media_url : undefined),
        live: true,
      }));
      return { account, posts, daily, live: true };
    } catch (e) {
      const manual = await manualPosts();
      return { account: null, posts: manual, daily: [], error: (e as Error).message, live: false };
    }
  }
  return { account: null, posts: await manualPosts(), daily: [], live: false };
}

async function manualPosts(): Promise<Post[]> {
  const sb = await supabaseServer();
  const { data } = await sb.from("ig_posts").select("*").order("posted_on", { ascending: false });
  return (data ?? []).map((p) => ({
    id: p.id,
    date: p.posted_on,
    title: p.title,
    pillar: p.pillar ?? "Untagged",
    format: p.format ?? "",
    views: +p.views,
    reach: +p.reach,
    likes: +p.likes,
    comments: +p.comments,
    saves: +p.saves,
    shares: +p.shares,
    follows: +p.follows,
    live: false,
  }));
}

export function postStats(posts: Post[]) {
  const sum = (k: keyof Post) => posts.reduce((s, p) => s + (Number(p[k]) || 0), 0);
  const reach = sum("reach") || sum("views");
  const eng = sum("likes") + sum("comments") + sum("saves") + sum("shares");
  return {
    count: posts.length,
    views: sum("views"),
    reach,
    avgViews: posts.length ? sum("views") / posts.length : 0,
    engRate: reach ? (eng / reach) * 100 : 0,
    saveRate: reach ? (sum("saves") / reach) * 100 : 0,
    shareRate: reach ? (sum("shares") / reach) * 100 : 0,
    follows: sum("follows"),
  };
}

export function groupAvg(posts: Post[], key: "pillar" | "format") {
  const m = new Map<string, { name: string; views: number; n: number; eng: number; reach: number }>();
  for (const p of posts) {
    const k = p[key] || "Other";
    const r = m.get(k) ?? { name: k, views: 0, n: 0, eng: 0, reach: 0 };
    r.views += p.views;
    r.n += 1;
    r.eng += p.likes + p.comments + p.saves + p.shares;
    r.reach += p.reach || p.views;
    m.set(k, r);
  }
  return [...m.values()].map((r) => ({ name: r.name, avgViews: Math.round(r.views / r.n), posts: r.n, engRate: r.reach ? +((r.eng / r.reach) * 100).toFixed(2) : 0 })).sort((a, b) => b.avgViews - a.avgViews);
}

/** Best posting weekday by average views. */
export function weekdayAvg(posts: Post[]) {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const acc = names.map((name) => ({ name, views: 0, n: 0 }));
  for (const p of posts) {
    const [y, m, d] = p.date.split("-").map(Number);
    const w = new Date(y, m - 1, d).getDay();
    acc[w].views += p.views;
    acc[w].n += 1;
  }
  return acc.map((a) => ({ name: a.name, avgViews: a.n ? Math.round(a.views / a.n) : 0, posts: a.n }));
}
