import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

/** Reads the signed-in user from the session token. With Supabase's signing keys this is checked locally, with no network trip. */
const currentUser = cache(async () => {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  const c = data?.claims;
  const user = c ? { id: String(c.sub), email: (c.email as string | undefined) ?? null } : null;
  return { sb, user };
});

export function isAllowed(email?: string | null) {
  const list = (process.env.ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!email) return false;
  return list.length === 0 || list.includes(email.toLowerCase());
}

/** For pages and server actions: returns the signed-in, allowed user or redirects to /login. */
export async function requireUser() {
  const { sb, user } = await currentUser();
  if (!user || !isAllowed(user.email)) redirect("/login");
  return { user, sb };
}

/** For API routes: returns null instead of redirecting. */
export async function apiUser() {
  const { sb, user } = await currentUser();
  if (!user || !isAllowed(user.email)) return null;
  return { user, sb };
}
