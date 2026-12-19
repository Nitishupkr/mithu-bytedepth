export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return ymd(d);
};
export function dayList(since: string, until: string) {
  const out: string[] = [];
  const [y, m, d] = since.split("-").map(Number);
  const cur = new Date(y, m - 1, d);
  while (ymd(cur) <= until) {
    out.push(ymd(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}
export function money(v: number, cur = "₹") {
  const a = Math.abs(v);
  const s = a >= 1e7 ? (a / 1e7).toFixed(2) + "Cr" : a >= 1e5 ? (a / 1e5).toFixed(2) + "L" : a >= 1e3 ? (a / 1e3).toFixed(1) + "k" : a.toFixed(0);
  return (v < 0 ? "−" : "") + cur + s;
}
export function compact(v: number) {
  if (!isFinite(v)) return "—";
  return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "k" : String(Math.round(v));
}
export const pct = (v: number, digits = 1) => (isFinite(v) ? v.toFixed(digits) + "%" : "—");
export const delta = (cur: number, prev: number) => (prev ? ((cur - prev) / prev) * 100 : null);
