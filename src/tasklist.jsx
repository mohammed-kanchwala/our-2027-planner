import { useState } from "react";
import { setTasks, setJson, json } from "./store.js";
import { newId, isTask } from "./lib/markdown.mjs";
import { addDays, fmt, isoDay, monday, isIso } from "./lib/dates.mjs";
import { CHOICES, everyText, kind, makeEvery, nextTask } from "./lib/repeat.mjs";
import { AREAS, Area, Line, Tick, Icon, slip } from "./bits.jsx";

const markStep = (t, done) => t.goal && t.step && setJson("goals", (g) => {
  const s = g.goals.find((x) => x.id === t.goal)?.steps.find((x) => x.id === t.step);
  if (s) s.done = done;
  return g;
});
export function toggle(t, done) {
  const next = t.every && nextTask(t, isoDay());
  setTasks((l) => {
    const out = l.map((x) => { if (x.id !== t.id) return x; const n = { ...x, done, on: isoDay() }; if (!done) delete n.on; return n; });
    if (!next) return out;
    // Ticking a repeating task adds the next one. Unticking it takes that one away again.
    if (!done) return out.filter((x) => x.id !== next.id || x.done);
    return out.some((x) => x.id === next.id) ? out : out.toSpliced(out.findIndex((x) => x.id === t.id) + 1, 0, next);
  });
  if (json("goals").goals.some((g) => g.id === t.goal)) markStep(t, done ? isoDay() : null);
}
export const patch = (id, p) => setTasks((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
export function add(title, extra = {}) { setTasks((l) => [...l, { id: newId(), title, done: false, ...extra }]); }
export function remove(t) {
  let at = 0;
  setTasks((l) => { at = l.findIndex((x) => x.id === t.id); return l.filter((x) => x.id !== t.id); });
  slip("Task deleted", () => setTasks((l) => (l.some((x) => x.id === t.id) ? l : l.toSpliced(at, 0, t))));
}
export const open = (l) => l.filter((t) => isTask(t) && !t.done);

export function when(due, today) {
  if (!due) return "";
  if (due === today) return "Today";
  if (due === addDays(today, 1)) return "Tomorrow";
  return due < today ? `Was due ${fmt(due)}` : fmt(due, { weekday: "short", day: "numeric", month: "short" });
}

let moved = null; // a new date can move a task to another list, so its options are opened again there
export function Task({ t, today, plain }) {
  const [edit, setEdit] = useState(() => moved === t.id);
  const every = !t.done && everyText(t.every);
  const move = (due) => { moved = t.id; setTimeout(() => { moved = null; }, 500); patch(t.id, { due, every: due && t.every ? makeEvery(kind(t.every), due) : undefined }); };
  const goal = t.goal && json("goals").goals.find((g) => g.id === t.goal);
  return (
    <li className={`task ${t.done ? "done" : ""} ${edit ? "editing" : ""}`}>
      <Tick on={t.done} label={t.title} onChange={(v) => toggle(t, v)} />
      <div className="body">
        <div className="struck"><Line wrap value={t.title} label="Task" onSave={(title) => patch(t.id, { title })} /></div>
        <button type="button" className={`detail ${!t.done && t.due && t.due < today ? "late" : ""}`} aria-expanded={edit} aria-label={`Details for ${t.title}`} onClick={() => setEdit(!edit)}>
          {(!plain && when(t.due, today)) || (t.area ? "" : plain ? "Details" : "No date")}{every && <span className="every">{plain ? every[0].toUpperCase() + every.slice(1) : every}</span>}<Area id={t.area} />
        </button>
        {edit && (
          <div className="options">
            <div className="chips">
              {[["Today", today], ["Tomorrow", addDays(today, 1)], ["Next Monday", addDays(monday(today), 7)], ["No date", undefined]].map(([n, d]) => (
                <button type="button" className="chip" key={n} aria-pressed={t.due === d} onClick={() => move(d)}>{n}</button>))}
              <input type="date" aria-label="Due date" value={t.due ?? ""} onChange={(e) => (isIso(e.target.value) || !e.target.value) && move(e.target.value || undefined)} />
            </div>
            <div className="chips">
              {Object.entries(AREAS).map(([id, n]) => <button type="button" className={`chip ${id}`} key={id} aria-pressed={t.area === id} onClick={() => patch(t.id, { area: t.area === id ? undefined : id })}>{n}</button>)}
            </div>
            {t.due && <div className="chips" role="group" aria-label="Repeat">
              {[["", "Just once"], ...CHOICES].map(([k, n]) => <button type="button" className="chip" key={k} aria-pressed={kind(t.every) === k} onClick={() => patch(t.id, { every: k ? makeEvery(k, t.due) : undefined })}>{n}</button>)}
            </div>}
            {goal && <p className="small">Part of {goal.title}</p>}
            <button type="button" className="text-btn" onClick={() => remove(t)}><Icon name="bin" />Delete task</button>
          </div>
        )}
      </div>
    </li>
  );
}
export function NewTask({ due, area, placeholder = "Add a task" }) {
  return <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New task" placeholder={placeholder} onSave={(t) => add(t, { due, area })} /></div>;
}
