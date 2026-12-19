"use client";
import { useActionState } from "react";
import { signIn } from "@/app/actions";

export default function Login() {
  const [state, action, pending] = useActionState(signIn, {} as { error?: string });
  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between glass-deep m-4 rounded-[32px] p-12 relative overflow-hidden">
        <div aria-hidden className="absolute -right-24 -bottom-24 size-[28rem] rounded-full bg-[#7ea0ff]/40 blur-3xl" />
        <div aria-hidden className="absolute right-20 top-16 size-40 rounded-full bg-white/20 blur-2xl" />
        <div className="display text-4xl font-extrabold">mithu<span className="text-sky-300">.</span></div>
        <div>
          <h1 className="relative text-[56px] font-bold leading-[0.98] max-w-[13ch]">Make better videos. Know every number.</h1>
          <p className="relative mt-5 text-blue-100 max-w-md text-[17px]">Scripts and shot lists for @nitisfoundry, live Instagram and Meta Ads analytics for Bytedepth, and AI insights on what to do next.</p>
        </div>
        <div className="relative flex flex-wrap gap-2 text-sm">
          {["Script studio", "ROAS & sales", "AI insights"].map((t) => (
            <div key={t} className="rounded-full bg-white/15 border border-white/25 backdrop-blur px-4 py-2 font-semibold">{t}</div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <form action={action} className="w-full max-w-sm card p-8">
          <div className="lg:hidden display text-3xl font-extrabold mb-8">mithu<span className="text-brand">.</span></div>
          <h2 className="text-3xl font-bold">Welcome back</h2>
          <p className="text-slate-500 text-sm mt-1">Only invited team members can open Mithu.</p>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
          {state?.error && <p className="mt-3 text-sm text-rose-600" role="alert">{state.error}</p>}
          <button className="btn-primary w-full mt-5" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    </div>
  );
}
