export const pad = (n) => String(n).padStart(2, "0");
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = (iso) => new Date(`${iso}T12:00:00`); // midday avoids clock-change edges
export function addDays(iso, n) {
  const d = toDate(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
}
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const isIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && isoDay(toDate(s)) === s;
export const weekday = (iso) => toDate(iso).getDay() || 7; // 1 Monday to 7 Sunday
export const monday = (iso) => addDays(iso, 1 - weekday(iso));
export const quarterOf = (iso) => Math.ceil(Number(iso.slice(5, 7)) / 3);
export const daysInMonth = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
export function addMonths(ym, n) {
  const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function isoWeek(iso) {
  const thursday = addDays(monday(iso), 3);
  const year = +thursday.slice(0, 4);
  return { year, week: 1 + Math.floor(daysBetween(`${year}-01-01`, thursday) / 7) };
}
export const weekKey = (iso) => { const w = isoWeek(iso); return `${w.year}-W${pad(w.week)}`; };
export const fmt = (iso, o = { day: "numeric", month: "short" }) => toDate(iso).toLocaleDateString("en-GB", o);
