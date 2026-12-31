import { useState } from "react";
import { json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { addDays, addMonths, daysInMonth, fmt, monday, pad } from "../lib/dates.mjs";
import { due, streak } from "../lib/habits.mjs";
import { AREAS, Icon, Line, Mark, markNames, slip } from "../bits.jsx";
import { Stamp, stamp } from "./Today.jsx";

const edit = (id, fn) => setJson("habits", (d) => { const h = d.habits.find((x) => x.id === id); if (h) { fn(h); delete h.eg; } return d; });
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function Options({ h }) {
  const days = h.days?.length ? h.days : [1, 2, 3, 4, 5, 6, 7];
  return (
    <div className="options">
      <div className="chips" role="group" aria-label="Days">{DAYS.map((n, i) => <button type="button" className="chip" key={n} aria-pressed={days.includes(i + 1)} onClick={() => edit(h.id, (x) => {
        const next = days.includes(i + 1) ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort();
        if (next.length) x.days = next.length === 7 ? [] : next; })}>{n}</button>)}</div>
      <div className="chips" role="group" aria-label="Area">{Object.entries(AREAS).map(([id, n]) => <button type="button" className={`chip ${id}`} key={id} aria-pressed={h.area === id} onClick={() => edit(h.id, (x) => { x.area = id; })}>{n}</button>)}</div>
      <div className="chips" role="group" aria-label="Stamp">{markNames.map((m) => <button type="button" className="chip mark-chip" key={m} aria-label={m} aria-pressed={h.mark === m} onClick={() => edit(h.id, (x) => { x.mark = m; })}><Mark name={m} /></button>)}</div>
      <button type="button" className="text-btn" onClick={() => { edit(h.id, (x) => { x.archived = true; }); slip("Habit put away. Its history is kept", () => edit(h.id, (x) => { delete x.archived; })); }}><Icon name="bin" />Put habit away</button>
    </div>
  );
}

export function HabitsLeft({ arg, go, today }) {
  const d = json("habits");
  const [from, setFrom] = useState(monday(today));
  const [opts, setOpts] = useState(null);
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const l = d.habits.filter((h) => !h.archived);
  return (
    <>
      <h1>Habits</h1>
      <div className="week-head">
        <button type="button" aria-label="Previous week" onClick={() => setFrom(addDays(from, -7))}><Icon name="left" /></button>
        <h2>{fmt(from)} to {fmt(week[6])}</h2>
        <button type="button" aria-label="Next week" onClick={() => setFrom(addDays(from, 7))}><Icon name="right" /></button>
      </div>
      <ul className="habit-week">
        {l.map((h) => (
          <li key={h.id}>
            <div className="habit-name">
              <Line value={h.name} label="Habit" onSave={(name) => edit(h.id, (x) => { x.name = name; })} />
              <button type="button" className="link small" aria-expanded={opts === h.id} onClick={() => setOpts(opts === h.id ? null : h.id)}>Change</button>
              <button type="button" className="link small" aria-pressed={arg === h.id} onClick={() => go("habits", arg === h.id ? "" : h.id)}>{arg === h.id ? "Show all" : "Year"}</button>
            </div>
            <div className="seven">{week.map((iso, i) => (
              <div key={iso} className={iso === today ? "now" : ""}><small>{DAYS[i][0]}</small>{iso > today ? <span className={`slot ${due(h, iso) ? "" : "rest"}`} /> : due(h, iso) || d.log[iso]?.[h.id] || (h.from && iso < h.from) ? <Stamp small h={{ ...h, name: `${h.name}, ${fmt(iso)}` }} iso={iso} on={d.log[iso]?.[h.id]} /> : <span className="slot rest" />}</div>))}</div>
            {opts === h.id && <Options h={h} />}
          </li>
        ))}
      </ul>
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New habit" placeholder="Add a habit" onSave={(name) => setJson("habits", (x) => { x.habits.push({ id: newId(), area: "health", name, mark: "star", days: [], from: today }); return x; })} /></div>
    </>
  );
}

export function HabitsRight({ arg, today }) {
  const d = json("habits");
  const [tip, setTip] = useState(null);
  const shown = d.habits.filter((h) => (arg ? h.id === arg : !h.archived));
  const one = arg ? shown[0] : null;
  const cell = (iso) => {
    const wanted = shown.filter((h) => due(h, iso));
    const done = shown.filter((h) => d.log[iso]?.[h.id]).length;
    return { done, of: Math.max(wanted.length, done), level: done ? Math.max(1, Math.ceil((done / Math.max(wanted.length, done)) * 4)) : 0 };
  };
  const text = (iso) => { const c = cell(iso); return `${fmt(iso, { weekday: "short", day: "numeric", month: "long" })}: ${one ? (c.done ? "done" : c.of ? "not done" : "rest day") : `${c.done} of ${c.of} done`}`; };
  const days = Array.from({ length: 12 }, (_, m) => addMonths("2027-01", m));
  const total = Object.entries(d.log).filter(([k]) => k.startsWith("2027")).reduce((n, [, v]) => n + shown.filter((h) => v[h.id]).length, 0);
  return (
    <>
      <h2>{one ? one.name : "The whole year"}<small>{total} {total === 1 ? "stamp" : "stamps"} in 2027</small></h2>
      <div className={`year ${one ? one.area : ""}`} onPointerLeave={() => setTip(null)}>
        {days.map((ym) => (
          <div className="year-row" key={ym}><span>{fmt(`${ym}-01`, { month: "short" })}</span>
            {Array.from({ length: daysInMonth(ym) }, (_, i) => { const iso = `${ym}-${pad(i + 1)}`; const c = cell(iso);
              return <i key={iso} className={`l${c.level} ${iso === today ? "now" : ""}`} title={text(iso)} onPointerEnter={() => setTip(iso)} onClick={() => (one && iso <= today ? stamp(one, iso) : setTip(iso))} />; })}
          </div>))}
      </div>
      <p className="small tip" aria-live="polite">{tip ? text(tip) : one ? "Tap a past day to stamp it." : "Stronger colour means more of that day’s habits were done."}</p>
      <h2>Running streaks</h2>
      <table className="plain"><thead><tr><th>Habit</th><th>In a row</th><th>Last 30 days</th></tr></thead><tbody>
        {shown.map((h) => { const span = Array.from({ length: 30 }, (_, i) => addDays(today, -i)).filter((x) => due(h, x) || d.log[x]?.[h.id]); const n = span.filter((x) => d.log[x]?.[h.id]).length;
          return <tr key={h.id}><td>{h.name}</td><td>{streak(h, d.log, today)}</td><td>{n} of {span.length}</td></tr>; })}
      </tbody></table>
    </>
  );
}
