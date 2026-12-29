import { addDays, monday } from "./dates.mjs";
import { EXERCISES } from "./exercises.mjs";

/* gym.json: { place, days: { "2027-01-04": { session, ex: [{ id, name, sets: [{ id, w, r }] }], cardio: [{ id, type, min, km }] } }, plans }
   Exercises, sets and cardio have ids, so sets logged on two devices come together instead of replacing each other. */

/** The same exercise gets the same id however it was typed: "Push ups" and "Push-ups". */
export const slug = (name) => name.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
const KNOWN = new Map(EXERCISES.map((e) => [e.id, e]));
export const known = (id) => KNOWN.get(id);
export const GROUPS = [...new Set(EXERCISES.map((e) => e.group))];
export const CARDIO = ["Run", "Elliptical", "Walk", "Cycle", "Row", "Stairs", "Swim", "HIIT"];

const plan = (cardio, days) => days.map((l, i) => ({ id: "abc"[i], name: `Full body ${"ABC"[i]}`, cardio, ex: l.map(([name, target]) => ({ id: slug(name), name, target })) }));
/** Three sessions a week, and every one trains legs, chest or shoulders, back, arms and core. */
export const PLANS = {
  gym: plan("20 min treadmill, then 20 min elliptical", [
    [["Squat", "3 × 10"], ["Bench Press", "3 × 10"], ["Lat Pulldown", "3 × 10"], ["Dumbbell Curl", "3 × 12"], ["Plank", "3 × 30 to 60 sec"]],
    [["Leg Press", "3 × 12"], ["Incline Dumbbell Press", "3 × 12"], ["Barbell Row", "3 × 10"], ["Lateral Raise", "3 × 12"], ["Side bends", "3 × 20"]],
    [["Romanian Deadlift", "3 × 10"], ["Overhead Press", "3 × 10"], ["One-arm Row", "3 × 10 each arm"], ["Tricep Pushdown", "3 × 12"], ["Leg Raise", "3 × 12"]],
  ]),
  home: plan("30 min brisk walk or jog", [
    [["Goblet Squat", "3 × 12"], ["Dumbbell Floor Press", "3 × 12"], ["One-arm Row", "3 × 10 each arm"], ["Dumbbell Curl", "3 × 12"], ["Plank", "3 × 30 to 60 sec"]],
    [["Lunges", "3 × 10 each leg"], ["Push-ups", "3 × as many as you can"], ["Barbell Row", "3 × 10"], ["Lateral Raise", "3 × 12"], ["Side bends", "3 × 20"]],
    [["Romanian Deadlift", "3 × 10"], ["Dumbbell Shoulder Press", "3 × 10"], ["One-arm Row", "3 × 10 each arm"], ["Overhead Tricep Extension", "3 × 12"], ["Leg Raise", "3 × 12"]],
  ]),
};
export const planFor = (g, place = g.place ?? "gym") => (g.plans?.[place]?.length ? g.plans[place] : PLANS[place]);

const EMPTY = { ex: [], cardio: [] };
export const dayOf = (g, iso) => ({ ...EMPTY, ...g.days[iso] });
export const setCount = (d) => d.ex.reduce((n, e) => n + e.sets.length, 0);
export const minutes = (d) => d.cardio.reduce((n, c) => n + c.min, 0);
export const trained = (g, iso) => { const d = dayOf(g, iso); return setCount(d) > 0 || d.cardio.length > 0; };
const lifted = (g, iso) => setCount(dayOf(g, iso)) > 0;
export const weekOf = (iso) => Array.from({ length: 7 }, (_, i) => addDays(monday(iso), i));

/** Which session a day gets. Sessions run in order from Monday, so a missed day is simply done next. */
export function sessionFor(g, iso) {
  const p = planFor(g);
  const chosen = p.find((s) => s.id === g.days[iso]?.session);
  return chosen ?? p[weekOf(iso).filter((d) => d < iso && lifted(g, d)).length % p.length];
}

const before = (g, iso) => Object.keys(g.days).filter((d) => d < iso).sort().reverse();
export function lastTime(g, id, iso) {
  for (const d of before(g, iso)) {
    const e = dayOf(g, d).ex.find((x) => x.id === id);
    if (e?.sets.length) return { iso: d, sets: e.sets };
  }
  return null;
}
const heaviest = (sets) => sets.reduce((n, s) => Math.max(n, s.w), 0);
export const best = (g, id, iso) => before(g, iso).reduce((n, d) => Math.max(n, heaviest(dayOf(g, d).ex.find((x) => x.id === id)?.sets ?? [])), 0);
/** What to offer for the next set: the last one today, or the first one from last time. */
export function suggest(g, id, iso) {
  const now = dayOf(g, iso).ex.find((x) => x.id === id)?.sets ?? [];
  if (now.length) return now.at(-1);
  return lastTime(g, id, iso)?.sets[0] ?? null;
}

/** Heaviest and latest weight for every lift done with a weight, most recent first. */
export function lifts(g) {
  const out = new Map();
  for (const iso of Object.keys(g.days).sort()) for (const e of dayOf(g, iso).ex) {
    const w = heaviest(e.sets);
    if (!w) continue;
    const was = out.get(e.id);
    out.set(e.id, { id: e.id, name: e.name, first: was?.first ?? w, last: w, best: Math.max(was?.best ?? 0, w), iso });
  }
  return [...out.values()].sort((a, b) => b.iso.localeCompare(a.iso) || a.name.localeCompare(b.name));
}

export function weekStats(g, iso) {
  const days = weekOf(iso);
  const groups = Object.fromEntries(GROUPS.map((n) => [n, 0]));
  let mins = 0;
  for (const d of days) {
    const day = dayOf(g, d);
    mins += minutes(day);
    for (const e of day.ex) if (known(e.id)) groups[known(e.id).group] += e.sets.length;
  }
  return { days, workouts: days.filter((d) => trained(g, d)).length, mins, groups };
}
/** Weeks in a row that reached the target. A week that isn't over yet never breaks the run. */
export function weeksRunning(g, today, target) {
  const hit = (iso) => weekStats(g, iso).workouts >= target;
  let iso = monday(today);
  let n = hit(iso) ? 1 : 0;
  while (n < 520 && hit((iso = addDays(iso, -7)))) n++;
  return n;
}
/** 0 to 3, for the twelve-week picture. */
export function effort(g, iso) {
  const d = dayOf(g, iso);
  const [s, m] = [setCount(d), minutes(d)];
  if (!s && !m) return 0;
  return s && m ? (s >= 12 ? 3 : 2) : 1;
}

const num = (n) => String(Math.round(n * 100) / 100);
export const showSet = (id, s) => (known(id)?.timed ? `${s.r} sec` : s.w ? `${num(s.w)} kg × ${s.r}` : `${s.r} reps`);
/** "10 kg × 12, 12, 10", grouping sets done at the same weight. */
export function showSets(id, sets) {
  const runs = [];
  for (const s of sets) runs.at(-1)?.[0].w === s.w ? runs.at(-1).push(s) : runs.push([s]);
  const unit = known(id)?.timed ? "sec" : "reps";
  return runs.map((r) => (r[0].w ? `${num(r[0].w)} kg × ${r.map((s) => s.r).join(", ")}` : `${r.map((s) => s.r).join(", ")} ${unit}`)).join("; ");
}
export const showCardio = (c) => `${c.type}, ${c.min} min${c.km ? `, ${num(c.km)} km` : ""}`;
export const number = (v) => { const n = parseFloat(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };

/** Changes one day, and forgets the day once nothing is left in it. */
export function editDay(g, iso, fn) {
  const d = (g.days[iso] ??= {});
  d.ex ??= [];
  d.cardio ??= [];
  fn(d);
  d.ex = d.ex.filter((e) => e.sets.length);
  if (!d.ex.length && !d.cardio.length) delete g.days[iso];
  return g;
}
export function addSet(g, iso, { name, w, r, session }, id) {
  return editDay(g, iso, (d) => {
    const key = slug(name);
    let e = d.ex.find((x) => x.id === key);
    if (!e) d.ex.push((e = { id: key, name, sets: [] }));
    e.sets.push({ id, w, r });
    if (session) d.session ??= session;
  });
}
/** The habit that a workout ticks. */
export const gymHabit = (habits) => habits.find((h) => !h.archived && h.id === "h-gym") ?? habits.find((h) => !h.archived && /\b(gym|workouts?|lift(ing)?|strength)\b/i.test(h.name));
