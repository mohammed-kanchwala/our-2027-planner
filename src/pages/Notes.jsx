import { Fragment, useEffect, useRef, useState } from "react";
import { read, tasks, write } from "../store.js";
import { isTask, noteFile } from "../lib/markdown.mjs";
import { check, gist, join, relink, shelve, split } from "../lib/notes.mjs";
import { Read, file, free, names } from "../reading.jsx";
import { add as addTask, carry } from "../tasklist.jsx";
import { Add, Attached, attach, dropAll, onlyHere } from "../attached.jsx";
import { Icon, Line, Writing, slip } from "../bits.jsx";

const open = new Set(); // folders left open, for as long as the planner is

export function NotesLeft({ arg, go }) {
  const [q, setQ] = useState("");
  const all = names();
  const here = split(arg).folder;
  const word = q.trim().toLowerCase();
  const hit = word ? all.filter((n) => `${n} ${read(file(n))}`.toLowerCase().includes(word)).sort((a, b) => b.toLowerCase().includes(word) - a.toLowerCase().includes(word)) : [];
  const row = (n, small) => <li key={n}><button type="button" aria-current={n === arg ? "true" : undefined} onClick={() => go("notes", n)}><span className="pen">{split(n).title}</span><small>{small}</small></button></li>;
  const add = (t) => { const n = noteFile(t); if (!n) return; const f = free(n); write(file(f), ""); go("notes", f); };
  return (
    <>
      <h1>Notes</h1>
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New note" placeholder="Name a new note" onSave={add} /></div>
      {all.length > 5 && <input className="search" type="search" placeholder="Search notes" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />}
      {word ? <ul className="index">{hit.map((n) => row(n, split(n).folder))}</ul>
        : shelve(all).map(({ folder, notes }) => {
          const ul = <ul className="index">{notes.map((n) => row(n, gist(read(file(n)) ?? "")))}</ul>;
          return folder ? <Folder key={folder} name={folder} count={notes.length} start={folder === here}>{ul}</Folder> : <Fragment key="">{ul}</Fragment>;
        })}
      {word ? !hit.length && <p className="empty">No notes match.</p> : !all.length && <p className="empty">No notes yet. Give one a name to begin.</p>}
    </>
  );
}

function Folder({ name, count, start, children }) {
  const [on, set] = useState(start || open.has(name));
  const flip = (v) => { v ? open.add(name) : open.delete(name); set(v); };
  useEffect(() => { if (start) flip(true); }, [start]);
  return (
    <section className="folder">
      <button type="button" className="folder-head" aria-expanded={on} onClick={() => flip(!on)}><Icon name="right" /><span>{name}</span><small>{count}</small></button>
      {on && children}
    </section>
  );
}

export function NotesRight({ arg, go }) {
  const text = arg ? read(file(arg)) : null;
  if (text === null) return <p className="empty">{names().length ? "Choose a note, or name a new one." : "Your note opens on this page."}</p>;
  return <Note key={arg} arg={arg} go={go} text={text} />;
}

function Note({ arg, go, text }) {
  const { folder, title } = split(arg);
  const [edit, setEdit] = useState(!text);
  const [naming, setNaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const all = names();
  const folders = shelve(all).map((s) => s.folder).filter(Boolean);
  const put = (to) => { if (!to || to === arg) return; const f = free(to); write(file(f), relink(text, arg, f)); write(file(arg), null); carry(arg, f); go("notes", f); };
  const move = (f) => { setNaming(false); put(join(f, title)); };
  const bin = () => { const undo = dropAll(onlyHere(arg, text)); write(file(arg), null); go("notes"); slip("Note deleted", () => { undo(); write(file(arg), text); go("notes", arg); }); };
  const task = tasks().find((t) => isTask(t) && !t.done && t.note === arg);
  const make = () => { addTask(title, { note: arg }); slip("Added to your tasks, without a date", () => go("tasks"), "Open Tasks"); };
  const area = useRef(null);
  const at = () => area.current?.querySelector("textarea")?.selectionStart;
  const paste = (e) => { const l = [...e.clipboardData.files]; if (l.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); attach(arg, l, at()); } };
  return (
    <>
      <Line className="note-title" value={title} label="Note title" onSave={(t) => { const n = noteFile(t); if (n && n !== title) put(join(folder, n)); }} />
      <div className="note-bar">
        <button type="button" className="text-btn to-list" onClick={() => go("notes")}><Icon name="left" />All notes</button>
        <button type="button" className="text-btn" aria-pressed={edit} onClick={() => setEdit(!edit)}><Icon name={edit ? "tasks" : "pen"} />{edit ? "Done" : "Edit"}</button>
        {!edit && <button type="button" className="text-btn" aria-expanded={adding} onClick={() => setAdding(!adding)}><Icon name="clip" />Attach</button>}
        {task ? <button type="button" className="text-btn" onClick={() => go("tasks")}><Icon name="tasks" />See its task</button> : <button type="button" className="text-btn" onClick={make}><Icon name="plus" />Make a task</button>}
        {naming ? <Line autoFocus clearOnSave label="New folder" placeholder="Name the folder" onSave={(t) => { const n = noteFile(t); if (n) move(n); }} />
          : <label>Folder<select value={folder} onChange={(e) => (e.target.value === "\n" ? setNaming(true) : move(e.target.value))}><option value="">None</option>{folders.map((f) => <option key={f}>{f}</option>)}<option value={"\n"}>New folder…</option></select></label>}
      </div>
      {(edit || adding) && <Add note={arg} at={at} go={go} onAdded={() => { setEdit(false); setAdding(false); }} />}
      {edit ? <div ref={area} onPaste={paste}><Writing bare label="Note" rows={14} value={text} onChange={(v) => write(file(arg), v)} placeholder="Write anything" /><Attached note={arg} text={text} /></div> : <Read text={text} name={arg} go={go} onCheck={(line, on) => write(file(arg), check(text, line, on))} />}
      <button type="button" className="text-btn" onClick={bin}><Icon name="bin" />Delete note</button>
    </>
  );
}
