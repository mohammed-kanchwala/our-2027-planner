import { useState } from "react";
import { json, setJson, setTasks, tasks } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { isoDay, quarterOf } from "../lib/dates.mjs";
import { AREAS, Area, Icon, Line, Ring, Tick, Writing, slip } from "../bits.jsx";
import { add, open } from "../tasklist.jsx";

const edit = (id, fn) => setJson("goals", (d) => { const g = d.goals.find((x) => x.id === id); if (g) { fn(g); delete g.eg; } return d; });
const MONTHS = ["", "January to March", "April to June", "July to September", "October to December"];
export const progress = (g) => (g.steps.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0);
const Bar = ({ g }) => <span className={`bar ${g.area}`} role="img" aria-label={`${g.steps.filter((s) => s.done).length} of ${g.steps.length} steps done`}><i style={{ width: `${progress(g) * 100}%` }} /></span>;

export function clearExamples() {
  const before = [json("goals"), json("habits"), tasks()];
  setJson("goals", (d) => ({ ...d, goals: d.goals.filter((g) => !g.eg), life: (d.life ?? []).filter((l) => !l.eg) }));
  setJson("habits", (d) => ({ ...d, habits: d.habits.filter((h) => !h.eg) }));
  setTasks((l) => l.filter((t) => !t.eg));
  slip("Examples cleared", () => { setJson("goals", () => before[0]); setJson("habits", () => before[1]); setTasks(() => before[2]); });
}

export function GoalsLeft({ arg, go, today }) {
  const { goals, life = [] } = json("goals");
  const has = goals.some((g) => g.eg) || life.some((l) => l.eg) || json("habits").habits.some((h) => h.eg);
  const create = (area) => { const id = newId(); setJson("goals", (d) => { d.goals.push({ id, area, title: "New goal", why: "", steps: [] }); return d; }); go("goals", id); };
  return (
    <>
      <h1>Goals for 2027</h1>
      {has && <p className="note-strip">Some of these are examples. Edit one to make it yours, or <button type="button" className="link" onClick={clearExamples}>clear the examples</button>.</p>}
      <h2>Life goals</h2>
      <ul className="goal-list life-list">{life.map((l) => <li key={l.id}><button type="button" aria-current={arg === LIFE ? "true" : undefined} onClick={() => go("goals", LIFE)}><span className="pen">{l.title}</span></button></li>)}</ul>
      <button type="button" className="text-btn" onClick={() => go("goals", LIFE)}><Icon name={life.length ? "goals" : "plus"} />{life.length ? "Open life goals" : "Add a life goal"}</button>
      {Object.entries(AREAS).map(([area, name]) => (
        <div key={area}>
          <h2>{name}</h2>
          <ul className="goal-list">
            {goals.filter((g) => g.area === area).map((g) => (
              <li key={g.id}><button type="button" aria-current={arg === g.id ? "true" : undefined} onClick={() => go("goals", arg === g.id ? "" : g.id)}>
                <span className="pen">{g.title}</span><Bar g={g} /></button></li>))}
          </ul>
          <button type="button" className="text-btn" onClick={() => create(area)}><Icon name="plus" />Add a goal</button>
        </div>
      ))}
      {arg && <button type="button" className="text-btn" onClick={() => go("goals")}>See quarter {today.startsWith("2027") ? quarterOf(today) : 1}</button>}
    </>
  );
}

function Step({ g, s, showGoal }) {
  const linked = open(tasks()).some((t) => t.goal === g.id && t.step === s.id);
  return (
    <li className={`task ${s.done ? "done" : ""}`}>
      <Tick on={!!s.done} label={s.text} onChange={(v) => {
        edit(g.id, (x) => { x.steps.find((y) => y.id === s.id).done = v ? isoDay() : null; });
        setTasks((l) => l.map((t) => { if (t.goal !== g.id || t.step !== s.id || t.done === v) return t; const n = { ...t, done: v, on: isoDay() }; if (!v) delete n.on; return n; }));
      }} />
      <div className="body">
        <div className="struck"><Line wrap value={s.text} label="Step" onSave={(text) => edit(g.id, (x) => { x.steps.find((y) => y.id === s.id).text = text; })} /></div>
        <div className="detail-row">
          {showGoal && <span className="small">{g.title}</span>}
          {!s.done && (linked ? <span className="small">On your task list</span> : <button type="button" className="link small" onClick={() => { add(s.text, { area: g.area, goal: g.id, step: s.id }); slip("Added to tasks"); }}>Add to tasks</button>)}
          {!showGoal && <button type="button" className="icon-btn" aria-label={`Delete ${s.text}`} onClick={() => { const i = g.steps.indexOf(s); edit(g.id, (x) => { x.steps = x.steps.filter((y) => y.id !== s.id); }); slip("Step deleted", () => edit(g.id, (x) => x.steps.splice(i, 0, s))); }}><Icon name="x" /></button>}
        </div>
      </div>
    </li>
  );
}

/** The goals that outlast the year. Each one shows which of this year's goals is working towards it. */
const LIFE = "life";
const editLife = (id, fn) => setJson("goals", (d) => { const l = d.life?.find((x) => x.id === id); if (l) { fn(l); delete l.eg; } return d; });
function Life({ go }) {
  const { goals, life = [] } = json("goals");
  return (
    <>
      <h1>Life goals</h1>
      <p>What this year is for. Open a 2027 goal to choose which of these it works towards.</p>
      <ul className="life">{life.map((l) => { const part = goals.filter((g) => g.life === l.id); return (
        <li key={l.id}>
          <div className="life-head">
            <Tick on={!!l.done} label={`Done: ${l.title}`} onChange={(v) => editLife(l.id, (x) => { x.done = v ? isoDay() : null; })} />
            <div className="goal-title"><Line wrap value={l.title} label="Life goal" onSave={(title) => editLife(l.id, (x) => { x.title = title; })} /><Ring on={!!l.done} /></div>
          </div>
          <label className="by"><span className="small">By when</span><Line value={l.by ?? ""} label={`By when, ${l.title}`} placeholder="A year, or a moment in your life" onSave={(by) => editLife(l.id, (x) => { x.by = by; })} /></label>
          {part.length ? <><p className="small">Working towards it in 2027</p><ul className="goal-list">{part.map((g) => <li key={g.id}><button type="button" onClick={() => go("goals", g.id)}><span className="pen">{g.title}</span><Bar g={g} /></button></li>)}</ul></>
            : <p className="small">No 2027 goal works towards this yet.</p>}
          <button type="button" className="text-btn" aria-label={`Delete ${l.title}`} onClick={() => { const i = life.indexOf(l); setJson("goals", (d) => ({ ...d, life: d.life.filter((x) => x.id !== l.id) })); slip("Life goal deleted", () => setJson("goals", (d) => { (d.life ??= []).splice(i, 0, l); return d; })); }}><Icon name="bin" />Delete life goal</button>
        </li>); })}</ul>
      <div className="new-task"><Icon name="plus" /><Line clearOnSave label="New life goal" placeholder="Add a life goal" onSave={(title) => setJson("goals", (d) => { (d.life ??= []).push({ id: newId(), title, by: "", done: null }); return d; })} /></div>
    </>
  );
}

function Goal({ g, go }) {
  const { life = [] } = json("goals");
  const all = g.steps.length > 0 && progress(g) === 1;
  return (
    <>
      <div className="goal-title"><Line wrap value={g.title} label="Goal" onSave={(title) => edit(g.id, (x) => { x.title = title; })} /><Ring on={all} /></div>
      <div className="chips">{Object.entries(AREAS).map(([id, n]) => <button type="button" key={id} className={`chip ${id}`} aria-pressed={g.area === id} onClick={() => edit(g.id, (x) => { x.area = id; })}>{n}</button>)}</div>
      {life.length > 0 && <><p className="small">Works towards</p><div className="chips" role="group" aria-label="Life goal">{life.map((l) => <button type="button" key={l.id} className="chip" aria-pressed={g.life === l.id} onClick={() => edit(g.id, (x) => { if (x.life === l.id) delete x.life; else x.life = l.id; })}>{l.title}</button>)}</div></>}
      <Writing label="Why it matters" rows={1} value={g.why ?? ""} onChange={(v) => edit(g.id, (x) => { x.why = v; })} placeholder="The reason you’ll still care in October" />
      {[1, 2, 3, 4].map((q) => (
        <div key={q}><h2>{MONTHS[q]}</h2>
          <ul className="list">{g.steps.filter((s) => s.q === q).map((s) => <Step key={s.id} g={g} s={s} />)}</ul>
          <div className="new-task"><Icon name="plus" /><Line clearOnSave label={`New step, ${MONTHS[q]}`} placeholder="Add a step" onSave={(text) => edit(g.id, (x) => x.steps.push({ id: newId(), q, text, done: null }))} /></div>
        </div>
      ))}
      <button type="button" className="text-btn" onClick={() => { go("goals"); setJson("goals", (d) => ({ ...d, goals: d.goals.filter((x) => x.id !== g.id) })); slip("Goal deleted", () => setJson("goals", (d) => { d.goals.push(g); return d; })); }}><Icon name="bin" />Delete goal</button>
    </>
  );
}

export function GoalsRight({ arg, go, today }) {
  const { goals } = json("goals");
  const [q, setQ] = useState(today.startsWith("2027") ? quarterOf(today) : 1);
  const g = goals.find((x) => x.id === arg);
  if (arg === LIFE) return <Life go={go} />;
  if (g) return <Goal key={g.id} g={g} go={go} />;
  const here = goals.filter((x) => x.steps.some((s) => s.q === q));
  const steps = here.flatMap((x) => x.steps.filter((s) => s.q === q));
  return (
    <>
      <div className="quarters" role="group" aria-label="Quarter">{[1, 2, 3, 4].map((n) => <button type="button" key={n} aria-pressed={q === n} onClick={() => setQ(n)}>Q{n}</button>)}</div>
      <h2>{MONTHS[q]}{steps.length > 0 && <small>{steps.filter((s) => s.done).length} of {steps.length} done</small>}</h2>
      {here.length ? here.map((x) => <div key={x.id}><Area id={x.area} /><ul className="list">{x.steps.filter((s) => s.q === q).map((s) => <Step key={s.id} g={x} s={s} showGoal />)}</ul></div>)
        : <p className="empty">Nothing planned for this quarter. Open a goal and add a step.</p>}
    </>
  );
}
