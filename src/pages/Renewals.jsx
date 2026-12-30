import { useState } from "react";
import { json, setJson, setTasks, tasks } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { addDays, fmt } from "../lib/dates.mjs";
import { COMMON, LEADS, ahead, away, byEnds, first, guess, inDrive, isWhen, numberLike, offers, opens, renew, shift, show, state } from "../lib/renewals.mjs";
import { AREAS, Icon, Line, Writing, slip } from "../bits.jsx";
import { Fact, Numbers, When, useReveal } from "../facts.jsx";

export const items = () => json("renewals").items;
const edit = (id, fn) => setJson("renewals", (d) => { const r = d.items.find((x) => x.id === id); if (r) fn(r); return d; });
const put = (id, k) => (v) => edit(id, (r) => { if (v) r[k] = v; else delete r[k]; });
export function addRenewal(title, extra = {}) {
  const id = newId();
  setJson("renewals", (d) => { d.items.push({ id, title, ...guess(title), ...extra }); return d; });
  return id;
}
const long = (iso) => fmt(iso, { day: "numeric", month: "long", year: "numeric" });
const lead = (r) => LEADS.find(([n]) => n === (r.lead ?? 3))?.[1] ?? `${r.lead} months`;

function Row({ r, arg, go, today }) {
  const s = state(r, today);
  return (
    <li><button type="button" className={`runs ${r.area ?? ""} ${s}`} aria-current={r.id === arg ? "true" : undefined} onClick={() => (r.card ? go("money") : go("renewals", r.id))}>
      <span className="pen">{r.title}</span><b>{isWhen(r.ends) ? show(r.ends, true) : "Add a date"}</b>
      <small>{[r.who, r.card ? "from Money" : s === "later" && `reminder from ${fmt(opens(r), { month: "short", year: "numeric" })}`].filter(Boolean).join(", ")}</small>
      <small className={s === "past" ? "late" : ""}>{isWhen(r.ends) && away(r.ends, today)}</small>
    </button></li>
  );
}
const Group = ({ title, list, ...rest }) => (list.length ? <><h2>{title}<small>{list.length}</small></h2><ul className="run-list">{list.map((r) => <Row key={r.id} r={r} {...rest} />)}</ul></> : null);

export function RenewalsLeft({ arg, go, today }) {
  const mine = items();
  const all = [...mine, ...offers(json("money").cards, today)];
  const by = (s) => { const l = all.filter((r) => state(r, today) === s); return s === "undated" ? l : l.sort(byEnds); };
  const add = (title) => go("renewals", addRenewal(title));
  const p = { arg, go, today };
  return (
    <>
      <h1>Renewals</h1>
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New renewal" placeholder="Add something that runs out" onSave={add} /></div>
      {!mine.length && <><p className="empty">Passports, visas, insurance: add each with its date, and Today will tell you when it’s time to start.</p>
        <div className="chips">{COMMON.map((c) => <button type="button" className="chip" key={c.title} onClick={() => add(c.title)}>{c.title}</button>)}</div></>}
      <Group title="Ran out" list={by("past")} {...p} />
      <Group title="Time to start" list={by("open")} {...p} />
      <Group title="Needs a date" list={by("undated")} {...p} />
      <Group title="Later" list={by("later")} {...p} />
    </>
  );
}

function Ahead({ go, today, arg }) {
  const all = [...items(), ...offers(json("money").cards, today)];
  const { rows, beyond } = ahead(all, today);
  const [tip, setTip] = useState("");
  const say = (l) => l.map((r) => `${r.title}${r.who ? `, ${r.who}` : ""}: ${show(r.ends)}`).join("; ");
  return (
    <>
      <h2>The years ahead</h2>
      <div className="ahead" onPointerLeave={() => setTip("")}>
        <div className="ahead-row" aria-hidden="true"><span />{[..."JFMAMJJASOND"].map((m, i) => <small key={i}>{m}</small>)}</div>
        {rows.map((y) => <div className="ahead-row" key={y.year}><span>{y.year}</span>{y.months.map((m) => { const r = m.ends[0]; return r
          ? <button type="button" key={m.ym} className={`${r.area ?? ""} ${m.now ? "now" : ""}`} aria-current={m.ends.some((x) => x.id === arg) ? "true" : undefined} aria-label={say(m.ends)} onPointerEnter={() => setTip(say(m.ends))} onFocus={() => setTip(say(m.ends))} onBlur={() => setTip("")} onClick={() => (r.card ? go("money") : go("renewals", r.id))}>{m.ends.length > 1 && m.ends.length}</button>
          : <i key={m.ym} className={`${m.on ? `on ${m.on.area ?? ""}` : ""} ${m.now ? "now" : ""}`} />; })}</div>)}
      </div>
      <p className="small tip" role="status">{tip || "Solid: something runs out. Tinted: a reminder is running."}</p>
      {beyond.length > 0 && <p className="small">Further off: {say(beyond)}.</p>}
    </>
  );
}

export function RenewalsRight({ arg, go, today }) {
  const r = items().find((x) => x.id === arg);
  return <>{r && <Renewal key={r.id} r={r} go={go} today={today} />}<Ahead go={go} today={today} arg={arg} /></>;
}

function Renewal({ r, go, today }) {
  const [done, setDone] = useState(false);
  useReveal(r.id);
  const s = state(r, today);
  const set = isWhen(r.ends);
  const docs = json("documents").items;
  const doc = docs.find((d) => d.id === r.doc);
  const task = tasks().find((t) => t.renew === r.id && !t.done);
  const start = set && (opens(r) > today ? opens(r) : addDays(today, 7));
  const bin = () => { setJson("renewals", (d) => ({ ...d, items: d.items.filter((x) => x.id !== r.id) })); go("renewals"); slip("Renewal deleted", () => { setJson("renewals", (d) => { if (!d.items.some((x) => x.id === r.id)) d.items.push(r); return d; }); go("renewals", r.id); }); };
  const move = (ends) => { const was = structuredClone(r); edit(r.id, (x) => renew(x, ends, today)); setDone(false); slip(`Now runs out ${show(ends)}`, () => edit(r.id, (x) => { x.ends = was.ends; if (was.past) x.past = was.past; else delete x.past; })); };
  const plan = () => { setTasks((l) => [...l, { id: newId(), title: `Renew ${r.title}${r.who ? `, ${r.who}` : ""}`, done: false, due: start, area: r.area, renew: r.id }]); slip(`On your tasks for ${long(start)}`); };
  const pickDoc = (v) => {
    if (v !== "new") return put(r.id, "doc")(v);
    const id = newId();
    setJson("documents", (d) => { d.items.push({ id, title: r.title, kind: "id", ...(r.who && { who: r.who }) }); return d; });
    put(r.id, "doc")(id);
    go("documents", id);
  };
  return (
    <>
      <Line className="note-title" value={r.title} label="What runs out" onSave={(t) => edit(r.id, (x) => { x.title = t; })} />
      <div className="note-bar"><button type="button" className="text-btn to-list" onClick={() => go("renewals")}><Icon name="left" />All renewals</button>
        <label>Part of<select value={r.area ?? ""} onChange={(e) => put(r.id, "area")(e.target.value)}><option value="">Nothing</option>{Object.entries(AREAS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label></div>
      {set && <p className={`far ${s}`}><b>{away(r.ends, today)}</b><span>{s === "past" ? "It ran out" : "Runs out"} {show(r.ends)}. {task ? `It’s on your tasks${task.due ? ` for ${long(task.due)}` : ""}.` : s === "later" ? `Today will remind you from ${long(opens(r))}.` : s === "open" ? "Time to start." : ""}</span></p>}
      <div className="facts">
        <div><span>Runs out</span><When label="Runs out" value={r.ends} onSave={put(r.id, "ends")} /></div>
        <div><span>Remind me</span><div className="chips" role="group" aria-label="Remind me this long before">{LEADS.map(([n, t]) => <button type="button" className="chip" key={n} aria-pressed={lead(r) === t} onClick={() => edit(r.id, (x) => { x.lead = n; })}>{t}</button>)}</div></div>
        <Fact label="For" value={r.who} placeholder="Whose it is" onSave={put(r.id, "who")} />
        <label><span>Document</span><select value={doc ? doc.id : ""} onChange={(e) => pickDoc(e.target.value)}><option value="">None</option>{docs.map((d) => <option key={d.id} value={d.id}>{d.title}{d.who ? `, ${d.who}` : ""}</option>)}<option value="new">Add a document…</option></select></label>
      </div>
      {doc && <p className="small doc-line">{doc.link && <a href={doc.link} target="_blank" rel="noreferrer">{inDrive(doc.link) ? "Open in Google Drive" : "Open the link"}</a>}<button type="button" className="link" onClick={() => go("documents", doc.id)}>{doc.link ? "Document details" : "Add its link"}</button></p>}
      <Writing label="What you’ll need" rows={2} value={r.note ?? ""} onChange={put(r.id, "note")} placeholder="Photos, forms, cost, who to call" />
      <Numbers on={numberLike(`${r.title} ${r.who ?? ""}`) || numberLike(r.note)} />
      {set && <div className="btns">
        {task ? <button type="button" className="btn" onClick={() => go("tasks")}>See the task</button> : <button type="button" className={`btn ${s === "later" ? "" : "main"}`} onClick={plan}>Put it on my tasks</button>}
        <button type="button" className="btn" aria-expanded={done} onClick={() => setDone(!done)}>It’s renewed</button></div>}
      {done && <Renewed r={r} today={today} onSave={move} />}
      {r.past?.length > 0 && <p className="small">Before this: {r.past.map((p) => `${show(p.id)}, renewed ${fmt(p.on, { month: "short", year: "numeric" })}`).join("; ")}.</p>}
      <button type="button" className="text-btn" onClick={bin}><Icon name="bin" />Delete renewal</button>
    </>
  );
}

function Renewed({ r, onSave }) {
  const [to, setTo] = useState("");
  return (
    <div className="renewed">
      <p>When does the new one run out?</p>
      <div className="chips">{[1, 5, 10].map((n) => { const d = shift(r.ends, n * 12); return <button type="button" className="chip" key={n} aria-pressed={to === d} onClick={() => setTo(d)}>{n === 1 ? "A year on" : `${n} years on`}</button>; })}</div>
      <When label="New date" value={to} onSave={setTo} />
      <button type="button" className="btn main" disabled={!to || first(to) <= first(r.ends)} onClick={() => onSave(to)}>Save the new date</button>
    </div>
  );
}
