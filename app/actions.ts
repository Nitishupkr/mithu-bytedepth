"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, isAllowed } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { getSettings } from "@/lib/data";
import type { Settings } from "@/lib/constants";

const n = (v: FormDataEntryValue | null) => {
  const x = parseFloat(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return isFinite(x) ? x : 0;
};
const s = (v: FormDataEntryValue | null) => String(v ?? "").trim();

/* ---------- auth ---------- */
export async function signIn(_: unknown, form: FormData): Promise<{ error?: string }> {
  const email = s(form.get("email")).toLowerCase();
  const password = s(form.get("password"));
  if (!isAllowed(email)) return { error: "This email doesn't have access to Mithu." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message === "Invalid login credentials" ? "Wrong email or password." : error.message };
  redirect("/");
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/login");
}

/* ---------- settings ---------- */
export async function saveSettings(patch: Partial<Settings>) {
  const { sb } = await requireUser();
  const current = await getSettings();
  const value = { ...current, ...patch };
  const { error } = await sb.from("settings").upsert({ key: "main", value, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  return value;
}

/* ---------- ideas ---------- */
export type IdeaInput = { id?: string; title: string; idea?: string; pillar?: string; format?: string; stage?: string; planned_date?: string | null; plan?: unknown };
export async function saveIdea(i: IdeaInput) {
  const { sb, user } = await requireUser();
  const row = { ...i, planned_date: i.planned_date || null, updated_at: new Date().toISOString() };
  const { data, error } = i.id
    ? await sb.from("ideas").update(row).eq("id", i.id).select().single()
    : await sb.from("ideas").insert({ ...row, created_by: user.id }).select().single();
  if (error) throw new Error(error.message);
  revalidatePath("/board");
  revalidatePath("/");
  return data;
}
export async function deleteIdea(id: string) {
  const { sb } = await requireUser();
  await sb.from("ideas").delete().eq("id", id);
  revalidatePath("/board");
}

/* ---------- tasks ---------- */
export async function addTasks(texts: string[]) {
  const { sb } = await requireUser();
  const rows = texts.map((t) => t.trim()).filter(Boolean).map((text) => ({ text }));
  if (rows.length) await sb.from("tasks").insert(rows);
  revalidatePath("/hq");
}
export async function toggleTask(id: string, done: boolean) {
  const { sb } = await requireUser();
  await sb.from("tasks").update({ done }).eq("id", id);
  revalidatePath("/hq");
}
export async function deleteTask(id: string) {
  const { sb } = await requireUser();
  await sb.from("tasks").delete().eq("id", id);
  revalidatePath("/hq");
}

/* ---------- manual numbers ---------- */
export async function saveDay(form: FormData) {
  const { sb } = await requireUser();
  const day = s(form.get("day"));
  if (!day) return;
  if (form.has("spend")) {
    await sb.from("ad_days").upsert({ day, spend: n(form.get("spend")), impressions: n(form.get("impressions")), clicks: n(form.get("clicks")), purchases: n(form.get("purchases")), revenue: n(form.get("revenue")) });
  }
  if (form.has("orders")) {
    await sb.from("store_days").upsert({ day, orders: n(form.get("orders")), revenue: n(form.get("store_revenue")) });
  }
  revalidatePath("/", "layout");
}

export async function importAdDays(rows: { day: string; spend: number; impressions: number; clicks: number; purchases: number; revenue: number }[]) {
  const { sb } = await requireUser();
  const { error } = await sb.from("ad_days").upsert(rows);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  return rows.length;
}

export async function savePost(form: FormData) {
  const { sb } = await requireUser();
  const id = s(form.get("id"));
  const row = {
    posted_on: s(form.get("posted_on")),
    title: s(form.get("title")) || "Untitled",
    pillar: s(form.get("pillar")),
    format: s(form.get("format")),
    views: n(form.get("views")),
    reach: n(form.get("reach")),
    likes: n(form.get("likes")),
    comments: n(form.get("comments")),
    saves: n(form.get("saves")),
    shares: n(form.get("shares")),
    follows: n(form.get("follows")),
  };
  if (id) await sb.from("ig_posts").update(row).eq("id", id);
  else await sb.from("ig_posts").insert(row);
  revalidatePath("/instagram");
}

export async function deletePost(id: string) {
  const { sb } = await requireUser();
  await sb.from("ig_posts").delete().eq("id", id);
  revalidatePath("/instagram");
}

export async function tagMedia(mediaId: string, pillar: string) {
  const { sb } = await requireUser();
  await sb.from("media_tags").upsert({ media_id: mediaId, pillar });
  revalidatePath("/instagram");
}
