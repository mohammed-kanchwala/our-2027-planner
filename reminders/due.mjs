/** Today's date where the planner's owner is, whatever time zone the sender runs in. */
export const localDay = (now = new Date(), zone = "Europe/London") => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(now);
const after = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const OPEN = /^\s*[-*]\s*\[ \]\s+(.*?)\s+Due\s+(\d{4}-\d{2}-\d{2})\s*(?:<!--(.*?)-->)?\s*$/i;

/** Is a repeating task due again on this day? This keeps bills in the reminders when an earlier one was never ticked off. */
function again({ due, every }, day) {
  const m = every?.match(/^(\d*)(day|week|month|year)(?:-(\d+))?$/);
  if (!m || day <= due) return false;
  const n = +m[1] || 1;
  const [a, b] = [due, day].map((x) => x.split("-").map(Number));
  if (m[2] === "day" || m[2] === "week") return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 864e5) % (n * (m[2] === "week" ? 7 : 1)) === 0;
  const months = (b[0] - a[0]) * 12 + b[1] - a[1];
  return months % (n * (m[2] === "year" ? 12 : 1)) === 0 && b[2] === Math.min(+(m[3] ?? a[2]), new Date(Date.UTC(b[0], b[1], 0)).getUTCDate());
}

/** What to send this morning: one message for today and one for tomorrow, if anything is due. */
export function messages(md, today) {
  const open = md.split(/\r?\n/).map((l) => l.match(OPEN)).filter(Boolean).map(([, title, due, meta]) => ({ title, due, every: meta?.match(/\bevery:(\S+)/)?.[1] }));
  const say = (day, name) => {
    const l = open.filter((t) => t.due === day || again(t, day));
    if (!l.length) return [];
    // An amount in brackets belongs to the first date only.
    const text = (t) => (t.due === day ? t.title : t.title.replace(/\s*\(£[\d,.]+\)$/, ""));
    const lines = l.slice(0, 6).map((t) => (l.length > 1 ? `• ${text(t)}` : text(t)));
    if (l.length > 6) lines.push(`and ${l.length - 6} more`);
    const late = name === "today" ? open.filter((t) => t.due < today && !l.includes(t)).length : 0;
    if (late) lines.push(`${late} older ${late > 1 ? "tasks are" : "task is"} still open.`);
    return [{ title: l.length > 1 ? `${l.length} tasks due ${name}` : `Due ${name}`, body: lines.join("\n"), tag: `${name}-${today}` }];
  };
  return [...say(today, "today"), ...say(after(today), "tomorrow")];
}
