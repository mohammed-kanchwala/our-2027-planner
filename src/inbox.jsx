import { useState } from "react";
import { getSettings, json, setJson } from "./store.js";
import { newId } from "./lib/markdown.mjs";
import { isoDay } from "./lib/dates.mjs";
import { Icon, Writing, slip } from "./bits.jsx";

const edit = (fn) => setJson("inbox", (d) => ({ ...d, items: fn(d.items) }));
const drop = (id) => edit((l) => l.filter((x) => x.id !== id));

/** Quick notes that wait in the private repository until Claude reads and clears them. Each has its own id,
 *  so clearing one never takes away another that was written meanwhile. */
export function Inbox() {
  const [v, setV] = useState("");
  const { items } = json("inbox");
  if (!getSettings().repo) return null; // without a repository, nobody would ever read them
  const add = () => { const text = v.trim(); if (text) { edit((l) => [...l, { id: newId(), on: isoDay(), text }]); setV(""); } };
  const bin = (n) => { const at = items.indexOf(n); drop(n.id); slip("Note deleted", () => edit((l) => (l.some((x) => x.id === n.id) ? l : l.toSpliced(at, 0, n)))); };
  return (
    <section className="inbox">
      <h2>Notes for Claude{items.length > 0 && <small>{items.length} waiting</small>}</h2>
      {/* Leaving the box saves it too, so nothing is lost when the phone is put away. */}
      <div onBlur={add}><Writing bare rows={1} label="New note for Claude" placeholder="Done, not done, or something new" value={v} onChange={setV} /></div>
      {v.trim() && <button type="button" className="text-btn" onClick={add}><Icon name="plus" />Add note</button>}
      {items.length > 0 && <ul>{items.map((n) => (
        <li key={n.id}>
          <div onBlur={() => !n.text.trim() && drop(n.id)}><Writing bare rows={1} label="Waiting note" value={n.text} onChange={(text) => edit((l) => l.map((x) => (x.id === n.id ? { ...x, text } : x)))} /></div>
          <button type="button" className="icon-btn" aria-label={`Delete note: ${n.text.slice(0, 40)}`} onClick={() => bin(n)}><Icon name="x" /></button>
        </li>))}</ul>}
      <p className="small">{items.length ? "Claude reads these the next time you message, then clears them." : "Jot it down here. Claude sorts it the next time you message."}</p>
    </section>
  );
}
