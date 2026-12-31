import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getSettings, json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { addDays, fmt, isIso, monday } from "../lib/dates.mjs";
import { BACK, EXERCISES, FRONT, MUSCLES } from "../lib/exercises.mjs";
import * as G from "../lib/gym.mjs";
import { Icon, Line, buzz, reduced, slip } from "../bits.jsx";
import { look } from "../looks/index.js";
import { Weight } from "../weight.jsx";

const gym = () => json("gym");
const change = (fn) => setJson("gym", (g) => fn(g) ?? g);
const link = (iso, today) => (iso === today ? "" : iso);
const OPEN = "gym-open";

/** Change a day, and keep the gym habit in step: the first entry stamps it, and clearing the day takes that stamp back. */
function log(iso, fn) {
  const was = G.trained(gym(), iso);
  change((g) => { fn(g); });
  const now = G.trained(gym(), iso);
  const h = G.gymHabit(json("habits").habits);
  if (was === now || !h || (now && json("habits").log[iso]?.[h.id])) return false;
  setJson("habits", (d) => {
    const day = (d.log[iso] ??= {});
    if (now) day[h.id] = 1; else delete day[h.id];
    if (!Object.keys(day).length) delete d.log[iso];
    return d;
  });
  return now ? h.name : false;
}
/** Take something out of a day, with Undo. */
function remove(iso, text, fn) {
  const was = structuredClone(gym().days[iso]);
  log(iso, fn);
  slip(text, () => log(iso, (g) => { g.days[iso] = was; }));
}

const strokes = (d) => d.split("M").filter(Boolean).map((x) => `M${x}`);
const Move = ({ a, from, to }) => <animate attributeName={a} dur="2.6s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .2 1;.4 0 .2 1" values={`${from};${to};${from}`} />;
/** The exercise as a stick figure. It moves only when asked to, and never with reduced motion. */
function Figure({ id, moving }) {
  const x = G.known(id);
  if (!x) return <svg className="figure" viewBox="0 0 100 100" aria-hidden="true"><path className="kit" d="M24 50H76M24 34V66M76 34V66M14 40V60M86 40V60" /></svg>;
  const [h, b, e] = x.a;
  const to = moving && x.b && !reduced() ? x.b : null;
  const next = to && strokes(to[1]);
  return (
    <svg className="figure" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx={h[0]} cy={h[1]} r="7">{to && <><Move a="cx" from={h[0]} to={to[0][0]} /><Move a="cy" from={h[1]} to={to[0][1]} /></>}</circle>
      <path className="kit" d={e}>{to && <Move a="d" from={e} to={to[2]} />}</path>
      {strokes(b).map((d, i) => <path key={i} className={x.arms.includes(i) ? "arm" : ""} d={d}>{to && <Move a="d" from={d} to={next[i]} />}</path>)}
    </svg>
  );
}

function About({ id }) {
  const x = G.known(id);
  if (!x) return null;
  const names = (l) => l.map((m) => MUSCLES[m][0].replace(/ \(.*/, "").toLowerCase()).join(", ");
  return (
    <div className="about">
      <Figure id={id} moving />
      <div>
        <ol>{x.how.map((t) => <li key={t}>{t}</li>)}</ol>
        <p><b>Works</b> {names(x.main)}{x.also.length > 0 && `, with help from ${names(x.also)}`}.</p>
        <p><b>Avoid</b></p>
        <ul>{x.avoid.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
    </div>
  );
}

function Stepper({ label, value, set, step, min = 0 }) {
  const id = useId();
  const by = (n) => { buzz(4); set(String(Math.max(min, Math.round(((G.number(value) ?? 0) + n) * 100) / 100))); };
  return (
    <div className="stepper">
      <label htmlFor={id}>{label}</label>
      <button type="button" aria-label={`${label}, down ${step}`} onClick={() => by(-step)}>−</button>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" value={value} placeholder="0" onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.value)} />
      <button type="button" aria-label={`${label}, up ${step}`} onClick={() => by(step)}>+</button>
    </div>
  );
}

// The rest timer outlives the page, so you can look something up between sets.
let restEnds = 0;
let audio = null;
const REST = 90;
const startRest = (s) => {
  restEnds = Date.now() + s * 1000;
  try { if (getSettings().sound) { audio ??= new AudioContext(); audio.resume(); } } catch { /* no sound here */ }
  dispatchEvent(new Event("gym-rest"));
};
function beep() {
  buzz([200, 80, 200]);
  if (!audio || !getSettings().sound) return;
  for (const [i, f] of [660, 880].entries()) {
    const [o, v] = [audio.createOscillator(), audio.createGain()];
    const t = audio.currentTime + i * 0.18;
    o.frequency.value = f;
    v.gain.setValueAtTime(0.12, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(v).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.17);
  }
}
function Rest() {
  const [, redraw] = useState(0);
  const left = Math.ceil((restEnds - Date.now()) / 1000);
  const on = restEnds > 0;
  useEffect(() => { const f = () => redraw((n) => n + 1); addEventListener("gym-rest", f); return () => removeEventListener("gym-rest", f); }, []);
  useEffect(() => {
    if (!on) return;
    let rung = restEnds <= Date.now();
    const t = setInterval(() => {
      const l = restEnds - Date.now();
      if (l > 0) rung = false;
      else if (!rung) { rung = true; beep(); }
      if (l < -5000) restEnds = 0;
      redraw((n) => n + 1);
    }, 250);
    return () => clearInterval(t);
  }, [on]);
  if (!on) return null;
  // Outside the page, because a page that turns or tilts would carry a fixed box along with it.
  return createPortal(
    <div className="rest-timer" role="timer" aria-label="Rest timer">
      <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, left / REST))})` }} />
      <span>{left > 0 ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Next set"}</span>
      <button type="button" onClick={() => startRest(Math.max(0, left) + 30)}>30 s more</button>
      <button type="button" onClick={() => { restEnds = 0; redraw((n) => n + 1); }}>Skip</button>
    </div>, document.body);
}

function Lift({ e, iso, session, open, toggle }) {
  const g = gym();
  const { timed } = G.known(e.id) ?? {};
  const sets = G.dayOf(g, iso).ex.find((x) => x.id === e.id)?.sets ?? [];
  const last = G.lastTime(g, e.id, iso);
  const hint = G.suggest(g, e.id, iso);
  const [w, setW] = useState(hint ? String(hint.w || "") : "");
  const [r, setR] = useState(hint ? String(hint.r) : "");
  const [how, setHow] = useState(false);
  const [error, setError] = useState("");
  const add = (ev) => {
    ev.preventDefault();
    const [kg, reps] = [timed ? 0 : G.number(w) ?? 0, Math.round(G.number(r) ?? 0)];
    if (reps < 1 || reps > 9999 || kg < 0 || kg > 999) { setError(timed ? "Enter the seconds you held it." : "Enter your reps, and a weight up to 999 kg."); return; }
    setError("");
    const top = G.best(g, e.id, iso);
    const record = kg > top && top > 0 && !sets.some((s) => s.w >= kg);
    buzz([12, 30, 6]);
    look().cheer?.(record ? "stamp" : "tick", ev.currentTarget.querySelector(".btn"), { area: "health", mark: "run", id: e.id, name: e.name });
    const ticked = log(iso, (d) => { G.addSet(d, iso, { name: e.name, w: kg, r: reps, session }, newId()); });
    startRest(REST);
    if (record) slip(`New best on ${e.name}: ${G.showSet(e.id, { w: kg, r: reps })}`);
    else if (ticked) slip(`“${ticked}” is stamped for ${fmt(iso)}`);
  };
  return (
    <li className={`lift ${open ? "open" : ""}`} data-lift={e.id}>
      <button type="button" className="lift-head" aria-expanded={open} onClick={toggle}>
        <Figure id={e.id} />
        <span><b>{e.name}</b><small>{[e.target, last && `last time ${G.showSets(e.id, last.sets)}`].filter(Boolean).join(". ").replace(/\. l/, ". L") || "First time"}</small></span>
        {sets.length > 0 && <em key={sets.length}>{sets.length}<span className="sr"> sets done</span></em>}
      </button>
      {open && (
        <div className="lift-body">
          {sets.length > 0 && <ol className="sets">{sets.map((s, i) => (
            <li key={s.id}><span>Set {i + 1}</span><b>{G.showSet(e.id, s)}</b>
              <button type="button" className="icon-btn" aria-label={`Remove set ${i + 1}`} onClick={() => remove(iso, "Set removed", (d) => { G.editDay(d, iso, (x) => { const l = x.ex.find((y) => y.id === e.id); l.sets = l.sets.filter((y) => y.id !== s.id); }); })}><Icon name="x" /></button></li>))}</ol>}
          <form onSubmit={add}>
            {!timed && <Stepper label="Weight, kg" value={w} set={setW} step={2.5} />}
            <Stepper label={timed ? "Seconds" : "Reps"} value={r} set={setR} step={timed ? 5 : 1} />
            <button className="btn main">Add set {sets.length + 1}</button>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
          {G.known(e.id) && <button type="button" className="link small" aria-expanded={how} onClick={() => setHow(!how)}>{how ? "Hide form notes" : "How to do it"}</button>}
          {how && <About id={e.id} />}
        </div>
      )}
    </li>
  );
}

function Cardio({ iso, tip }) {
  const l = G.dayOf(gym(), iso).cardio;
  const [type, setType] = useState("Run");
  const [min, setMin] = useState("20");
  const [km, setKm] = useState("");
  const [error, setError] = useState("");
  const add = (ev) => {
    ev.preventDefault();
    const [m, k] = [Math.round(G.number(min) ?? 0), G.number(km) ?? 0];
    if (m < 1 || m > 999 || k < 0 || k > 999) { setError("Enter the minutes."); return; }
    setError("");
    buzz(10);
    look().cheer?.("tick", ev.currentTarget.querySelector(".btn"));
    const ticked = log(iso, (g) => { G.editDay(g, iso, (d) => d.cardio.push({ id: newId(), type, min: m, km: k })); });
    setKm("");
    if (ticked) slip(`“${ticked}” is stamped for ${fmt(iso)}`);
  };
  return (
    <>
      <h2>Cardio{l.length > 0 && <small>{G.minutes({ cardio: l })} min</small>}</h2>
      {tip && <p className="small">{tip}</p>}
      {l.length > 0 && <ol className="sets">{l.map((c) => (
        <li key={c.id}><b>{G.showCardio(c)}</b>
          <button type="button" className="icon-btn" aria-label={`Remove ${c.type}`} onClick={() => remove(iso, "Cardio removed", (g) => { G.editDay(g, iso, (d) => { d.cardio = d.cardio.filter((x) => x.id !== c.id); }); })}><Icon name="x" /></button></li>))}</ol>}
      <form className="cardio" onSubmit={add}>
        <div className="chips" role="group" aria-label="Type of cardio">{G.CARDIO.map((n) => <button type="button" className="chip health" key={n} aria-pressed={type === n} onClick={() => setType(n)}>{n}</button>)}</div>
        <Stepper label="Minutes" value={min} set={setMin} step={5} />
        <Stepper label="Distance, km" value={km} set={setKm} step={0.25} />
        <button className="btn">Add {type.toLowerCase()}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

function PlanEditor({ place, id, done }) {
  const s = G.planFor(gym(), place).find((x) => x.id === id);
  const edit = (fn) => change((g) => { const all = structuredClone(G.planFor(g, place)); fn(all.find((x) => x.id === id)); (g.plans ??= {})[place] = all; });
  return (
    <div className="plan-edit">
      <Line value={s.name} label="Session name" onSave={(v) => edit((x) => { x.name = v; })} />
      <ul>{s.ex.map((e) => (
        <li key={e.id}><span>{e.name}</span><Line value={e.target} label={`Target for ${e.name}`} placeholder="3 × 10" onSave={(v) => edit((x) => { x.ex.find((y) => y.id === e.id).target = v; })} />
          <button type="button" className="icon-btn" aria-label={`Take out ${e.name}`} onClick={() => { const was = structuredClone(s.ex); edit((x) => { x.ex = x.ex.filter((y) => y.id !== e.id); }); slip(`${e.name} taken out`, () => edit((x) => { x.ex = was; })); }}><Icon name="x" /></button></li>))}</ul>
      <NewExercise placeholder="Add an exercise to this session" onAdd={(name) => edit((x) => { if (!x.ex.some((y) => y.id === G.slug(name))) x.ex.push({ id: G.slug(name), name, target: "3 × 10" }); })} />
      <button type="button" className="btn" onClick={done}>Done</button>
    </div>
  );
}

function NewExercise({ onAdd, placeholder }) {
  const id = useId();
  const mine = G.lifts(gym()).filter((l) => !G.known(l.id));
  return (
    <div className="new-task"><Icon name="plus" />
      <Line clearOnSave label={placeholder} placeholder={placeholder} list={id} onSave={(v) => { const k = G.slug(v); if (k) onAdd(G.known(k)?.name ?? v); }} />
      <datalist id={id}>{[...EXERCISES, ...mine].map((e) => <option key={e.id} value={e.name} />)}</datalist>
    </div>
  );
}

export function GymLeft({ arg, go, today }) {
  const g = gym();
  const iso = isIso(arg) && arg <= today ? arg : today;
  const place = g.place ?? "gym";
  const plan = G.planFor(g);
  const s = G.sessionFor(g, iso);
  const [pick, setPick] = useState(null); // a session chosen before its first set is logged
  const [extra, setExtra] = useState([]);
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(false);
  const [seen, setSeen] = useState(iso);
  if (seen !== iso) { setSeen(iso); setPick(null); setExtra([]); setOpen(null); setEditing(false); }
  const shown = plan.find((x) => x.id === pick) ?? s;
  const day = G.dayOf(g, iso);
  const list = [...shown.ex];
  for (const e of [...day.ex, ...extra]) if (!list.some((x) => x.id === e.id)) list.push({ id: e.id, name: e.name, target: "" });
  const show = (id) => { setOpen(id); requestAnimationFrame(() => document.querySelector(`[data-lift="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" })); };
  const add = (name) => { const id = G.slug(name); setExtra((l) => [...l, { id, name }]); show(id); };
  useEffect(() => { const f = (e) => add(e.detail); addEventListener(OPEN, f); return () => removeEventListener(OPEN, f); }, []);
  // Days are picked from the second page, which on a phone is further down, so bring the day itself into view.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    document.querySelector(".page.left")?.scrollTo(0, 0);
    if (matchMedia("(max-width: 899px)").matches) scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
  }, [iso]);
  const choose = (id) => { setPick(id); if (g.days[iso]) change((d) => { d.days[iso].session = id; }); };
  const move = (n) => { const to = addDays(iso, n); if (to <= today) go("gym", link(to, today)); };
  const sets = G.setCount(day);
  return (
    <>
      <h1>Gym</h1>
      <div className="week-head">
        <button type="button" aria-label="Previous day" onClick={() => move(-1)}><Icon name="left" /></button>
        <h2>{iso === today ? "Today, " : ""}{fmt(iso, { weekday: "short", day: "numeric", month: "short" })}</h2>
        <button type="button" aria-label="Next day" disabled={iso === today} onClick={() => move(1)}><Icon name="right" /></button>
      </div>
      <div className="chips" role="group" aria-label="Where you’re training">
        {[["gym", "At the gym"], ["home", "At home"]].map(([id, n]) => <button type="button" className="chip" key={id} aria-pressed={place === id} onClick={() => { setPick(null); setEditing(false); change((d) => { d.place = id; }); }}>{n}</button>)}
      </div>
      <div className="chips" role="group" aria-label="Session">
        {plan.map((x) => <button type="button" className="chip health" key={x.id} aria-pressed={shown.id === x.id} onClick={() => choose(x.id)}>{x.name}</button>)}
      </div>
      <h2>{shown.name}<small>{sets ? `${sets} ${sets === 1 ? "set" : "sets"} done` : iso === today ? "Up next" : "Nothing logged"}</small></h2>
      {editing ? <PlanEditor key={shown.id} place={place} id={shown.id} done={() => setEditing(false)} /> : <>
        <ul className="lifts">{list.map((e) => <Lift key={`${iso}-${e.id}`} e={e} iso={iso} session={shown.id} open={open === e.id} toggle={() => setOpen(open === e.id ? null : e.id)} />)}</ul>
        <NewExercise placeholder="Add another exercise" onAdd={add} />
        <button type="button" className="link small" onClick={() => setEditing(true)}>Change this session</button>
      </>}
      <Cardio key={iso} iso={iso} tip={shown.cardio} />
      <Rest />
    </>
  );
}

const shape = (m, cls, pick) => ([t, ...n], i) => {
  const p = { key: `${m}${i}`, className: cls, onClick: () => pick(m) };
  if (t === "ellipse") return <ellipse {...p} cx={n[0]} cy={n[1]} rx={n[2]} ry={n[3]} />;
  if (t === "rect") return <rect {...p} x={n[0]} y={n[1]} width={n[2]} height={n[3]} rx={n[4]} />;
  return <path {...p} d={n[0]} />;
};
const Body = ({ map, label, cls, pick }) => (
  <figure><svg viewBox="0 0 100 205" aria-hidden="true">
    <g className="skin"><circle cx="50" cy="13" r="10" />{[[31, 30, 38, 72, 12], [12, 34, 13, 66, 6.5], [75, 34, 13, 66, 6.5], [30, 98, 19, 100, 9], [51, 98, 19, 100, 9]].map(([x, y, width, height, rx]) => <rect key={x} {...{ x, y, width, height, rx }} />)}</g>
    {Object.entries(map).map(([m, l]) => l.map(shape(m, cls(m), pick)))}
  </svg><figcaption>{label}</figcaption></figure>
);

function Muscles() {
  const [on, setOn] = useState("ex:squat");
  const [kind, id] = on.split(":");
  const x = kind === "ex" ? G.known(id) : null;
  const cls = (m) => (x ? (x.main.includes(m) ? "main" : x.also.includes(m) ? "also" : "") : m === id ? "main" : "");
  const pick = (m) => setOn(`m:${m}`);
  const training = (k) => EXERCISES.filter((e) => e[k].includes(id));
  const chips = (l) => <div className="chips">{l.map((e) => <button type="button" className="chip" key={e.id} onClick={() => setOn(`ex:${e.id}`)}>{e.name}</button>)}</div>;
  return (
    <>
      <h2>What each exercise trains</h2>
      <select aria-label="Choose an exercise or a muscle" className="pick" value={on} onChange={(e) => setOn(e.target.value)}>
        <optgroup label="Muscles">{Object.entries(MUSCLES).map(([m, [n]]) => <option key={m} value={`m:${m}`}>{n}</option>)}</optgroup>
        {G.GROUPS.map((n) => <optgroup key={n} label={n}>{EXERCISES.filter((e) => e.group === n).map((e) => <option key={e.id} value={`ex:${e.id}`}>{e.name}</option>)}</optgroup>)}
      </select>
      <div className="bodies"><Body map={FRONT} label="Front" cls={cls} pick={pick} /><Body map={BACK} label="Back" cls={cls} pick={pick} /></div>
      {x ? <>
        <p className="key"><span className="main">Does the work</span><span className="also">Helps</span></p>
        <About id={x.id} />
        <button type="button" className="btn" onClick={() => dispatchEvent(new CustomEvent(OPEN, { detail: x.name }))}>Log {x.name}</button>
      </> : <>
        <p>{MUSCLES[id][1]}</p>
        {training("main").length > 0 && <><p className="small">Trained most by</p>{chips(training("main"))}</>}
        {training("also").length > 0 && <><p className="small">Also worked by</p>{chips(training("also"))}</>}
      </>}
    </>
  );
}

export function GymRight({ arg, go, today }) {
  const g = gym();
  const iso = isIso(arg) && arg <= today ? arg : today;
  const [all, setAll] = useState(false);
  const habit = G.gymHabit(json("habits").habits);
  const target = habit?.times || habit?.days?.length || 3;
  const w = G.weekStats(g, iso);
  const run = G.weeksRunning(g, today, target);
  const most = Math.max(9, ...Object.values(w.groups));
  const from = addDays(monday(today), -77);
  const heavy = G.lifts(g);
  const past = Object.keys(g.days).sort().reverse();
  const say = (d) => { const x = G.dayOf(g, d); const n = G.setCount(x); return `${fmt(d, { weekday: "short", day: "numeric", month: "long" })}: ${[n && `${n} sets`, G.minutes(x) && `${G.minutes(x)} min cardio`].filter(Boolean).join(", ") || "nothing logged"}`; };
  return (
    <>
      <Weight iso={iso} today={today} />
      <h2>{w.days.includes(today) ? "This week" : `Week of ${fmt(w.days[0])}`}<small>{w.workouts} of {target} workouts, {w.mins} min cardio</small></h2>
      <div className="gym-week">{w.days.map((d) => {
        const e = G.effort(g, d);
        return <button type="button" key={d} disabled={d > today} className={`${e ? "on" : ""} ${d === today ? "now" : ""}`} aria-current={d === iso ? "date" : undefined} aria-label={say(d)} onClick={() => go("gym", link(d, today))}><small>{fmt(d, { weekday: "narrow" })}</small><span>{+d.slice(8)}</span></button>;
      })}</div>
      <table className="plain groups"><thead className="sr"><tr><th>Muscle group</th><th>Sets this week</th></tr></thead><tbody>{G.GROUPS.map((n) => <tr key={n}><th scope="row">{n}</th><td><span className="bar health"><i style={{ width: `${(w.groups[n] / most) * 100}%` }} /></span></td><td>{w.groups[n]} {w.groups[n] === 1 ? "set" : "sets"}</td></tr>)}</tbody></table>
      <h2>Last 12 weeks<small>{run > 0 ? `${run} ${run === 1 ? "week" : "weeks"} in a row at ${target} or more` : `${target} workouts in a week starts a run`}</small></h2>
      <div className="year health heat">{Array.from({ length: 84 }, (_, i) => { const d = addDays(from, i); return d > today ? <i key={d} className="later" /> : <button type="button" key={d} className={`l${[0, 1, 3, 4][G.effort(g, d)]} ${d === today ? "now" : ""}`} title={say(d)} aria-label={say(d)} onClick={() => go("gym", link(d, today))} />; })}</div>
      <p className="small">One square a day, a column a week. Stronger colour means more done.</p>
      {heavy.length > 0 && <><h2>Weights</h2>
        <table className="plain weights"><thead><tr><th>Exercise</th><th>First</th><th>Last</th><th>Best</th></tr></thead><tbody>
          {heavy.map((l) => <tr key={l.id}><td>{l.name}</td><td>{l.first} kg</td><td>{l.last} kg</td><td><b>{l.best} kg</b></td></tr>)}</tbody></table></>}
      <h2>Past workouts{past.length > 0 && <small>{past.length} logged</small>}</h2>
      {past.length ? <ul className="past">{past.slice(0, all ? undefined : 5).map((d) => { const x = G.dayOf(g, d); return (
        <li key={d}><button type="button" onClick={() => go("gym", link(d, today))}><b>{fmt(d, { weekday: "short", day: "numeric", month: "short" })}</b></button>
          {x.ex.map((e) => <p key={e.id}>{e.name}: {G.showSets(e.id, e.sets)}</p>)}{x.cardio.map((c) => <p key={c.id}>{G.showCardio(c)}</p>)}</li>); })}</ul>
        : <p className="empty">Your workouts will build up here. Log your first set to start.</p>}
      {past.length > 5 && <button type="button" className="link small" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${past.length}`}</button>}
      <Muscles />
    </>
  );
}

/** On Today: what the next session holds, on days the gym habit is due. */
export function GymToday({ iso, today, go, due }) {
  const g = gym();
  if (iso !== today || !due) return null;
  const done = G.setCount(G.dayOf(g, iso));
  const s = G.sessionFor(g, iso);
  return <button type="button" className="gym-next" onClick={() => go("gym")}><Figure id={s.ex[0]?.id} /><span><b>{done ? `${s.name}, ${done} ${done === 1 ? "set" : "sets"} done` : `Gym: ${s.name}`}</b><small>{s.ex.map((e) => e.name).join(", ")}</small></span><Icon name="right" /></button>;
}
