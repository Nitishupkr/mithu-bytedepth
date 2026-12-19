import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

export function isAllowed(email?: string | null) {
  const list = (process.env.ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!email) return false;
  return list.length === 0 || list.includes(email.toLowerCase());
}

/** For pages and server actions: returns the signed-in, allowed user or redirects to /login. */
export async function requireUser() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user || !isAllowed(data.user.email)) redirect("/login");
  return { user: data.user, sb };
}

/** For API routes: returns null instead of redirecting. */
export async function apiUser() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user || !isAllowed(data.user.email)) return null;
  return { user: data.user, sb };
}
