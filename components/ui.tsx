import type { ReactNode } from "react";

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-[28px] md:text-[34px] font-extrabold leading-tight text-ink">{title}</h1>
        {sub && <p className="mt-1.5 text-slate-500 max-w-[70ch]">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2 items-center">{children}</div>}
    </div>
  );
}

export function Card({ title, sub, right, children, className = "" }: { title?: string; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 min-w-0 ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div>
            {title && <h2 className="text-[17px] font-bold">{title}</h2>}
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
    <span className={`text-xs font-semibold ${good ? "text-emerald-600" : value === 0 ? "text-slate-500" : "text-rose-600"}`}>
      {value > 0 ? "▲" : value < 0 ? "▼" : "•"} {Math.abs(value).toFixed(0)}% vs previous
    </span>
  );
}

export function Kpi({ label, value, delta, invert, hint, children, tone = "white" }: { label: string; value: string; delta?: number | null; invert?: boolean; hint?: ReactNode; children?: ReactNode; tone?: "white" | "blue" }) {
  const blue = tone === "blue";
  return (
    <div className={`rounded-2xl p-4 min-w-0 ${blue ? "bg-brand text-white" : "card"}`}>
      <div className={`text-[13px] font-semibold ${blue ? "text-blue-100" : "text-slate-500"}`}>{label}</div>
      <div className="display text-[28px] font-extrabold leading-tight mt-0.5 truncate">{value}</div>
      <div className="mt-0.5 min-h-4">{delta !== undefined ? <span className={blue ? "[&_*]:!text-white/90" : ""}><Delta value={delta} invert={invert} /></span> : hint ? <span className={`text-xs ${blue ? "text-blue-100" : "text-slate-500"}`}>{hint}</span> : null}</div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center text-slate-500">
      <h3 className="font-bold text-ink text-base">{title}</h3>
      {children && <div className="mt-1.5 text-sm max-w-prose mx-auto">{children}</div>}
    </div>
  );
}

export function SourceTag({ live, label }: { live: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${live ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
      <span className={`size-1.5 rounded-full ${live ? "bg-emerald-500" : "bg-amber-500"}`} />
      {label}
    </span>
  );
}
