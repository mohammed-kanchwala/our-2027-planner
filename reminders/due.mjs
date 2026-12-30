/** Today's date where the planner's owner is, whatever time zone the sender runs in. */
export const localDay = (now = new Date(), zone = "Europe/London") => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(now);
const after = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const OPEN = /^\s*[-*]\s*\[ \]\s+(.*?)\s+Due\s+(\d{4}-\d{2}-\d{2})\s*(?:<!--.*?-->)?\s*$/i;

/** What to send this morning: one message for today and one for tomorrow, if anything is due. */
export function messages(md, today) {
  const open = md.split(/\r?\n/).map((l) => l.match(OPEN)).filter(Boolean).map(([, title, due]) => ({ title, due }));
  const say = (day, name) => {
    const l = open.filter((t) => t.due === day);
    if (!l.length) return [];
    const lines = l.slice(0, 5).map((t) => (l.length > 1 ? `• ${t.title}` : t.title));
    if (l.length > 5) lines.push(`and ${l.length - 5} more`);
    const late = name === "today" ? open.filter((t) => t.due < today).length : 0;
    if (late) lines.push(`${late} older ${late > 1 ? "tasks are" : "task is"} still open.`);
    return [{ title: l.length > 1 ? `${l.length} tasks due ${name}` : `Due ${name}`, body: lines.join("\n"), tag: `${name}-${today}` }];
  };
  return [...say(today, "today"), ...say(after(today), "tomorrow")];
}
