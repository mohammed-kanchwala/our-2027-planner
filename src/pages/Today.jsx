import { useState } from "react";
import { tasks, json, sections, setSections, setJson, list } from "../store.js";
import { section, withSection, isTask } from "../lib/markdown.mjs";
import { addDays, addMonths, daysBetween, daysInMonth, fmt, isIso, pad, weekday, isoWeek, monday } from "../lib/dates.mjs";
import { asked, byPart, canTick, offered, PARTS, streak, weekCount } from "../lib/habits.mjs";
import { gbp, latest } from "../lib/money.mjs";
import { away, pressing, show, state } from "../lib/renewals.mjs";
import { Icon, Line, Mark, Ring, Writing, buzz } from "../bits.jsx";
import { look } from "../looks/index.js";
import { NewTask, Task } from "../tasklist.jsx";
import { Inbox } from "../inbox.jsx";
import { LeftToSpend } from "../bond.jsx";
import { gymHabit } from "../lib/gym.mjs";
import { GymToday } from "./Gym.jsx";
import { weighHabit } from "../lib/weight.mjs";
import { ClientsToday } from "./Clients.jsx";
import { WeighToday } from "../weight.jsx";

export const DAILY = ["Focus", "Journal", "Wins", "Learnings"];
export const useDay = (iso) => {
  const path = `daily/${iso}.md`;
  const s = sections(path);
  return [(id) => section(s, id), (id, v) => setSections(path, withSection(sections(path), id, v, DAILY))];
};
export function stamp(h, iso) {
  setJson("habits", (d) => {
    const day = (d.log[iso] ??= {});
    if (day[h.id]) { delete day[h.id]; if (!Object.keys(day).length) delete d.log[iso]; } else day[h.id] = 1;
    return d;
  });
}
const tilt = (s) => ([...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 25) - 12;

export function Stamp({ h, iso, on, small, locked }) {
  const [hit, setHit] = useState(false);
  const Art = look().StampArt;
  return (
    <button type="button" className={`stamp ${h.area} ${on ? "on" : ""} ${hit ? "hit" : ""} ${small ? "small" : ""}`} disabled={locked} aria-pressed={!!on} aria-label={h.name} style={{ "--tilt": `${tilt(h.id + iso)}deg` }}
      data-h={h.id} onClick={(e) => { if (!on) buzz([12, 30, 6]); look().cheer?.(on ? "unstamp" : "stamp", e.currentTarget, h); setHit(!on); stamp(h, iso); }}>
      <span>{Art ? <Art h={h} on={!!on} small={small} /> : <Mark name={h.mark} />}</span>
    </button>
  );
}

function countdown(iso) {
  if (iso < "2027-01-01") { const n = daysBetween(iso, "2027-01-01"); return n === 1 ? "2027 starts tomorrow" : `${n} days until 2027`; }
  if (iso > "2027-12-31") return "2027 is done";
  return `Day ${daysBetween("2027-01-01", iso) + 1} of 365`;
}

function Deadline({ go, today }) {
  const c = json("money").cards.map((card) => ({ card, last: latest(card) }))
    .filter(({ card, last }) => card.promoEnds >= today && daysBetween(today, card.promoEnds) <= 180 && last?.balance > 0)
    .sort((a, b) => a.card.promoEnds.localeCompare(b.card.promoEnds))[0];
  if (!c) return null;
  return (
    <button type="button" className="sticky" onClick={() => go("money")}>
      <strong>{daysBetween(today, c.card.promoEnds)} days</strong>
      <span>until 0% ends on {c.card.name}. {gbp(c.last.balance)} at last count.</span>
    </button>
  );
}

function Pressing({ go, today }) {
  const [r, ...more] = pressing(json("renewals").items, tasks(), today);
  if (!r) return null;
  const past = state(r, today) === "past";
  return (
    <button type="button" className="sticky" onClick={() => go("renewals", r.id)}>
      <strong>{past ? "Ran out" : away(r.ends, today)}</strong>
      <span>{r.title}{r.who ? `, ${r.who}` : ""}. {past ? "It ran out" : "Runs out"} {r.ends.length === 7 ? "in" : "on"} {show(r.ends)}.{more.length > 0 && ` ${more.length} more to look at.`}</span>
    </button>
  );
}

export function TodayLeft({ arg, go, today }) {
  const day = isIso(arg) ? arg : today;
  const [get, set] = useDay(day);
  const all = tasks().filter(isTask);
  const late = day === today ? all.filter((t) => !t.done && t.due && t.due < today) : [];
  const mine = all.filter((t) => t.due === day || (t.done && t.on === day && t.due !== day));
  const h = json("habits");
  const wanted = h.habits.filter((x) => !x.archived && asked(x, h.log, day));
  const full = wanted.length > 0 && wanted.every((x) => h.log[day]?.[x.id]);
  return (
    <>
      {day !== today && <button type="button" className="ribbon" onClick={() => go("today")}>Back to today</button>}
      <header className="date-head">
        <div className="numeral"><span>{+day.slice(8)}</span><Ring on={full} /></div>
        <div className="date-words">
          <h1>{fmt(day, { weekday: "long" })}</h1>
          <p>{fmt(day, { month: "long", year: "numeric" })}</p>
          <p className="small">{countdown(day)}, week {isoWeek(day).week}</p>
        </div>
        <div className="flip">
          <button type="button" aria-label="Previous day" onClick={() => go("today", addDays(day, -1) === today ? "" : addDays(day, -1))}><Icon name="left" /></button>
          <button type="button" aria-label="Next day" onClick={() => go("today", addDays(day, 1) === today ? "" : addDays(day, 1))}><Icon name="right" /></button>
        </div>
      </header>
      <Writing key={day} bare rows={1} label="Focus for the day" placeholder="If only one thing gets done, it’s…" value={get("Focus")} onChange={(v) => set("Focus", v.replace(/\n/g, " "))} />
      {day === today && <LeftToSpend today={today} go={go} />}
      {late.length > 0 && <><h2>Carried over</h2><ul className="list">{late.map((t) => <Task key={t.id} t={t} today={today} />)}</ul></>}
      <h2>To do</h2>
      <ul className="list">{mine.map((t) => <Task key={t.id} t={t} today={today} plain />)}</ul>
      <NewTask due={day} placeholder={mine.length ? "Add a task" : "Nothing yet. Add a task"} />
      {day === today && <Inbox />}
      {day === today && <ClientsToday go={go} today={today} />}
      <Pressing go={go} today={today} />
      <Deadline go={go} today={today} />
    </>
  );
}

function Month({ day, today, go }) {
  const [ym, setYm] = useState(day.slice(0, 7));
  const [seen, setSeen] = useState(day);
  if (seen !== day) { setSeen(day); setYm(day.slice(0, 7)); }
  const n = daysInMonth(ym);
  const busy = new Set(tasks().filter((t) => isTask(t) && !t.done && t.due).map((t) => t.due));
  const wrote = new Set(list("daily/").map((p) => p.slice(6, 16)));
  return (
    <div className="month">
      <div className="month-head">
        <button type="button" aria-label="Previous month" onClick={() => setYm(addMonths(ym, -1))}><Icon name="left" /></button>
        <h2>{fmt(`${ym}-01`, { month: "long", year: "numeric" })}</h2>
        <button type="button" aria-label="Next month" onClick={() => setYm(addMonths(ym, 1))}><Icon name="right" /></button>
      </div>
      <div className="days">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} aria-hidden="true">{d}</span>)}
        {Array.from({ length: n }, (_, i) => {
          const iso = `${ym}-${pad(i + 1)}`;
          return <button type="button" key={iso} style={i ? undefined : { gridColumnStart: weekday(iso) }} className={`${iso === today ? "now" : ""} ${wrote.has(iso) ? "wrote" : ""}`} aria-current={iso === day ? "date" : undefined}
            aria-label={`${fmt(iso, { weekday: "long", day: "numeric", month: "long" })}${busy.has(iso) ? ", has tasks" : ""}`} onClick={() => go("today", iso === today ? "" : iso)}>{i + 1}{busy.has(iso) && <i />}</button>;
        })}
      </div>
    </div>
  );
}

export function TodayRight({ arg, go, today }) {
  const day = isIso(arg) ? arg : today;
  const [get, set] = useDay(day);
  const h = json("habits");
  const live = h.habits.filter((x) => !x.archived);
  const wanted = live.filter((x) => asked(x, h.log, day));
  const loose = live.filter((x) => offered(x, h.log, day));
  const groups = byPart(wanted.filter((x) => !x.times));
  const left = wanted.filter((x) => !h.log[day]?.[x.id]).length;
  const next = live.map((x) => x.from).filter((x) => x > day).sort()[0];
  const list = (l) => <ul className="stamps">{l.map((x) => {
    const on = h.log[day]?.[x.id];
    const n = streak(x, h.log, day);
    return <li key={x.id}><Stamp key={day} h={x} iso={day} on={on} locked={!canTick(x, h.log, day, today)} /><span>{x.name}</span>{x.cue && <small>After I {x.cue}</small>}
      <small>{x.times ? `${weekCount(x, h.log, day)} of ${x.times} this week${!on && wanted.includes(x) ? ", needed today" : ""}` : n > 1 ? `${n} in a row` : ""}</small></li>; })}</ul>;
  return (
    <>
      <h2>Habits{wanted.length > 0 && <small>{left ? `${left} to stamp` : "All stamped"}</small>}</h2>
      <div className={groups.length > 1 || loose.length > 0 ? "parts" : ""}>
      {groups.map(([p, l]) => <div key={p ?? "any"}>{(groups.length > 1 || p) && <h3 className="part">{PARTS[p] ?? "Any time"}</h3>}{list(l)}</div>)}
      {loose.length > 0 && <div><h3 className="part">Any day this week</h3>{list(loose)}</div>}
      </div>
      {!wanted.length && !loose.length && <p className="empty">{!live.length ? "No habits yet. Start with one that takes two minutes." : next && !live.some((x) => x.from <= day) ? `Your habits start on ${fmt(next, { weekday: "long", day: "numeric", month: "long" })}.` : "Rest day."}</p>}
      <button type="button" className="text-btn" onClick={() => go("habits")}><Icon name="plus" />Add or change habits</button>
      <GymToday iso={day} today={today} go={go} due={[...wanted, ...loose].includes(gymHabit(h.habits))} />
      <WeighToday iso={day} today={today} due={[...wanted, ...loose].includes(weighHabit(h.habits))} />
      <Writing key={`j${day}`} label="Journal" rows={4} value={get("Journal")} onChange={(v) => set("Journal", v)} placeholder="How was it, really?" />
      <div className="two">
        <Writing key={`w${day}`} label="Wins" rows={3} value={get("Wins")} onChange={(v) => set("Wins", v)} placeholder="One per line" />
        <Writing key={`l${day}`} label="Learnings" rows={3} value={get("Learnings")} onChange={(v) => set("Learnings", v)} placeholder="One per line" />
      </div>
      <Month day={day} today={today} go={go} />
    </>
  );
}
