"use client";
import { useActionState } from "react";
import { signIn } from "@/app/actions";

export default function Login() {
  const [state, action, pending] = useActionState(signIn, {} as { error?: string });
  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-navy via-[#13306e] to-brand p-12 text-white">
        <div className="display text-4xl font-extrabold">mithu<span className="text-sky-300">.</span></div>
        <div>
          <h1 className="text-[44px] font-extrabold leading-[1.05] max-w-[14ch]">Make better videos. Know every number.</h1>
          <p className="mt-4 text-blue-100 max-w-md">Scripts and shot lists for @nitisfoundry, live Instagram and Meta Ads analytics for Bytedepth, and AI insights on what to do next.</p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-sm">
          {["Script studio", "ROAS & sales", "AI insights"].map((t) => (
            <div key={t} className="rounded-xl bg-white/10 px-3 py-3 font-semibold">{t}</div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <form action={action} className="w-full max-w-sm">
          <div className="lg:hidden display text-3xl font-extrabold mb-8">mithu<span className="text-brand">.</span></div>
          <h2 className="text-2xl font-extrabold">Sign in</h2>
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
