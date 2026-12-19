"use client";
import { useState } from "react";
import { saveSettings } from "@/app/actions";
import type { Settings } from "@/lib/constants";

export function SettingsForm({ s }: { s: Settings }) {
  const [msg, setMsg] = useState("");
  return (
    <form
      className="card p-5"
      action={async (fd) => {
        const g = (k: string) => String(fd.get(k) ?? "").trim();
        const n = (k: string) => (g(k) ? Number(g(k)) : null);
        await saveSettings({ brand: g("brand"), handle: g("handle").replace(/^@/, ""), what: g("what"), audience: g("audience"), voice: g("voice"), currency: g("currency") || "₹", margin: n("margin"), target: n("target") });
        setMsg("Saved ✓");
      }}
    >
      <h2 className="font-bold">Brand and page</h2>
      <p className="text-sm text-slate-500">Every script, idea and insight uses this.</p>
      <div className="grid sm:grid-cols-2 gap-x-3">
        <div><label className="label" htmlFor="s-brand">Business name</label><input id="s-brand" name="brand" className="field" defaultValue={s.brand} /></div>
        <div><label className="label" htmlFor="s-handle">Instagram handle</label><input id="s-handle" name="handle" className="field" defaultValue={s.handle} /></div>
      </div>
      <label className="label" htmlFor="s-what">What Bytedepth sells</label>
      <textarea id="s-what" name="what" className="field" defaultValue={s.what} placeholder="Products, price range, what makes them different" />
      <label className="label" htmlFor="s-aud">Who buys it</label>
      <input id="s-aud" name="audience" className="field" defaultValue={s.audience} placeholder="e.g. 18 to 30 year olds in metro India who love tech accessories" />
      <label className="label" htmlFor="s-voice">Your on-camera style</label>
      <input id="s-voice" name="voice" className="field" defaultValue={s.voice} placeholder="e.g. Hinglish, direct, founder sharing real numbers" />
      <div className="grid grid-cols-3 gap-3">
        <div><label className="label" htmlFor="s-cur">Currency</label><input id="s-cur" name="currency" className="field" defaultValue={s.currency} /></div>
        <div><label className="label" htmlFor="s-margin">Gross margin %</label><input id="s-margin" name="margin" type="number" step="any" className="field" defaultValue={s.margin ?? ""} /></div>
        <div><label className="label" htmlFor="s-target">Monthly target</label><input id="s-target" name="target" type="number" step="any" className="field" defaultValue={s.target ?? ""} /></div>
      </div>
      <div className="flex items-center gap-3 mt-5"><button className="btn-primary">Save</button><span className="text-sm text-emerald-600" role="status">{msg}</span></div>
    </form>
  );
}
