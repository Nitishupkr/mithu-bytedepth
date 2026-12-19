import type { ReactNode } from "react";

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-[32px] md:text-[44px] font-bold leading-[1.02] text-ink bg-gradient-to-br from-white via-[#dbe4ff] to-[#8eabff] bg-clip-text text-transparent pb-1">{title}</h1>
        {sub && <p className="mt-1.5 text-slate-500 max-w-[70ch]">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2 items-center">{children}</div>}
    </div>
  );
}

export function Card({ title, sub, right, children, className = "" }: { title?: string; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 md:p-6 min-w-0 ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div>
            {title && <h2 className="text-[18px] font-semibold">{title}</h2>}
            {sub && <p className="text-sm text-slate-500 mt-0.5">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Delta({ value, invert = false }: { value: number | null; invert?: boolean }) {
  if (value === null || !isFinite(value)) return <span className="text-xs text-slate-400">no earlier data</span>;
  const good = invert ? value < 0 : value > 0;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${good ? "bg-emerald-500/10 text-emerald-700" : value === 0 ? "bg-slate-500/10 text-slate-600" : "bg-rose-500/10 text-rose-700"}`}>
      {value > 0 ? "▲" : value < 0 ? "▼" : "•"} {Math.abs(value).toFixed(0)}% vs previous
    </span>
  );
}

export function Kpi({ label, value, delta, invert, hint, children, tone = "white" }: { label: string; value: string; delta?: number | null; invert?: boolean; hint?: ReactNode; children?: ReactNode; tone?: "white" | "blue" }) {
  const blue = tone === "blue";
  return (
    <div className={`rounded-[24px] p-5 min-w-0 transition-transform duration-200 hover:-translate-y-0.5 ${blue ? "glass-deep" : "card"}`}>
      <div className={`text-[12px] font-semibold uppercase tracking-[0.07em] ${blue ? "text-blue-100" : "text-slate-500"}`}>{label}</div>
      <div className="num text-[34px] font-bold leading-tight mt-1 truncate">{value}</div>
      <div className="mt-0.5 min-h-4">{delta !== undefined ? <span className={blue ? "[&>span]:!bg-white/15 [&>span]:!text-white [&_*]:!text-white/90" : ""}><Delta value={delta} invert={invert} /></span> : hint ? <span className={`text-xs ${blue ? "text-blue-100" : "text-slate-500"}`}>{hint}</span> : null}</div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[24px] border border-dashed border-brand/30 bg-white/[0.04] backdrop-blur p-8 text-center text-slate-500">
      <h3 className="font-bold text-ink text-base">{title}</h3>
      {children && <div className="mt-1.5 text-sm max-w-prose mx-auto">{children}</div>}
    </div>
  );
}

export function SourceTag({ live, label }: { live: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold glass ${live ? "text-emerald-700" : "text-amber-700"}`}>
      <span className={`size-2 rounded-full ${live ? "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.2)] animate-pulse" : "bg-amber-500"}`} />
      {label}
    </span>
  );
}
