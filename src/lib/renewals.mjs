// Things that run out, and the documents that prove them. A date is "YYYY-MM-DD", or "YYYY-MM"
// when only the month is known. The scans stay in Google Drive: only a link to each is kept here.
import { addMonths, daysBetween, daysInMonth, fmt, isIso, pad } from "./dates.mjs";

export const KINDS = { id: "Identity and travel", home: "Home and car", money: "Money and tax", health: "Health", work: "Work and study", family: "Family" };
export const LEADS = [[1, "1 month"], [3, "3 months"], [6, "6 months"], [12, "1 year"], [24, "2 years"]];
export const COMMON = [
  { title: "Passport", lead: 12, area: "family" }, { title: "Visa", lead: 6, area: "family" }, { title: "Driving licence", lead: 3, area: "family" },
  { title: "Car insurance", lead: 1, area: "money" }, { title: "MOT", lead: 1, area: "money" }, { title: "Home insurance", lead: 1, area: "money" }];
/** How early to start and which area it belongs to, guessed from the name. */
export const guess = (title) => { const { lead, area } = COMMON.find((c) => title.toLowerCase().includes(c.title.toLowerCase())) ?? { lead: 3 }; return { lead, ...(area && { area }) }; };

export const isWhen = (s) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(s ?? "") ? true : isIso(s));
/** A month on its own counts from its first day, so a reminder is never late. */
export const first = (ends) => (ends.length === 7 ? `${ends}-01` : ends);
const last = (ends) => (ends.length === 7 ? `${ends}-${pad(daysInMonth(ends))}` : ends);
export function shift(iso, months) {
  const ym = addMonths(iso.slice(0, 7), months);
  return iso.length === 7 ? ym : `${ym}-${pad(Math.min(+iso.slice(8), daysInMonth(ym)))}`;
}
export const opens = (r) => shift(first(r.ends), -(r.lead ?? 3));
export const state = (r, today) => (!isWhen(r.ends) ? "undated" : last(r.ends) < today ? "past" : opens(r) <= today ? "open" : "later");
export const byEnds = (a, b) => first(a.ends).localeCompare(first(b.ends)) || a.title.localeCompare(b.title);
export const show = (ends, short) => fmt(first(ends), { ...(ends.length > 7 && { day: "numeric" }), month: short ? "short" : "long", year: "numeric" });

const many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** How far off, in the largest unit that is still useful. Rounds down, so there is never less time than it says. */
export function away(ends, today) {
  const gone = last(ends) < today;
  const [a, b] = gone ? [last(ends), today] : [today, first(ends)];
  if (a >= b) return ends.length === 7 ? "This month" : "Today";
  const days = daysBetween(a, b);
  let months = (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
  if (shift(a, months) > b) months--;
  const text = months >= 24 ? many(Math.floor(months / 12), "year") : months >= 2 ? many(months, "month") : many(days, "day");
  return gone ? `${text} ago` : text;
}

/** What today's page should mention: past or inside its reminder, unless it's already an open task. */
export function pressing(items, tasks, today) {
  const taken = new Set(tasks.filter((t) => !t.done && t.renew).map((t) => t.renew));
  return items.filter((r) => { const s = state(r, today); return s === "past" || (s === "open" && !taken.has(r.id)); }).sort(byEnds);
}
/** 0% offers already on the Money page, so they show beside everything else that ends. */
export const offers = (cards, today) => cards.filter((c) => isIso(c.promoEnds) && c.promoEnds >= today && (c.history ?? []).at(-1)?.balance > 0)
  .map((c) => ({ id: `card:${c.id}`, title: `0% on ${c.name}`, ends: c.promoEnds, lead: 6, area: "money", card: true }));

/** Years down, months across. `ends` holds what runs out in a month, `on` is the first thing whose reminder is running. */
export function ahead(items, today, { least = 5, most = 15 } = {}) {
  const from = +today.slice(0, 4);
  const dated = items.filter((r) => isWhen(r.ends) && r.ends.slice(0, 7) >= today.slice(0, 7)).sort(byEnds);
  const to = Math.min(from + most - 1, Math.max(from + least - 1, ...dated.map((r) => +r.ends.slice(0, 4))));
  const rows = Array.from({ length: to - from + 1 }, (_, i) => ({ year: from + i, months: Array.from({ length: 12 }, (_, m) => {
    const ym = `${from + i}-${pad(m + 1)}`;
    return { ym, now: ym === today.slice(0, 7), ends: dated.filter((r) => r.ends.slice(0, 7) === ym), on: dated.find((r) => opens(r).slice(0, 7) <= ym && r.ends.slice(0, 7) > ym) };
  }) }));
  return { rows, beyond: dated.filter((r) => +r.ends.slice(0, 4) > to) };
}

/** Move to the new date and remember the old one. */
export function renew(r, ends, today) {
  r.past = [...(r.past ?? []).filter((p) => p.id !== r.ends), { id: r.ends, on: today }];
  r.ends = ends;
}

/** Only web addresses can be opened, never "javascript:" and the like. */
export function link(text) {
  try { const u = new URL(text.trim()); return u.protocol === "https:" ? u.href : null; } catch { return null; }
}
export const inDrive = (href) => /^https:\/\/(drive|docs)\.google\.com\//.test(href ?? "");
/** Passport, licence and card numbers don't belong in here. This spots the likely ones, to warn about. */
export const numberLike = (text = "") => /(^|[^\w/])(\d{9}|[A-Z]{1,2}\d{6,8}|\d{4}([ -]?\d{4}){2}[ -]?\d{1,7}|[A-Z9]{5}\d{6}[A-Z9]{2}\w{3})(?![\w/])/i.test(text);
