import { useState } from "react";
import { setTasks, setJson, json, tasks, write } from "./store.js";
import { newId, isTask } from "./lib/markdown.mjs";
import { addDays, fmt, isoDay, monday, isIso } from "./lib/dates.mjs";
import { CHOICES, everyText, kind, makeEvery, nextTask } from "./lib/repeat.mjs";
import { split, untick } from "./lib/notes.mjs";
import { AREAS, Area, Line, Tick, Icon, slip } from "./bits.jsx";
import { StepsButton, TaskNote, noteOf } from "./tasknote.jsx";
import { file } from "./reading.jsx";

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
  if (next && done && noteOf(t)) write(file(t.note), untick(noteOf(t))); // the next one starts with fresh steps
  if (json("goals").goals.some((g) => g.id === t.goal)) markStep(t, done ? isoDay() : null);
}
export const patch = (id, p) => setTasks((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
export function add(title, extra = {}) { setTasks((l) => [...l, { id: newId(), title, done: false, ...extra }]); }
export function remove(t) {
  let at = 0;
  // Steps written on the task go with it. A note kept anywhere else, or with a file in it, stays.
  const text = noteOf(t);
  const bin = text !== null && split(t.note).folder === "Tasks" && !text.includes("files/notes/") && !tasks().some((x) => x.id !== t.id && x.note === t.note);
  setTasks((l) => { at = l.findIndex((x) => x.id === t.id); return l.filter((x) => x.id !== t.id); });
  if (bin) write(file(t.note), null);
  slip("Task deleted", () => { if (bin) write(file(t.note), text); setTasks((l) => (l.some((x) => x.id === t.id) ? l : l.toSpliced(at, 0, t))); });
}
/** A note that was renamed or moved keeps its tasks. */
export const carry = (from, to) => tasks().some((t) => t.note === from) && setTasks((l) => l.map((t) => (t.note === from ? { ...t, note: to } : t)));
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
  const [steps, setSteps] = useState(false);
  const text = noteOf(t);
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
        {text !== null && <StepsButton text={text} open={steps} title={t.title} onClick={() => setSteps(!steps)} />}
        {steps && <TaskNote t={t} onLink={(note) => patch(t.id, { note })} />}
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
            <div className="note-acts">{text === null ? !steps && <button type="button" className="text-btn" onClick={() => { setSteps(true); setEdit(false); }}><Icon name="tasks" />Add steps or notes</button>
              : split(t.note).folder !== "Tasks" && <button type="button" className="text-btn" onClick={() => { setSteps(false); patch(t.id, { note: undefined }); }}><Icon name="x" />Unlink the note</button>}
            <button type="button" className="text-btn" onClick={() => remove(t)}><Icon name="bin" />Delete task</button></div>
          </div>
        )}
      </div>
    </li>
  );
}
export function NewTask({ due, area, placeholder = "Add a task" }) {
  return <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New task" placeholder={placeholder} onSave={(t) => add(t, { due, area })} /></div>;
}
