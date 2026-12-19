"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const BLUE = "#5b84ff";
const SKY = "rgba(91,132,255,0.35)";
const NAVY = "#e6ecff";
const GRID = "rgba(255,255,255,0.07)";
const TIP = { borderRadius: 16, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(10,16,40,0.92)", color: "#f2f5ff", backdropFilter: "blur(12px)", boxShadow: "0 16px 40px -12px rgba(0,0,0,0.7)", fontSize: 13 };
const short = (d: string) => d.slice(5).replace("-", "/");
const fmtK = (v: number) => (Math.abs(v) >= 1e5 ? (v / 1e5).toFixed(1) + "L" : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(0) + "k" : String(Math.round(v)));

type Row = Record<string, number | string>;

export function RevenueSpend({ data, cur, hasStore }: { data: Row[]; cur: string; hasStore: boolean }) {
  const key = [["Ad spend", SKY], ["Meta revenue", BLUE], ...(hasStore ? [["Store revenue", NAVY]] : [])];
  return (
    <>
    <div className="flex flex-wrap gap-4 text-xs text-slate-500 mb-2">{key.map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}</div>
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BLUE} stopOpacity={0.28} />
            <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tickFormatter={short} tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} minTickGap={24} />
        <YAxis tickFormatter={fmtK} tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} width={44} />
        <Tooltip formatter={(v, name) => [cur + Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 }), String(name)]} labelFormatter={(l) => String(l)} contentStyle={TIP} />
        {hasStore && <Area type="monotone" dataKey="storeRevenue" name="Store revenue" stroke={NAVY} strokeWidth={2} fill="none"  isAnimationActive={false}/>}
        <Area type="monotone" dataKey="metaRevenue" name="Meta revenue" stroke={BLUE} strokeWidth={2.5} fill="url(#rev)"  isAnimationActive={false}/>
        <Bar dataKey="spend" name="Ad spend" fill={SKY} radius={[4, 4, 0, 0]} maxBarSize={14}  isAnimationActive={false}/>
      </ComposedChart>
    </ResponsiveContainer>
    </>
  );
}

export function RoasTrend({ data, breakEven }: { data: Row[]; breakEven: number }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tickFormatter={short} tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} minTickGap={24} />
        <YAxis tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} width={32} />
        <Tooltip formatter={(v) => [Number(v).toFixed(2) + "×", "ROAS"]} contentStyle={TIP} />
        {breakEven > 0 && <ReferenceLine y={breakEven} stroke="#fb7185" strokeDasharray="4 4" label={{ value: `break-even ${breakEven.toFixed(2)}×`, fill: "#fb7185", fontSize: 11, position: "insideTopRight" }} />}
        <Line type="monotone" dataKey="roas" stroke={BLUE} strokeWidth={2.5} dot={false}  isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Spark({ data, k }: { data: Row[]; k: string }) {
  return (
    <div className="h-10 mt-2 -mx-1">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <Area type="monotone" dataKey={k} stroke={BLUE} strokeWidth={1.75} fill={BLUE} fillOpacity={0.08} isAnimationActive={false}/>
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className="relative h-[180px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={[{ v }, { v: 100 - v }]} dataKey="v" innerRadius="70%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
            <Cell fill={BLUE} />
            <Cell fill="rgba(255,255,255,0.08)" />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="display text-3xl font-extrabold">{value ? v.toFixed(0) + "%" : "—"}</div>
          <div className="text-xs text-slate-500">{label}</div>
        </div>
      </div>
    </div>
  );
}

export function HBars({ data, k, fmt = (v: number) => fmtK(v) }: { data: Row[]; k: string; fmt?: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => Number(d[k]) || 0));
  return (
    <div className="grid gap-2.5">
      {data.map((d, i) => (
        <div key={String(d.name) + i} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="truncate" title={String(d.name)}>{String(d.name)}</span>
          <div className="h-3 rounded-full bg-brand/10 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-brand to-[#7ea0ff]" style={{ width: `${((Number(d[k]) || 0) / max) * 100}%` }} />
          </div>
          <b className="tabular-nums">{fmt(Number(d[k]) || 0)}</b>
        </div>
      ))}
    </div>
  );
}

export function Columns({ data, k, color = BLUE }: { data: Row[]; k: string; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={fmtK} tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} width={40} />
        <Tooltip contentStyle={TIP} />
        <Bar dataKey={k} fill={color} radius={[6, 6, 0, 0]} maxBarSize={36}  isAnimationActive={false}/>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ReachFollowers({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tickFormatter={short} tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} minTickGap={24} />
        <YAxis yAxisId="l" tickFormatter={fmtK} tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} width={40} />
        <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 12, fill: "#8e9bc2" }} axisLine={false} tickLine={false} width={32} />
        <Tooltip contentStyle={TIP} />
        <Bar yAxisId="l" dataKey="reach" name="Reach" fill={SKY} radius={[4, 4, 0, 0]} maxBarSize={14}  isAnimationActive={false}/>
        <Line yAxisId="r" type="monotone" dataKey="followers" name="New followers" stroke={BLUE} strokeWidth={2.5} dot={false}  isAnimationActive={false}/>
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function Funnel({ steps }: { steps: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(1, steps[0]?.value || 1);
  return (
    <div className="grid gap-3">
      {steps.map((s) => (
        <div key={s.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="font-semibold">{s.label}</span>
            <span className="tabular-nums text-slate-600">
              {s.value.toLocaleString("en-IN")} {s.note && <span className="text-slate-400">· {s.note}</span>}
            </span>
          </div>
          <div className="h-7 rounded-lg bg-sky overflow-hidden">
            <div className="h-full rounded-lg bg-gradient-to-r from-brand to-[#5b80ff]" style={{ width: `${Math.max(2, Math.sqrt(s.value / max) * 100)}%` }} />
          </div>
        </div>
      ))}
      <p className="text-xs text-slate-400">Bar widths use a square-root scale so small steps stay visible.</p>
    </div>
  );
}
