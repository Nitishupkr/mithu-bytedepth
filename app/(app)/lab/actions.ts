"use server";
import { requireUser } from "@/lib/auth";

export type ProjectRow = { id: string; title: string; data: unknown; updated_at: string };

export async function listVideoProjects(): Promise<ProjectRow[]> {
  const { sb } = await requireUser();
  const { data, error } = await sb.from("video_projects").select("id,title,data,updated_at").order("updated_at", { ascending: false }).limit(50);
  if (error) throw new Error(error.message.includes("video_projects") ? "Run the new video_projects part of supabase/schema.sql in Supabase to save Video Lab projects." : error.message);
  return data ?? [];
}

export async function saveVideoProject(p: { id?: string; title: string; data: unknown }): Promise<ProjectRow> {
  const { sb, user } = await requireUser();
  const row = { title: p.title || "Untitled video", data: p.data, updated_at: new Date().toISOString() };
  const { data, error } = p.id
    ? await sb.from("video_projects").update(row).eq("id", p.id).select("id,title,data,updated_at").single()
    : await sb.from("video_projects").insert({ ...row, created_by: user.id }).select("id,title,data,updated_at").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteVideoProject(id: string) {
  const { sb } = await requireUser();
  const { error } = await sb.from("video_projects").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
