import { useState } from "react";
import { tasks } from "../store.js";
import { isTask } from "../lib/markdown.mjs";
import { addDays, fmt } from "../lib/dates.mjs";
import { AREAS } from "../bits.jsx";
import { NewTask, Task, open } from "../tasklist.jsx";

let kept = "";
const Group = ({ title, items, today }) => (items.length ? <><h2>{title}<small>{items.length}</small></h2><ul className="list">{items.map((t) => <Task key={t.id} t={t} today={today} />)}</ul></> : null);
const byDue = (a, b) => (a.due ?? "").localeCompare(b.due ?? "");

export function TasksLeft({ today }) {
  const [area, set] = useState(kept);
  const pick = (a) => { kept = a; set(a); };
  const l = open(tasks()).filter((t) => !area || t.area === area).sort(byDue);
  const week = addDays(today, 7);
  return (
    <>
      <h1>Tasks</h1>
      <div className="chips filters" role="group" aria-label="Show">
        <button type="button" className="chip" aria-pressed={!area} onClick={() => pick("")}>Everything</button>
        {Object.entries(AREAS).map(([id, n]) => <button type="button" key={id} className={`chip ${id}`} aria-pressed={area === id} onClick={() => pick(area === id ? "" : id)}>{n}</button>)}
      </div>
      <NewTask area={area || undefined} placeholder={area ? `Add to ${AREAS[area].toLowerCase()}` : "Add a task"} />
      <Group title="Carried over" today={today} items={l.filter((t) => t.due && t.due < today)} />
      <Group title="Next seven days" today={today} items={l.filter((t) => t.due >= today && t.due <= week)} />
      <Group title="Waiting for a date" today={today} items={l.filter((t) => !t.due)} />
      {!l.length && <p className="empty">Nothing open{area ? " here" : ""}. Add the next thing you want off your mind.</p>}
    </>
  );
}
export function TasksRight({ today }) {
  const all = tasks().filter(isTask);
  const later = open(all).filter((t) => t.due > addDays(today, 7)).sort(byDue);
  const months = [...new Set(later.map((t) => t.due.slice(0, 7)))];
  const [n, more] = useState(15);
  const done = all.filter((t) => t.done).sort((a, b) => (b.on ?? "").localeCompare(a.on ?? ""));
  return (
    <>
      {months.map((m) => <Group key={m} title={fmt(`${m}-01`, { month: "long", year: "numeric" })} today={today} items={later.filter((t) => t.due.startsWith(m))} />)}
      <h2>Done<small>{done.length || ""}</small></h2>
      {done.length ? <ul className="list">{done.slice(0, n).map((t) => <Task key={t.id} t={t} today={today} />)}</ul> : <p className="empty">Ticked-off tasks collect here.</p>}
      {done.length > n && <button type="button" className="text-btn" onClick={() => more(n + 30)}>Show older</button>}
    </>
  );
}
