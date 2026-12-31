import { useEffect, useState } from "react";
import { json, setJson } from "./store.js";
import { addMonths, daysBetween, fmt, isIso } from "./lib/dates.mjs";
import * as W from "./lib/weight.mjs";
import { Icon, buzz, slip } from "./bits.jsx";

const read = () => W.read(json("gym"));
const change = (fn) => setJson("gym", (g) => { fn(g); return g; });
const long = (iso, today) => fmt(iso, { day: "numeric", month: "long", ...(iso.slice(0, 4) !== today.slice(0, 4) && iso.slice(0, 4) !== "2027" && { year: "numeric" }) });

/** Save a weigh-in and stamp its habit. Taking it out takes back only a stamp that it made. */
function save(iso, kg) {
  const was = read().log.find((x) => x.id === iso)?.kg ?? null;
  const h = W.weighHabit(json("habits").habits);
  const stamped = !!h && !!json("habits").log[iso]?.[h.id];
  const stamp = (on) => h && setJson("habits", (d) => {
    const day = (d.log[iso] ??= {});
    if (on) day[h.id] = 1; else delete day[h.id];
    if (!Object.keys(day).length) delete d.log[iso];
    return d;
  });
  change((g) => W.put(g, "log", iso, kg));
  if (kg != null && !stamped) stamp(true);
  if (kg == null && stamped) stamp(false);
  buzz(10);
  slip(kg == null ? "Weigh-in deleted" : `${W.show(kg)} saved for ${fmt(iso)}`, () => { change((g) => W.put(g, "log", iso, was)); stamp(stamped); });
}

export function WeighIn({ iso, today }) {
  const kg = read().log.find((x) => x.id === iso)?.kg;
  const [v, setV] = useState(kg == null ? "" : String(kg));
  const [error, setError] = useState("");
  useEffect(() => { setV(kg == null ? "" : String(kg)); setError(""); }, [kg, iso]);
  const n = W.kilos(v);
  return (
    <form className="weigh-in" onSubmit={(e) => { e.preventDefault(); if (n == null) return setError("Enter your weight in kg, like 80.5."); setError(""); if (n !== kg) save(iso, n); document.activeElement?.blur(); }}>
      <label><span>{iso === today ? "Today, kg" : `${fmt(iso)}, kg`}</span><input inputMode="decimal" autoComplete="off" value={v} placeholder="kg" onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value)} /></label>
      <button className="btn main" disabled={!v.trim() || n === kg}>{kg == null ? "Save weight" : n === kg ? "Saved" : "Change"}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** In words: where you are, and what the next target asks. */
function Says({ s, today }) {
  const { last, next } = s;
  const moved = Math.round(Math.abs(s.change) * 10) / 10;
  const off = s.behind == null ? null : Math.round(s.behind * 10) / 10;
  return (
    <p className="verdict"><b>{W.show(last.kg)}</b>{moved ? <>, {W.show(moved)} {s.change < 0 ? "down" : "up"} since you started. </> : ". "}
      {next && (s.met ? <>You’ve reached your target for {long(next.id, today)}. </> : <>{W.show(s.toGo)} to go to reach {W.show(next.kg)} by {long(next.id, today)}, about {s.perWeek < 0.1 ? "0.1 kg or less" : W.show(s.perWeek)} a week. </>)}
      {!s.met && off != null && (off > 0 ? `You’re ${W.show(off)} behind the line.` : off < 0 ? `You’re ${W.show(-off)} ahead of the line.` : "You’re right on the line.")}
      {s.perWeek > 1 && " That’s a lot to ask of a week. It’s fine to move the date."}</p>
  );
}

function Picture({ w, today }) {
  const [at, setAt] = useState(null);
  const narrow = matchMedia("(max-width: 899px)").matches;
  const [X, H, L, R, T, B] = [narrow ? 330 : 560, 220, 42, 40, 16, 26];
  const [from, to] = W.span(w, today);
  const aims = W.line(w).filter((p) => p.id <= to);
  const all = [...aims, ...w.log].map((p) => p.kg);
  const step = [1, 2, 5, 10, 20, 50].find((n) => (Math.max(...all) - Math.min(...all)) / n <= 5) ?? 50;
  const [lo, hi] = [Math.floor((Math.min(...all) - 0.5) / step) * step, Math.ceil((Math.max(...all) + 0.5) / step) * step];
  const days = daysBetween(from, to);
  const x = (iso) => L + (daysBetween(from, iso) / days) * (X - L - R);
  const y = (kg) => T + ((hi - kg) / (hi - lo)) * (H - T - B);
  const path = (l) => l.map((p) => `${x(p.id)},${y(p.kg)}`).join(" ");
  const starts = [];
  for (let ym = from.slice(8) === "01" ? from.slice(0, 7) : addMonths(from.slice(0, 7), 1); `${ym}-01` <= to; ym = addMonths(ym, 1)) starts.push(ym);
  const every = Math.ceil(starts.length / (narrow ? 4 : 6));
  const near = (e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * X; if (w.log.length) setAt(w.log.reduce((b, p, i) => (Math.abs(x(p.id) - px) < Math.abs(x(w.log[b].id) - px) ? i : b), 0)); };
  const cur = w.log[at];
  const last = w.log.at(-1);
  const goal = aims.length > 1 ? `, against a line from ${W.show(aims[0].kg)} to ${W.show(aims.at(-1).kg)}` : "";
  return (
    <figure className="chart weight">
      <svg viewBox={`0 0 ${X} ${H}`} role="img" tabIndex={0} aria-label={`${w.log.length} weigh-ins${last ? `, the latest ${W.show(last.kg)}` : ""}${goal}.`}
        onPointerMove={near} onPointerDown={near} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && w.log.length) { e.preventDefault(); e.stopPropagation(); setAt(Math.max(0, Math.min(w.log.length - 1, (at ?? (d > 0 ? -1 : w.log.length)) + d))); } }}>
        {Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step).map((kg) => <g key={kg}><line className="grid" x1={L} x2={X - R} y1={y(kg)} y2={y(kg)} /><text x={L - 8} y={y(kg) + 4} textAnchor="end">{kg}</text></g>)}
        {starts.map((ym, i) => i % every === 0 && <text key={ym} x={x(`${ym}-01`)} y={H - 6} textAnchor={i ? "middle" : "start"}>{fmt(`${ym}-01`, { month: "short" })}</text>)}
        {aims.length > 1 && <><polyline className="aim" points={path(aims)} />{aims.slice(1).map((p) => <g key={p.id}><circle className="aim-dot" cx={x(p.id)} cy={y(p.kg)} r="3.500" /><text className="aim-text" x={x(p.id) + 6} y={y(p.kg) - 6}>{Math.round(p.kg * 10) / 10}</text></g>)}</>}
        <polyline className="series" points={path(w.log)} />
        {w.log.map((p, i) => <circle className="dot" key={p.id} cx={x(p.id)} cy={y(p.kg)} r={i === at ? 6 : i === w.log.length - 1 ? 5 : 3} />)}
      </svg>
      <figcaption className="small"><span aria-live="polite">{cur ? <><strong>{W.show(cur.kg)}</strong> on {long(cur.id, today)}</> : aims.length > 1 ? "Your weigh-ins, and the dashed line to your target" : "Your weigh-ins"}</span></figcaption>
    </figure>
  );
}

function Targets({ w, today }) {
  const [on, setOn] = useState("");
  const [kg, setKg] = useState("");
  const ready = isIso(on) && W.kilos(kg) != null;
  const start = (patch) => change((g) => { (g.weight ??= {}).start = { on: today, kg: w.log[0]?.kg ?? null, ...w.start, ...patch }; if (g.weight.start.kg == null) delete g.weight.start; });
  return (
    <details className="ideas">
      <summary>{w.aims.length ? "Change your targets" : "Set a target"}</summary>
      <div className="aim-rows">
        <div><span>Start</span><input type="date" aria-label="Start date" value={w.start?.on ?? ""} disabled={!w.start} onChange={(e) => isIso(e.target.value) && start({ on: e.target.value })} />
          <input inputMode="decimal" aria-label="Start weight, kg" key={w.start?.kg} defaultValue={w.start?.kg ?? ""} placeholder="kg" onBlur={(e) => { const n = W.kilos(e.target.value); if (n != null) start({ kg: n }); else e.target.value = w.start?.kg ?? ""; }} /><span /></div>
        {w.aims.map((a) => <div key={a.id}><span>Target</span><span>{fmt(a.id, { day: "numeric", month: "short", year: "numeric" })}</span><b>{W.show(a.kg)}</b>
          <button type="button" className="icon-btn" aria-label={`Delete the target for ${fmt(a.id)}`} onClick={() => { change((g) => W.put(g, "aims", a.id, null)); slip("Target deleted", () => change((g) => W.put(g, "aims", a.id, a.kg))); }}><Icon name="x" /></button></div>)}
        <form onSubmit={(e) => { e.preventDefault(); if (!ready) return; change((g) => W.put(g, "aims", on, W.kilos(kg))); setOn(""); setKg(""); }}>
          <span>New</span><input type="date" aria-label="Target date" value={on} onChange={(e) => setOn(e.target.value)} /><input inputMode="decimal" aria-label="Target weight, kg" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} />
          <button className="icon-btn" aria-label="Add target" disabled={!ready}><Icon name="plus" /></button></form>
      </div>
    </details>
  );
}

/** The weight section on the Gym page. */
export function Weight({ iso, today }) {
  const w = read();
  const s = W.status(w, today);
  return (
    <section className="weight-box">
      <h2>Weight{s?.stale && <small>Last weighed {long(s.last.id, today)}</small>}</h2>
      <WeighIn iso={iso} today={today} />
      {s && <Says s={s} today={today} />}
      {(w.log.length > 0 || W.line(w).length > 1) && <Picture w={w} today={today} />}
      <Targets w={w} today={today} />
      {w.log.length > 0 && <details className="ideas"><summary>All weigh-ins ({w.log.length})</summary>
        <div className="aim-rows">{[...w.log].reverse().map((p) => <div key={p.id}><span>{fmt(p.id, { weekday: "short" })}</span><span>{fmt(p.id, { day: "numeric", month: "short", year: "numeric" })}</span><b>{W.show(p.kg)}</b>
          <button type="button" className="icon-btn" aria-label={`Delete the weigh-in on ${fmt(p.id)}`} onClick={() => save(p.id, null)}><Icon name="x" /></button></div>)}</div></details>}
    </section>
  );
}

/** On Today, on the day the weigh-in habit is due. */
export function WeighToday({ iso, today, due }) {
  if (iso !== today || !due) return null;
  return <section className="weigh-today"><h2>Weigh in</h2><WeighIn iso={iso} today={today} /></section>;
}
