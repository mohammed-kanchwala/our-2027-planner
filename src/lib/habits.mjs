import { addDays, monday, weekday } from "./dates.mjs";

/* A habit is due every day (`days: []`), on chosen weekdays (`days: [5]`), or on any `times` days a week.
   `was` holds earlier plans, oldest first, each good until the day in `before`, so changing a habit never rewrites its past. */
const plan = (h, iso) => h.was?.find((p) => iso < p.before) ?? h;
/** Is this one of the habit's days of the week? Only these can be ticked, even before its start date. */
export const fits = (h, iso) => { const p = plan(h, iso); return !p.off && (!!p.times || !p.days?.length || p.days.includes(weekday(iso))); };
export const due = (h, iso) => (!h.from || iso >= h.from) && fits(h, iso);
/** A tick already on another day can still be taken off. */
export const canTick = (h, log, iso, today) => iso <= today && (fits(h, iso) || !!log[iso]?.[h.id]);

const week = (iso) => Array.from({ length: 7 }, (_, i) => addDays(monday(iso), i));
export const weekCount = (h, log, iso) => week(iso).filter((d) => log[d]?.[h.id]).length;
/** Does this day need it? An any-day habit only asks once there are no spare days left in the week. */
export function asked(h, log, iso) {
  if (!due(h, iso)) return false;
  const { times } = plan(h, iso);
  if (!times || log[iso]?.[h.id]) return true;
  return times - weekCount(h, log, iso) >= 8 - weekday(iso);
}
/** Any-day habits to offer: not yet done often enough this week, or ticked on this day. */
export const offered = (h, log, iso) => !!h.times && due(h, iso) && (!!log[iso]?.[h.id] || weekCount(h, log, iso) < h.times);

/** Scheduled days in a row, or weeks in a row for an any-day habit. What isn't over yet never breaks it. */
export function streak(h, log, today) {
  let n = 0;
  if (h.times) {
    for (let d = monday(today), i = 0; i < 120; i++, d = addDays(d, -7)) {
      const p = plan(h, d);
      if (p.off) continue;
      if (!p.times) break;
      if (weekCount(h, log, d) >= p.times) n++;
      else if (i) break;
    }
    return n;
  }
  for (let d = today, i = 0; i < 800; i++, d = addDays(d, -1)) {
    if (plan(h, d).times) break;
    if (!fits(h, d)) continue;
    if (log[d]?.[h.id]) n++;
    else if (d !== today) break;
  }
  return n;
}

/** How often it was done out of how often it was asked for, between two days. Today only counts once it's ticked. */
export function kept(h, log, from, to, today) {
  let [did, of] = [0, 0];
  const end = to < today ? to : today;
  const on = (d) => !!log[d]?.[h.id];
  for (let m = monday(from); m <= end; m = addDays(m, 7)) {
    const days = week(m).filter((d) => d >= from && d <= to);
    const { times } = plan(h, days[0]);
    if (h.archived || times) {
      const c = days.filter((d) => d <= end && on(d)).length;
      const open = days.filter((d) => due(h, d)).length;
      const spare = days.filter((d) => d > today || (d === today && !on(d))).length;
      const got = h.archived ? c : Math.min(c, times);
      did += got;
      of += h.archived ? c : Math.max(got, Math.round((times * open) / 7) - spare);
    } else for (const d of days) {
      if (d > end || !fits(h, d) || plan(h, d).times) continue;
      if (on(d)) { did++; of++; } else if (d !== today && due(h, d)) of++;
    }
  }
  return { did, of };
}

/** Change how often. It counts from this Monday, and earlier weeks keep the plan they had. */
export function setPlan(h, { days = [], times }, today) {
  const start = monday(today);
  if ((h.was?.at(-1)?.before ?? h.from ?? "") < start) (h.was ??= []).push({ before: start, days: h.days ?? [], ...(h.times && { times: h.times }) });
  h.days = times || days.length === 7 ? [] : [...days].sort();
  if (times) h.times = times; else delete h.times;
}
export const putAway = (h, today) => { h.archived = today; };
/** The time it was away counts as rest, so a streak carries on. */
export function bringBack(h, today) {
  const since = h.archived;
  delete h.archived;
  if (typeof since !== "string" || since >= today) return;
  if ((h.was?.at(-1)?.before ?? h.from ?? "") < since) (h.was ??= []).push({ before: since, days: h.days ?? [], ...(h.times && { times: h.times }) });
  (h.was ??= []).push({ before: today, off: 1 });
}

const NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0]);
export function howOften({ days = [], times }) {
  if (times) return times === 1 ? "Once a week, any day" : `${times} times a week, any days`;
  if (!days.length) return "Every day";
  if (days.join() === "1,2,3,4,5") return "Weekdays";
  if (days.join() === "6,7") return "Weekends";
  return and(days.map((d) => (days.length > 2 ? NAMES[d - 1].slice(0, 3) : `${NAMES[d - 1]}s`)));
}

const DAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:days?|s)?";
const COUNT = { once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** Reads how often from the end of what was typed: "Call Mum every Friday", "Stretch 3 times a week". */
export function readHabit(text) {
  const t = text.trim();
  const cut = (re, fn) => { const m = t.match(re); const name = m && t.slice(0, m.index).replace(/[\s,]+$/, ""); return name ? { name, ...fn(m) } : null; };
  return cut(/\s(?:every ?day|daily|each day)$/i, () => ({ days: [] }))
    ?? cut(/\s(?:on|every|each) week(day|end)s?$/i, (m) => ({ days: m[1].toLowerCase() === "day" ? [1, 2, 3, 4, 5] : [6, 7] }))
    ?? cut(/\s(once|twice|(?:[1-7]|one|two|three|four|five|six) ?(?:times|x|days?)) (?:a|per|each|every) week$/i, (m) => { const w = m[1].toLowerCase().match(/^(\d|[a-z]+)/)[0]; const n = +w || COUNT[w]; return n === 7 ? { days: [] } : { days: [], times: n }; })
    ?? cut(new RegExp(`\\s(?:on|every|each) (${DAY}(?:(?:\\s*,\\s*|\\s*&\\s*|\\s+)(?:and )?${DAY})*)$`, "i"), (m) => ({ days: [...new Set(m[1].toLowerCase().match(new RegExp(DAY, "g")).map((d) => NAMES.findIndex((n) => n.toLowerCase().startsWith(d.slice(0, 3))) + 1))].sort() }))
    ?? { name: t };
}

export const PARTS = { morning: "Morning", day: "Daytime", evening: "Evening" };
/** Habits in the order of the day, those without a time last. */
export const byPart = (l) => [...Object.keys(PARTS), undefined].map((p) => [p, l.filter((h) => (PARTS[h.part] ? h.part : undefined) === p)]).filter(([, x]) => x.length);

export const IDEAS = [
  { name: "Drink a glass of water", cue: "wake up", part: "morning", mark: "drop", area: "health" },
  { name: "Make the bed", cue: "get up", part: "morning", mark: "star", area: "family" },
  { name: "Stretch for two minutes", cue: "brush my teeth", part: "morning", mark: "run", area: "health" },
  { name: "Write down the one thing that matters today", cue: "sit at my desk", part: "morning", mark: "pen", area: "career" },
  { name: "Walk for five minutes", cue: "finish lunch", part: "day", mark: "leaf", area: "health" },
  { name: "Read one page", cue: "get into bed", part: "evening", mark: "book", area: "career" },
  { name: "Clear the kitchen worktop", cue: "finish dinner", part: "evening", mark: "leaf", area: "family" },
  { name: "Write down what I spent", cue: "put my keys down", part: "evening", mark: "pound", area: "money" },
  { name: "Name one good thing from today", cue: "turn off the light", part: "evening", mark: "moon", area: "faith" },
];
