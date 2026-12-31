import { useState } from "react";
import { json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { addDays, addMonths, daysInMonth, fmt, monday, pad, weekday } from "../lib/dates.mjs";
import { asked, bringBack, canTick, due, fits, howOften, IDEAS, kept, PARTS, putAway, readHabit, setPlan, streak, weekCount } from "../lib/habits.mjs";
import { AREAS, Icon, Line, Mark, markNames, slip } from "../bits.jsx";
import { Stamp, stamp } from "./Today.jsx";

const edit = (id, fn) => setJson("habits", (d) => { const h = d.habits.find((x) => x.id === id); if (h) { fn(h); delete h.eg; } return d; });
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** Every day, chosen days, or any so many days a week. */
function HowOften({ plan, onChange, today }) {
  const days = plan.days ?? [];
  const kind = plan.times ? "any" : days.length ? "some" : "all";
  const pick = (k) => k !== kind && onChange(k === "all" ? { days: [] } : k === "some" ? { days: [weekday(today)] } : { days: [], times: days.length || 3 });
  return (
    <>
      <div className="chips" role="group" aria-label="How often">{[["all", "Every day"], ["some", "Chosen days"], ["any", "Times a week"]].map(([k, n]) => <button type="button" className="chip" key={k} aria-pressed={kind === k} onClick={() => pick(k)}>{n}</button>)}</div>
      {kind === "some" && <div className="chips" role="group" aria-label="Which days">{DAYS.map((n, i) => <button type="button" className="chip" key={n} aria-pressed={days.includes(i + 1)} onClick={() => {
        const next = days.includes(i + 1) ? days.filter((d) => d !== i + 1) : [...days, i + 1].sort();
        if (next.length) onChange({ days: next.length === 7 ? [] : next }); }}>{n}</button>)}</div>}
      {kind === "any" && <div className="chips" role="group" aria-label="How many days a week">{[1, 2, 3, 4, 5, 6].map((n) => <button type="button" className="chip" key={n} aria-label={many(n, "day")} aria-pressed={plan.times === n} onClick={() => onChange({ days: [], times: n })}>{n}</button>)}</div>}
    </>
  );
}

function Options({ h, today, close }) {
  const move = (by) => setJson("habits", (d) => {
    const live = d.habits.filter((x) => !x.archived);
    const other = live[live.findIndex((x) => x.id === h.id) + by];
    if (!other) return d;
    const [a, b] = [h.id, other.id].map((id) => d.habits.findIndex((x) => x.id === id));
    [d.habits[a], d.habits[b]] = [d.habits[b], d.habits[a]];
    return d;
  });
  return (
    <div className="options">
      <p className="small">How often</p>
      <HowOften plan={h} today={today} onChange={(p) => edit(h.id, (x) => setPlan(x, p, today))} />
      <p className="small">Time of day</p>
      <div className="chips" role="group" aria-label="Time of day">{[[undefined, "Any time"], ...Object.entries(PARTS)].map(([id, n]) => <button type="button" className="chip" key={n} aria-pressed={h.part === id} onClick={() => edit(h.id, (x) => { if (id) x.part = id; else delete x.part; })}>{n}</button>)}</div>
      <label className="cue"><span className="small">Right after I…</span><input className="pen line" key={h.cue ?? ""} defaultValue={h.cue ?? ""} placeholder="brush my teeth" enterKeyHint="done"
        onBlur={(e) => { const v = e.target.value.trim().replace(/^I\s+/i, ""); if (v !== (h.cue ?? "")) edit(h.id, (x) => { if (v) x.cue = v; else delete x.cue; }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
      <p className="small">Area and stamp</p>
      <div className="chips" role="group" aria-label="Area">{Object.entries(AREAS).map(([id, n]) => <button type="button" className={`chip ${id}`} key={id} aria-pressed={h.area === id} onClick={() => edit(h.id, (x) => { x.area = id; })}>{n}</button>)}</div>
      <div className="chips" role="group" aria-label="Stamp">{markNames.map((m) => <button type="button" className="chip mark-chip" key={m} aria-label={m} aria-pressed={h.mark === m} onClick={() => edit(h.id, (x) => { x.mark = m; })}><Mark name={m} /></button>)}</div>
      <div className="habit-acts">
        <button type="button" className="text-btn" onClick={() => move(-1)}>Move up</button>
        <button type="button" className="text-btn" onClick={() => move(1)}>Move down</button>
        <button type="button" className="text-btn" onClick={() => { edit(h.id, (x) => putAway(x, today)); close(); slip("Habit put away. Its history is kept", () => edit(h.id, (x) => { delete x.archived; })); }}><Icon name="bin" />Put away</button>
      </div>
    </div>
  );
}

const create = (h, today) => {
  const id = newId();
  setJson("habits", (d) => { d.habits.push({ id, area: "health", mark: "star", days: [], from: today, ...h }); return d; });
  slip(`Added “${h.name}”. ${howOften(h)}`, () => setJson("habits", (d) => { d.habits = d.habits.filter((x) => x.id !== id); return d; }));
};

function AddHabit({ today }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [plan, setPlanned] = useState({ days: [] });
  const typed = readHabit(text);
  const how = typed.days ? { days: typed.days, times: typed.times } : plan; // what was typed wins over the buttons
  const add = () => {
    if (!typed.name) return;
    create({ name: typed.name, days: how.days, ...(how.times && { times: how.times }) }, today);
    setText("");
    setPlanned({ days: [] });
  };
  return (
    <form className="add-habit" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <div className="new-task"><Icon name="plus" /><input data-new className="pen line" value={text} aria-label="New habit" placeholder="Add a habit" enterKeyHint="done" autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => setText(e.target.value)} /></div>
      {open && <>
        <HowOften plan={how} today={today} onChange={(p) => { setText(typed.name + (typed.days && text.endsWith(" ") ? " " : "")); setPlanned(p); }} />
        <p className="small">You can also type it: “Call Mum every Friday” or “Stretch 3 times a week”.</p>
        <button type="submit" className="btn main" disabled={!typed.name}>Add habit</button>
      </>}
    </form>
  );
}

function Ideas({ habits, today }) {
  const have = new Set(habits.map((h) => h.name));
  const l = IDEAS.filter((i) => !have.has(i.name));
  if (!l.length) return null;
  return (
    <details className="ideas">
      <summary>Ideas for tiny habits</summary>
      <p className="small">Small enough to do on your worst day. Tap one to add it, then change it to suit you.</p>
      <ul>{l.map((i) => <li key={i.name}><button type="button" onClick={() => create({ ...i }, today)}><Icon name="plus" /><span><b>{i.name}</b><small>After I {i.cue}</small></span></button></li>)}</ul>
    </details>
  );
}

function PutAway({ habits, today }) {
  if (!habits.length) return null;
  const remove = (h) => {
    const was = structuredClone(json("habits"));
    setJson("habits", (d) => {
      d.habits = d.habits.filter((x) => x.id !== h.id);
      for (const [k, v] of Object.entries(d.log)) { delete v[h.id]; if (!Object.keys(v).length) delete d.log[k]; }
      return d;
    });
    slip("Habit and its ticks deleted", () => setJson("habits", (d) => {
      d.habits.push(was.habits.find((x) => x.id === h.id));
      for (const [k, v] of Object.entries(was.log)) if (v[h.id]) (d.log[k] ??= {})[h.id] = v[h.id];
      return d;
    }));
  };
  return (
    <details className="ideas">
      <summary>Put away ({habits.length})</summary>
      <ul>{habits.map((h) => <li className="away" key={h.id}><span>{h.name}</span><button type="button" className="link small" onClick={() => edit(h.id, (x) => bringBack(x, today))}>Bring back</button><button type="button" className="link small" onClick={() => remove(h)}>Delete</button></li>)}</ul>
    </details>
  );
}

export function HabitsLeft({ arg, go, today }) {
  const d = json("habits");
  const [from, setFrom] = useState(monday(today));
  const [opts, setOpts] = useState(null);
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const l = d.habits.filter((h) => !h.archived);
  const about = (h) => [howOften(h), h.times && `${weekCount(h, d.log, from)} of ${h.times} done`, PARTS[h.part]?.toLowerCase(), h.cue && `after I ${h.cue}`, h.from > today && `starts ${fmt(h.from)}`].filter(Boolean).join(", ");
  return (
    <>
      <h1>Habits</h1>
      <div className="week-head">
        <button type="button" aria-label="Previous week" onClick={() => setFrom(addDays(from, -7))}><Icon name="left" /></button>
        <h2>{fmt(from)} to {fmt(week[6])}</h2>
        <button type="button" aria-label="Next week" onClick={() => setFrom(addDays(from, 7))}><Icon name="right" /></button>
      </div>
      <ul className="habit-week">
        {l.map((h) => (
          <li key={h.id}>
            <div className="habit-name">
              <Line value={h.name} label="Habit" onSave={(name) => edit(h.id, (x) => { x.name = name; })} />
              <button type="button" className="link small" aria-expanded={opts === h.id} onClick={() => setOpts(opts === h.id ? null : h.id)}>{opts === h.id ? "Done" : "Change"}</button>
              <button type="button" className="link small" aria-pressed={arg === h.id} onClick={() => go("habits", arg === h.id ? "" : h.id)}>{arg === h.id ? "Show all" : "Year"}</button>
            </div>
            <p className="small habit-about">{about(h)}</p>
            <div className="seven">{week.map((iso, i) => (
              <div key={iso} className={iso === today ? "now" : ""}><small>{DAYS[i][0]}</small>{canTick(h, d.log, iso, today)
                ? <Stamp small h={{ ...h, name: `${h.name}, ${fmt(iso)}` }} iso={iso} on={d.log[iso]?.[h.id]} />
                : <span className={`slot ${fits(h, iso) ? "" : "rest"}`} title={fits(h, iso) ? undefined : "Rest day"} />}</div>))}</div>
            {opts === h.id && <Options h={h} today={today} close={() => setOpts(null)} />}
          </li>
        ))}
      </ul>
      {!l.length && <p className="empty">Start with one habit that takes two minutes or less.</p>}
      <AddHabit today={today} />
      <Ideas habits={d.habits} today={today} />
      <PutAway habits={d.habits.filter((h) => h.archived)} today={today} />
    </>
  );
}

export function HabitsRight({ arg, today }) {
  const d = json("habits");
  const [tip, setTip] = useState(null);
  const shown = d.habits.filter((h) => (arg ? h.id === arg : !h.archived));
  const one = arg ? shown[0] : null;
  const cell = (iso) => {
    const wanted = shown.filter((h) => asked(h, d.log, iso)).length;
    const done = shown.filter((h) => d.log[iso]?.[h.id]).length;
    const of = Math.max(wanted, done);
    return { done, of, level: done ? Math.max(1, Math.ceil((done / of) * 4)) : 0 };
  };
  const text = (iso) => { const c = cell(iso); return `${fmt(iso, { weekday: "short", day: "numeric", month: "long" })}: ${one ? (c.done ? "done" : iso > today ? (fits(one, iso) ? "still to come" : "rest day") : due(one, iso) ? "not done" : fits(one, iso) ? "before it started" : "rest day") : `${c.done} of ${c.of} done`}`; };
  const days = Array.from({ length: 12 }, (_, m) => addMonths("2027-01", m));
  const total = Object.entries(d.log).filter(([k]) => k.startsWith("2027")).reduce((n, [, v]) => n + shown.filter((h) => v[h.id]).length, 0);
  return (
    <>
      <h2>{one ? one.name : "The whole year"}<small>{many(total, "stamp")} in 2027</small></h2>
      <div className={`year ${one ? one.area : ""}`} onPointerLeave={() => setTip(null)}>
        {days.map((ym) => (
          <div className="year-row" key={ym}><span>{fmt(`${ym}-01`, { month: "short" })}</span>
            {Array.from({ length: daysInMonth(ym) }, (_, i) => { const iso = `${ym}-${pad(i + 1)}`; const c = cell(iso);
              return <i key={iso} className={`l${c.level} ${iso === today ? "now" : ""} ${one && !c.done && !fits(one, iso) ? "rest" : ""}`} title={text(iso)} onPointerEnter={() => setTip(iso)} onClick={() => { setTip(iso); if (one && canTick(one, d.log, iso, today)) stamp(one, iso); }} />; })}
          </div>))}
      </div>
      <p className="small tip" aria-live="polite">{tip ? text(tip) : one ? "Tap a past day to stamp it. Faint days are rest days." : "Stronger colour means more of that day’s habits were done."}</p>
      <h2>Running streaks</h2>
      <table className="plain"><thead><tr><th>Habit</th><th>In a row</th><th>Last 4 weeks</th></tr></thead><tbody>
        {shown.map((h) => { const k = kept(h, d.log, addDays(monday(today), -21), today, today); const n = streak(h, d.log, today);
          return <tr key={h.id}><td>{h.name}</td><td>{h.times ? many(n, "week") : many(n, h.days?.length ? "time" : "day")}</td><td>{k.of ? `${k.did} of ${k.of}` : "New"}</td></tr>; })}
      </tbody></table>
    </>
  );
}
