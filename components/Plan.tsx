export type Plan = {
  title: string;
  angle: string;
  hooks: { line: string; style: string; why: string }[];
  script: { t: string; vo: string; text: string; shot: number }[];
  shots: { n: number; name: string; size: string; position: string; angle: string; move: string; settings: string; how: string; dur: string; broll: boolean }[];
  lighting: string;
  audio: string;
  edit: string[];
  music: string;
  caption: string;
  hashtags: string[];
  cta: string;
  cover: string;
  batch: string;
  adAngle: string;
};

/** Small framing sketch for a shot size, drawn on a rule-of-thirds grid. */
export function Frame({ size }: { size: string }) {
  const grid = (
    <g stroke="#ffffff26">
      <line x1="53" y1="0" x2="53" y2="90" />
      <line x1="107" y1="0" x2="107" y2="90" />
      <line x1="0" y1="30" x2="160" y2="30" />
      <line x1="0" y1="60" x2="160" y2="60" />
    </g>
  );
  let body;
  if (size === "Top-down")
    body = (<><rect x="45" y="20" width="70" height="50" rx="4" fill="#1d3a8a" /><rect x="58" y="32" width="22" height="16" rx="2" fill="#7ea0ff" /><circle cx="96" cy="52" r="7" fill="#dbe5ff" /></>);
  else if (size === "POV")
    body = (<><path d="M30 90 L58 52 L72 56 L60 90Z M130 90 L102 52 L88 56 L100 90Z" fill="#dbe5ff" /><rect x="68" y="30" width="24" height="18" rx="2" fill="#7ea0ff" /></>);
  else if (size === "Screen recording" || size === "Slide")
    body = (<><rect x="62" y="8" width="36" height="74" rx="5" fill="#1d3a8a" /><rect x="66" y="16" width="28" height="6" rx="2" fill="#7ea0ff" /><rect x="66" y="27" width="28" height="3" fill="#dbe5ff" /><rect x="66" y="33" width="20" height="3" fill="#dbe5ff" /></>);
  else {
    const k = ({ "Extreme wide": 0.18, Wide: 0.32, Medium: 0.6, "Medium close-up": 0.85, "Close-up": 1.25, "Extreme close-up": 2.2, "Over the shoulder": 0.7 } as Record<string, number>)[size] ?? 0.6;
    const r = 14 * k;
    const cy = 45 - (k > 1 ? (k - 1) * 6 : 0) + (k < 0.5 ? 18 * (1 - k) : 0);
    body = (
      <>
        <circle cx={80} cy={cy - r * 0.4} r={r} fill="#7ea0ff" />
        <path d={`M${80 - r * 2.4} ${cy + r * 3.2} Q80 ${cy + r * 0.4} ${80 + r * 2.4} ${cy + r * 3.2}Z`} fill="#dbe5ff" />
        {size === "Over the shoulder" && <path d="M0 90 Q10 40 40 50 L50 90Z" fill="#071535" />}
      </>
    );
  }
  return (
    <svg viewBox="0 0 160 90" className="w-full aspect-video rounded-xl bg-navy my-2 block" aria-hidden>
      {grid}
      {body}
    </svg>
  );
}

export function planText(p: Plan) {
  return [
    p.title, p.angle, "", "HOOKS", ...p.hooks.map((h, i) => `${i + 1}. ${h.line}`), "", "SCRIPT",
    ...p.script.map((s) => `${s.t} | Say: ${s.vo || "-"} | Text: ${s.text || "-"} | Shot ${s.shot}`), "", "SHOTS",
    ...p.shots.map((s) => `${s.n}. ${s.name} (${s.size}, ${s.dur}): ${s.position}; ${s.angle}; ${s.move}; ${s.settings}. ${s.how}`), "",
    "LIGHTING: " + p.lighting, "AUDIO: " + p.audio, "MUSIC: " + p.music, "", "EDIT", ...p.edit.map((x) => "- " + x), "",
    "CAPTION", p.caption, p.cta, p.hashtags.map((h) => (h.startsWith("#") ? h : "#" + h)).join(" "),
  ].join("\n");
}

export function PlanView({ p }: { p: Plan }) {
  return (
    <div className="min-w-0">
      <h2 className="text-2xl font-extrabold">{p.title}</h2>
      <p className="text-slate-500 mt-1">{p.angle}</p>

      <h3 className="font-bold mt-6 mb-2">Pick a hook</h3>
      <div className="grid gap-2 md:grid-cols-3">
        {p.hooks.map((h, i) => (
          <div key={i} className="rounded-2xl bg-white/[0.05] border border-white/10 p-3">
            <div className="text-[11px] font-bold text-brand">Option {i + 1} · {h.style}</div>
            <div className="font-semibold mt-1">{h.line}</div>
            <div className="text-xs text-slate-500 mt-1">{h.why}</div>
          </div>
        ))}
      </div>

      <h3 className="font-bold mt-6 mb-2">Script</h3>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="tbl">
          <thead><tr><th>Time</th><th>Say</th><th>On-screen text</th><th className="n">Shot</th></tr></thead>
          <tbody>
            {p.script.map((s, i) => (
              <tr key={i}><td className="whitespace-nowrap text-slate-500">{s.t}</td><td>{s.vo}</td><td className="font-medium">{s.text}</td><td className="n"><span className="pill">{s.shot}</span></td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="font-bold mt-6 mb-2">Shot list</h3>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {p.shots.map((s) => (
          <div key={s.n} className="rounded-2xl border border-line p-4 bg-panel">
            <div className="flex items-center gap-3">
              <span className="num text-[26px] font-bold text-brand">{s.n}</span>
              <div className="min-w-0">
                <div className="font-bold truncate">{s.name}</div>
                <div className="flex flex-wrap gap-1 mt-0.5"><span className="pill">{s.size}</span><span className="pill">{s.dur}</span>{s.broll && <span className="pill">B-roll</span>}</div>
              </div>
            </div>
            <Frame size={s.size} />
            <dl className="text-sm grid gap-1.5">
              {[["Phone position", s.position], ["Angle", s.angle], ["Movement", s.move], ["Settings", s.settings], ["How to film it", s.how]].map(([k, v]) => (
                <div key={k}><dt className="text-[11px] font-bold text-slate-400">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2 mt-6">
        <div className="grid gap-3 content-start">
          {[["Lighting", p.lighting], ["Audio", p.audio], ["Music", p.music], ["Cover", p.cover], ["Shoot faster", p.batch], ["Turn it into an ad", p.adAngle]].map(([k, v]) => (
            <div key={k}><h4 className="font-bold text-sm">{k}</h4><p className="text-sm text-slate-600">{v}</p></div>
          ))}
        </div>
        <div>
          <h4 className="font-bold text-sm">Edit it like this</h4>
          <ol className="list-decimal pl-5 text-sm text-slate-600 grid gap-1 mt-1">{p.edit.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <h4 className="font-bold text-sm mt-4">Caption</h4>
          <div className="mt-1 whitespace-pre-wrap rounded-2xl bg-white/[0.05] border border-white/10 p-3 text-sm">{p.caption}{"\n\n"}{p.cta}{"\n\n"}{p.hashtags.map((h) => (h.startsWith("#") ? h : "#" + h)).join(" ")}</div>
        </div>
      </div>
    </div>
  );
}
