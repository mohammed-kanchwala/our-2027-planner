import { addDays, daysBetween } from "./dates.mjs";

/* Kept in gym.json, which already syncs:
     weight: { start: { on, kg }, log: [{ id: "2027-01-02", kg }], aims: [{ id: "2027-03-31", kg }] }
   A weigh-in and a target each use their date as the id, so there is one a day. */
const byDay = (l) => [...(l ?? [])].sort((a, b) => a.id.localeCompare(b.id));
export const read = (g) => ({ start: g.weight?.start, log: byDay(g.weight?.log), aims: byDay(g.weight?.aims) });
export const show = (kg) => `${Math.round(kg * 10) / 10} kg`;
/** A weight someone could have, to one decimal place, or null. */
export function kilos(v) {
  const n = parseFloat(String(v).trim().replace(",", "."));
  return Number.isFinite(n) && n >= 25 && n <= 350 ? Math.round(n * 10) / 10 : null;
}
export function put(g, list, id, kg) {
  const w = (g.weight ??= {});
  w[list] = byDay([...(w[list] ?? []).filter((x) => x.id !== id), ...(kg == null ? [] : [{ id, kg }])]);
}

/** The straight line from where you started, through each target. */
export function line(w) {
  const from = w.start ? { id: w.start.on, kg: w.start.kg } : w.log[0];
  return from ? [from, ...w.aims.filter((a) => a.id > from.id)] : [];
}
/** Where that line is on one day, or null when the day is outside it. */
export function aimOn(w, iso) {
  const l = line(w);
  const i = l.findIndex((p) => p.id >= iso);
  if (l.length < 2 || i < 0) return null;
  if (l[i].id === iso) return l[i].kg;
  if (!i) return null;
  const [a, b] = [l[i - 1], l[i]];
  return a.kg + ((b.kg - a.kg) * daysBetween(a.id, iso)) / daysBetween(a.id, b.id);
}
/** The latest weigh-in, how far it has moved, and what the next target asks for each week. */
export function status(w, today) {
  const last = w.log.at(-1);
  if (!last) return null;
  const from = line(w)[0];
  const next = w.aims.find((a) => a.id >= today);
  const toGo = next ? last.kg - next.kg : 0;
  const down = next && from.kg > next.kg; // losing weight, rather than gaining it
  const aim = aimOn(w, last.id);
  const left = next ? Math.max(1, daysBetween(today, next.id) / 7) : 0;
  const met = next && (down ? toGo <= 0 : toGo >= 0);
  return { last, change: last.kg - from.kg, next, toGo: Math.abs(toGo), met, perWeek: next && !met ? Math.abs(toGo) / left : 0, behind: aim == null || !next ? null : (down ? 1 : -1) * (last.kg - aim), stale: daysBetween(last.id, today) > 13 };
}
/** The habit a weigh-in ticks. */
export const weighHabit = (habits) => habits.find((h) => !h.archived && h.id === "h-weigh") ?? habits.find((h) => !h.archived && /\bweigh(t|ing)?\b/i.test(h.name) && !/weights/i.test(h.name));
/** The days to draw: from the start to the next target, so early weigh-ins aren't squeezed into a corner. */
export function span(w, today) {
  const l = line(w);
  const from = [l[0]?.id, w.log[0]?.id].filter(Boolean).sort()[0];
  const next = l.find((p, i) => i && p.id >= today)?.id ?? l.at(-1)?.id;
  return [from, [next, w.log.at(-1)?.id, today, addDays(from, 28)].filter(Boolean).sort().at(-1)];
}
