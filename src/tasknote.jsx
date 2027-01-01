import { useState } from "react";
import { read, write } from "./store.js";
import { noteFile } from "./lib/markdown.mjs";
import { addStep, check, steps } from "./lib/notes.mjs";
import { Read, file, free, names } from "./reading.jsx";
import { Icon, Line, Writing } from "./bits.jsx";

/* A task's steps are a note, so they can hold links, lists and pictures, and open on the Notes page too.
   The task keeps the note's name: note:Tasks/Book%20the%20trip */
export const noteOf = (t) => (t.note ? read(file(t.note)) : null);
const openNote = (name) => { location.hash = `#/notes/${encodeURIComponent(name)}`; };

export function StepsButton({ text, open, title, onClick }) {
  const s = steps(text);
  return <button type="button" className="text-btn steps-btn" aria-expanded={open} aria-label={`${s.total ? "Steps" : "Notes"} for ${title}`} onClick={onClick}><Icon name={s.total ? "tasks" : "page"} />{s.total ? `${s.done} of ${s.total} steps done` : "Notes"}</button>;
}

export function TaskNote({ t, onLink }) {
  const text = noteOf(t);
  const [edit, setEdit] = useState(false);
  const save = (v) => {
    if (text !== null) return write(file(t.note), v);
    const name = free(`Tasks/${noteFile(t.title).slice(0, 80).trim() || "Task"}`);
    write(file(name), v);
    onLink(name);
  };
  return (
    <div className="task-note">
      {edit ? <Writing bare label={`Steps and notes for ${t.title}`} rows={6} value={text ?? ""} onChange={save} placeholder="Write anything. Start a line with - [ ] for a step" />
        : text?.trim() && <Read text={text} name={t.note} go={(_, n) => openNote(n)} onCheck={(line, on) => save(check(text, line, on))} />}
      {!edit && <div className="new-task"><Icon name="plus" /><Line clearOnSave label={`Add a step to ${t.title}`} placeholder="Add a step" onSave={(s) => save(addStep(text ?? "", s))} /></div>}
      <div className="note-acts">
        <button type="button" className="text-btn" aria-pressed={edit} onClick={() => setEdit(!edit)}><Icon name={edit ? "tasks" : "pen"} />{edit ? "Done" : text ? "Edit" : "Write notes"}</button>
        {text !== null ? <button type="button" className="text-btn" onClick={() => openNote(t.note)}><Icon name="page" />Open as a note</button>
          : names().length > 0 && <select aria-label={`Use a note you have for ${t.title}`} value="" onChange={(e) => onLink(e.target.value)}><option value="">Use a note you have</option>{names().map((n) => <option key={n}>{n}</option>)}</select>}
      </div>
    </div>
  );
}
