import { json, list, read, sections, setSections, tasks } from "../store.js";
import { bullets, isTask, parseSections, section, withSection } from "../lib/markdown.mjs";
import { addDays, addMonths, daysInMonth, fmt, isIso, monday, pad, weekKey } from "../lib/dates.mjs";
import { due } from "../lib/habits.mjs";
import { Icon, Writing } from "../bits.jsx";

const WEEK = ["What went well", "What got in the way", "What I learned", "What matters next week"];
const MONTH = ["Proudest of", "Goals on track, goals slipping", "Money", "One thing to change"];

export function JournalLeft({ arg, go, today }) {
  const days = list("daily/").map((p) => p.slice(6, 16)).filter(isIso).reverse();
  const week = monday(today);
  const ym = today.slice(0, 7);
  const has = (p) => read(p) !== null;
  const item = (key, title, done, on) => <li key={key}><button type="button" aria-current={on ? "true" : undefined} onClick={() => go("journal", key)}><span>{title}</span><small>{done ? "Written" : "Not written yet"}</small></button></li>;
  return (
    <>
      <h1>Journal and reviews</h1>
      <h2>Weekly review</h2>
      <ul className="index">{[0, -7, -14].map((n) => addDays(week, n)).map((w) => item(`w-${w}`, `${fmt(w)} to ${fmt(addDays(w, 6))}`, has(`reviews/${weekKey(w)}.md`), arg === `w-${w}` || (!arg && w === week)))}</ul>
      <h2>Monthly review</h2>
      <ul className="index">{[0, -1, -2].map((n) => addMonths(ym, n)).map((m) => item(`m-${m}`, fmt(`${m}-01`, { month: "long", year: "numeric" }), has(`reviews/${m}.md`), arg === `m-${m}`))}</ul>
      <h2>Days you’ve written<small>{days.length || ""}</small></h2>
      {days.length ? <ul className="index">{days.slice(0, 60).map((d) => { const s = sections(`daily/${d}.md`); return <li key={d}><button type="button" onClick={() => go("today", d === today ? "" : d)}><span>{fmt(d, { weekday: "short", day: "numeric", month: "short" })}</span><small className="pen">{(section(s, "Focus") || section(s, "Journal") || section(s, "Wins")).slice(0, 80)}</small></button></li>; })}</ul>
        : <p className="empty">Write on the Today page and each day appears here.</p>}
    </>
  );
}

export function JournalRight({ arg, go, today }) {
  const isMonth = /^m-\d{4}-\d{2}$/.test(arg);
  const start = isMonth ? `${arg.slice(2)}-01` : isIso(arg.slice(2)) ? monday(arg.slice(2)) : monday(today);
  const end = isMonth ? `${arg.slice(2)}-${pad(daysInMonth(arg.slice(2)))}` : addDays(start, 6);
  const path = `reviews/${isMonth ? arg.slice(2) : weekKey(start)}.md`;
  const prompts = isMonth ? MONTH : WEEK;
  const s = sections(path);
  const h = json("habits");
  const span = []; for (let d = start; d <= end; d = addDays(d, 1)) span.push(d);
  const past = span.filter((d) => d <= today);
  const wanted = past.reduce((n, d) => n + h.habits.filter((x) => !x.archived && due(x, d)).length, 0);
  const did = past.reduce((n, d) => n + Object.keys(h.log[d] ?? {}).length, 0);
  const done = tasks().filter((t) => isTask(t) && t.done && t.on >= start && t.on <= end);
  const wins = span.flatMap((d) => bullets(section(parseSections(read(`daily/${d}.md`) ?? ""), "Wins")));
  const move = (n) => go("journal", isMonth ? `m-${addMonths(arg.slice(2), n)}` : `w-${addDays(start, n * 7)}`);
  return (
    <>
      <div className="week-head">
        <button type="button" aria-label={isMonth ? "Previous month" : "Previous week"} onClick={() => move(-1)}><Icon name="left" /></button>
        <h2>{isMonth ? fmt(start, { month: "long", year: "numeric" }) : `${fmt(start)} to ${fmt(end)}`}</h2>
        <button type="button" aria-label={isMonth ? "Next month" : "Next week"} onClick={() => move(1)}><Icon name="right" /></button>
      </div>
      <p className="facts">You finished {done.length} {done.length === 1 ? "task" : "tasks"} and stamped {did} of {Math.max(wanted, did)} habits{wins.length ? ". Your wins:" : "."}</p>
      {wins.length > 0 && <ul className="wins pen">{wins.map((w, i) => <li key={i}>{w}</li>)}</ul>}
      {prompts.map((p) => <Writing key={path + p} label={p} rows={3} value={section(s, p)} onChange={(v) => setSections(path, withSection(sections(path), p, v, prompts))} />)}
    </>
  );
}
