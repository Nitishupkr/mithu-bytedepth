import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";

/** Hands the Gemini key to the signed-in owner's browser, which talks to Gemini directly so big video files never pass through Vercel. */
export async function GET() {
  if (!(await apiUser())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json(
    { key: process.env.GEMINI_API_KEY || null, model: process.env.GEMINI_MODEL || null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
