import { addDays, addMonths, daysInMonth, pad } from "./dates.mjs";

// A repeating task has `every:month` in its line in tasks.md. `every:month-31` also remembers the day,
// so a bill due on the 31st goes back to the 31st after February.
const EVERY = /^(\d*)(day|week|month|year)(?:-(\d{1,2}))?$/;
export const CHOICES = [["week", "Every week"], ["month", "Every month"], ["3month", "Every 3 months"], ["year", "Every year"]];
export const kind = (every) => (every ?? "").replace(/-\d+$/, "");
export const everyText = (every) => {
  const m = (every ?? "").match(EVERY);
  return m ? (+m[1] > 1 ? `every ${+m[1]} ${m[2]}s` : `every ${m[2]}`) : "";
};
/** The value to save for a task due on this day. */
export function makeEvery(k, due) {
  const day = +due.slice(8);
  return /(month|year)$/.test(k) && day > 28 ? `${k}-${day}` : k;
}
function step(due, every, n) {
  const [, count, unit, day] = every.match(EVERY);
  const by = (+count || 1) * n;
  if (unit === "day" || unit === "week") return addDays(due, by * (unit === "week" ? 7 : 1));
  const ym = addMonths(due.slice(0, 7), by * (unit === "year" ? 12 : 1));
  return `${ym}-${pad(Math.min(+(day ?? due.slice(8)), daysInMonth(ym)))}`;
}
/** The first date after `due` that hasn't already gone by. */
export function nextDue(due, every, today) {
  if (!due || !EVERY.test(every ?? "")) return null;
  let n = 1;
  while (step(due, every, n) < today) n++;
  return step(due, every, n);
}
/** The task that follows this one. Its id comes from the date, so two devices make the same task.
 *  An amount in brackets at the end, like (£120.50), belongs to one date only, so it isn't carried over. */
export function nextTask(t, today) {
  const due = nextDue(t.due, t.every, today);
  if (!due) return null;
  const { step: _, on: __, ...rest } = t;
  return { ...rest, title: rest.title.replace(/\s*\(£[\d,.]+\)$/, ""), id: `${t.id.split(".")[0]}.${due.replace(/-/g, "")}`, done: false, due };
}
