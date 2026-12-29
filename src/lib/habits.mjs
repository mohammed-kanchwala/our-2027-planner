import { addDays, weekday } from "./dates.mjs";
export const due = (h, iso) => (!h.from || iso >= h.from) && (!h.days?.length || h.days.includes(weekday(iso)));
/** Scheduled days in a row. A day that isn't over yet never breaks a streak. */
export function streak(h, log, today) {
  let n = 0;
  let d = today;
  if (!log[d]?.[h.id]) d = addDays(d, -1);
  for (let i = 0; i < 800; i++, d = addDays(d, -1)) {
    if (log[d]?.[h.id]) n++;
    else if (due(h, d)) break;
    else if (h.from && d < h.from) break;
  }
  return n;
}
