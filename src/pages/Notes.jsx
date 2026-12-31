import { Fragment, useEffect, useRef, useState } from "react";
import { getSettings, list, read, write } from "../store.js";
import { noteFile } from "../lib/markdown.mjs";
import { blocks, check, gist, inline, join, relink, resolve, shelve, split } from "../lib/notes.mjs";
import { Add, Attached, FileLink, Picture, attach, dropAll, onlyHere } from "../attached.jsx";
import { isImage } from "../lib/attach.mjs";
import { Icon, Line, Tick, Writing, slip } from "../bits.jsx";

const file = (t) => `notes/${t}.md`;
const free = (t) => { let n = t; for (let i = 2; read(file(n)) !== null; i++) n = `${t} ${i}`; return n; };
const names = () => list("notes/").map((p) => p.slice(6, -3)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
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

function Words({ text, name, go }) {
  const draw = (k, i) => {
    if (typeof k === "string") return k.split("\n").map((s, j) => <Fragment key={`${i}-${j}`}>{j > 0 && <br />}{s}</Fragment>);
    if (k.type === "code") return <code key={i}>{k.text}</code>;
    const kids = k.kids.map(draw);
    if (k.type !== "link") return <k.type key={i}>{kids}</k.type>;
    if (/^(https?:|mailto:|tel:)/i.test(k.href)) return <a key={i} href={k.href} target="_blank" rel="noreferrer">{kids}</a>;
    const path = /^[a-z][a-z\d+.-]*:|^[/#]/i.test(k.href) ? null : resolve(name, k.href);
    if (path?.startsWith("notes/") && path.endsWith(".md")) {
      const want = path.slice(6, -3);
      const to = read(path) !== null ? want : names().find((n) => split(n).title === split(want).title); // it may have moved since
      if (to) return <button type="button" className="link" key={i} onClick={() => go("notes", to)}>{kids}</button>;
    } else if (path?.startsWith("files/")) {
      const name = gist(k.kids.map((x) => (typeof x === "string" ? x : x.text ?? "")).join("")) || path.split("/").pop();
      return k.image && isImage(path) ? <Picture key={`${i}-${path}`} path={path} name={name} /> : <FileLink key={i} path={path} name={path.startsWith("files/notes/") ? name : path.split("/").pop()}>{kids}</FileLink>;
    } else if (path && getSettings().repo) return <a key={i} href={`https://github.com/${getSettings().repo}/blob/HEAD/${path.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noreferrer">{kids}</a>;
    return <Fragment key={i}>{kids}</Fragment>;
  };
  return inline(text).map(draw);
}

/** A note as you'd read it: headings, lists you can tick, tables and links. */
function Read({ text, name, go, onCheck }) {
  const w = (t) => <Words text={t} name={name} go={go} />;
  return (
    <div className="read">
      {blocks(text).map((b, i) => {
        if (b.type === "head") return b.level < 3 ? <h2 key={i}>{w(b.text)}</h2> : <h3 key={i}>{w(b.text)}</h3>;
        if (b.type === "rule") return <hr key={i} />;
        if (b.type === "code") return <pre key={i} tabIndex={0}>{b.text}</pre>;
        if (b.type === "quote") return <blockquote key={i}>{w(b.text)}</blockquote>;
        if (b.type === "table") return <div className="scroll" key={i} tabIndex={0}><table>{b.head.some(Boolean) && <thead><tr>{b.head.map((c, j) => <th key={j}>{w(c)}</th>)}</tr></thead>}<tbody>{b.rows.filter((r) => r.some(Boolean)).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{w(c.replace(/<br\s*\/?>/gi, "\n"))}</td>)}</tr>)}</tbody></table></div>;
        if (b.type === "list") return <ul key={i}>{b.items.map((t) => <li key={t.line} className={t.check === null ? "" : `box ${t.check ? "done" : ""}`} style={{ "--d": t.depth }}>{t.check === null ? <i aria-hidden={!t.mark}>{t.mark || "•"}</i> : <Tick on={t.check} label={t.text} onChange={(v) => onCheck(t.line, v)} />}<div>{w(t.text)}</div></li>)}</ul>;
        return <p key={i}>{w(b.text)}</p>;
      })}
    </div>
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
  const put = (to) => { if (!to || to === arg) return; const f = free(to); write(file(f), relink(text, arg, f)); write(file(arg), null); go("notes", f); };
  const move = (f) => { setNaming(false); put(join(f, title)); };
  const bin = () => { const undo = dropAll(onlyHere(arg, text)); write(file(arg), null); go("notes"); slip("Note deleted", () => { undo(); write(file(arg), text); go("notes", arg); }); };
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
        {naming ? <Line autoFocus clearOnSave label="New folder" placeholder="Name the folder" onSave={(t) => { const n = noteFile(t); if (n) move(n); }} />
          : <label>Folder<select value={folder} onChange={(e) => (e.target.value === "\n" ? setNaming(true) : move(e.target.value))}><option value="">None</option>{folders.map((f) => <option key={f}>{f}</option>)}<option value={"\n"}>New folder…</option></select></label>}
      </div>
      {(edit || adding) && <Add note={arg} at={at} go={go} onAdded={() => { setEdit(false); setAdding(false); }} />}
      {edit ? <div ref={area} onPaste={paste}><Writing bare label="Note" rows={14} value={text} onChange={(v) => write(file(arg), v)} placeholder="Write anything" /><Attached note={arg} text={text} /></div> : <Read text={text} name={arg} go={go} onCheck={(line, on) => write(file(arg), check(text, line, on))} />}
      <button type="button" className="text-btn" onClick={bin}><Icon name="bin" />Delete note</button>
    </>
  );
}
