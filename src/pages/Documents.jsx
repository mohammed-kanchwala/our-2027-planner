import { useState } from "react";
import { json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { KINDS, inDrive, isWhen, link, numberLike, show } from "../lib/renewals.mjs";
import { bare, fileLink, find, folderLink, kindOf, leaf, open } from "../lib/files.mjs";
import { fmt } from "../lib/dates.mjs";
import { Icon, Line, Writing, slip } from "../bits.jsx";
import { Fact, Numbers, useReveal } from "../facts.jsx";
import { addRenewal, items as renewals } from "./Renewals.jsx";

const items = () => json("documents").items;
const edit = (id, fn) => setJson("documents", (d) => { const x = d.items.find((y) => y.id === id); if (x) fn(x); return d; });
const put = (id, k) => (v) => edit(id, (x) => { if (v) x[k] = v; else delete x[k]; });
const ends = (id) => renewals().filter((r) => r.doc === id);

const drive = () => json("files");
const IN = "in:"; // a folder in Drive, in the address, as in:02 Areas/Family
const STEP = 30;

/** One file: its name opens it in Drive, and under it is where it's kept. */
function File({ f, go }) {
  const url = fileLink(f.id);
  return (
    <li>
      {url ? <a href={url} target="_blank" rel="noreferrer">{bare(f.name)}</a> : <span>{bare(f.name)}</span>}
      <small>{kindOf(f.name)}{go && <>, in <button type="button" className="link" onClick={() => go("documents", IN + f.path)}>{f.path || "My Drive"}</button></>}{!url && ", open its folder to find it"}</small>
    </li>
  );
}

function Found({ q, go }) {
  const [most, setMost] = useState(STEP);
  const hit = find(drive(), q);
  return (
    <section>
      <h2>In Google Drive<small>{hit.length}</small></h2>
      {hit.length ? <ul className="files">{hit.slice(0, most).map((f, i) => <File key={i} f={f} go={go} />)}</ul> : <p className="empty">No file has all of those words in its name or folder. Try fewer words.</p>}
      {hit.length > most && <button type="button" className="text-btn" onClick={() => setMost(most + STEP)}>Show more</button>}
    </section>
  );
}

const Folders = ({ list, now, go }) => <ul className="index">{list.map((f) => <li key={f.path}><button type="button" aria-current={f.path === now ? "true" : undefined} onClick={() => go("documents", IN + f.path)}><span className="pen">{leaf(f.path)}</span><small>{f.count} {f.count === 1 ? "file" : "files"}</small></button></li>)}</ul>;

function Folder({ path, go }) {
  useReveal(path);
  const d = open(drive(), path);
  if (!d) return <p className="empty">That folder isn’t in the list any more. It may have been moved or renamed.</p>;
  const up = path.split("/").slice(0, -1);
  const url = folderLink(d.id);
  return (
    <>
      <h1>{leaf(path) || "My Drive"}</h1>
      <button type="button" className="text-btn to-list" onClick={() => { go("documents"); scrollTo(0, 0); }}><Icon name="left" />Back to search</button>
      <p className="crumbs">{["", ...up.map((_, i) => up.slice(0, i + 1).join("/"))].filter((p) => p !== path).map((p) => <span key={p}><button type="button" className="link" onClick={() => go("documents", IN + p)}>{leaf(p) || "My Drive"}</button> / </span>)}{leaf(path)}</p>
      {d.about && <p>{d.about}</p>}
      {url && <div className="btns in-drive"><a className="btn main" href={url} target="_blank" rel="noreferrer">Open this folder in Google Drive</a></div>}
      {d.hidden > 0 && <p>{d.hidden === 1 ? "1 file is" : `${d.hidden} files are`} kept here. Their names aren’t copied into the planner, so open the folder to see them.</p>}
      {d.folders.length > 0 && <section><h2>Folders<small>{d.folders.length}</small></h2><Folders list={d.folders} go={go} /></section>}
      {d.files.length > 0 && <section><h2>Files<small>{d.files.length}</small></h2><ul className="files">{d.files.map((f, i) => <File key={i} f={f} />)}</ul></section>}
    </>
  );
}

export function DocumentsLeft({ arg, go }) {
  const [q, setQ] = useState("");
  const all = [...items()].sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  const word = q.trim().toLowerCase();
  const hit = all.filter((d) => [d.title, d.who, d.kept, d.note, KINDS[d.kind]].join(" ").toLowerCase().includes(word));
  const add = (t) => { const id = newId(); const l = link(t); setJson("documents", (d) => { d.items.push({ id, title: l ? "New document" : t, ...(l && { link: l }) }); return d; }); go("documents", id); };
  const row = (d) => { const r = ends(d.id).find((x) => isWhen(x.ends)); return <li key={d.id}><button type="button" aria-current={d.id === arg ? "true" : undefined} onClick={() => go("documents", d.id)}><span className="pen">{d.title}</span><small>{[d.who, r ? `runs out ${show(r.ends, true)}` : !d.link && "no link yet"].filter(Boolean).join(", ")}</small></button></li>; };
  const every = drive();
  const root = every.files.length ? open(every, "") : null;
  const groups = [...Object.entries(KINDS), [undefined, "Not sorted yet"]].map(([k, n]) => [n, hit.filter((d) => (KINDS[d.kind] ? d.kind : undefined) === k)]).filter(([, l]) => l.length);
  return (
    <>
      <h1>Documents</h1>
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New document" placeholder="Name one, or paste its link" onSave={add} /></div>
      {(root || all.length > 5) && <input className="search" type="search" placeholder={root ? `Search ${every.files.length.toLocaleString("en-GB")} files in Drive` : "Search documents"} aria-label="Search documents" value={q} onChange={(e) => setQ(e.target.value)} />}
      {groups.map(([n, l]) => <section key={n}><h2>{n}<small>{l.length}</small></h2><ul className="index">{l.map(row)}</ul></section>)}
      {!all.length && !word ? <p className="empty">The files stay in Google Drive. List the ones you reach for most, each with its link, and they’re one tap away.</p> : !hit.length && !root && <p className="empty">No documents match.</p>}
      {root && (word ? <Found key={word} q={word} go={go} /> : <section>
        <h2>Everything in Google Drive<small>{(root.files.length + root.folders.reduce((n, f) => n + f.count, 0)).toLocaleString("en-GB")}</small></h2>
        <Folders list={root.folders} now={arg.startsWith(IN) ? arg.slice(IN.length).split("/")[0] : undefined} go={go} />
        <p className="small">List last changed on {fmt(every.made, { day: "numeric", month: "long", year: "numeric" })}.{root.files.length > 0 && <> <button type="button" className="link small" onClick={() => go("documents", IN)}>{root.files.length} more files aren’t in a folder</button></>}</p>
      </section>)}
    </>
  );
}

export function DocumentsRight({ arg, go }) {
  if (arg.startsWith(IN)) return <Folder key={arg} path={arg.slice(IN.length)} go={go} />;
  const d = items().find((x) => x.id === arg);
  if (!d && drive().files.length) return <p className="empty">Search for a file by any words in its name or folder, or open a folder to look through it. Tapping a file opens it in Google Drive.</p>;
  if (!d) return <p className="empty">{items().length ? "Choose a document to open it or change its details." : "Your document’s details open on this page."}</p>;
  return <Document key={d.id} d={d} go={go} />;
}

function Document({ d, go }) {
  const [bad, setBad] = useState(false);
  useReveal(d.id);
  const mine = ends(d.id);
  const url = link(d.link ?? "");
  const setLink = (t) => { const l = link(t); setBad(!!t && !l); if (!t || l) put(d.id, "link")(l); };
  const bin = () => { setJson("documents", (x) => ({ ...x, items: x.items.filter((y) => y.id !== d.id) })); go("documents"); slip("Removed from this list. The file is still in Google Drive", () => { setJson("documents", (x) => { if (!x.items.some((y) => y.id === d.id)) x.items.push(d); return x; }); go("documents", d.id); }); };
  return (
    <>
      <Line className="note-title" value={d.title} label="Document name" onSave={(t) => edit(d.id, (x) => { x.title = t; })} />
      <div className="note-bar"><button type="button" className="text-btn to-list" onClick={() => go("documents")}><Icon name="left" />All documents</button></div>
      {url && <div className="btns in-drive"><a className="btn main" href={url} target="_blank" rel="noreferrer">{inDrive(url) ? "Open in Google Drive" : "Open the link"}</a></div>}
      <div className="facts">
        <Fact label="Link" type="url" value={d.link} placeholder="Paste its Google Drive link" autoCapitalize="off" spellCheck="false" onSave={setLink} />
        <Fact label="For" value={d.who} placeholder="Whose it is" onSave={put(d.id, "who")} />
        <label><span>Kind</span><select value={KINDS[d.kind] ? d.kind : ""} onChange={(e) => put(d.id, "kind")(e.target.value)}><option value="">Not sorted yet</option>{Object.entries(KINDS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <Fact label="Original" value={d.kept} placeholder="Where the paper copy is" onSave={put(d.id, "kept")} />
        <div><span>Runs out</span><div>{mine.map((r) => <button type="button" className="link" key={r.id} onClick={() => go("renewals", r.id)}>{isWhen(r.ends) ? show(r.ends) : "Add the date"}</button>)}
          {!mine.length && <button type="button" className="link" onClick={() => go("renewals", addRenewal(d.title, { doc: d.id, ...(d.who && { who: d.who }) }))}>Track when it runs out</button>}</div></div>
      </div>
      {bad && <p className="error" role="alert">That isn’t a link. In Google Drive, choose Share, then Copy link.</p>}
      <Writing label="Notes" rows={2} value={d.note ?? ""} onChange={put(d.id, "note")} placeholder="Anything worth remembering about it" />
      <Numbers on={numberLike(`${d.title} ${d.who ?? ""}`) || numberLike(d.note) || numberLike(d.kept)} />
      <button type="button" className="text-btn" onClick={bin}><Icon name="bin" />Remove from this list</button>
    </>
  );
}
