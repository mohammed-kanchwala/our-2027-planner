import { useState } from "react";
import { json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { addMonths, daysBetween, fmt, isIso } from "../lib/dates.mjs";
import { TYPES, cashCheck, gbp, latest, minimum, monthCheck, monthTotals, num, paymentsBefore, places, project, slowest } from "../lib/money.mjs";
import { Icon, Line, slip } from "../bits.jsx";
import { Purchases, pounds } from "./Purchases.jsx";
import { FromBond, bondOn, bought } from "../bond.jsx";
import { WhatIf } from "../whatif.jsx";

const card = (id, fn) => setJson("money", (d) => { const c = d.cards.find((x) => x.id === id); if (c) fn(c); return d; });
const month = (ym, o = { month: "short", year: "numeric" }) => fmt(`${ym}-01`, o);
const Amount = ({ value, onSave, label, placeholder }) => <Line className="amount" inputMode="decimal" label={label} placeholder={placeholder} value={value == null ? "" : gbp(value, value % 1 ? 2 : 0)} onSave={(v) => { const n = num(v); if (n != null) onSave(n); }} />;

/** One line, one axis. Hover, tap or arrow keys read any point; the table holds the same numbers. */
function Chart({ points, label, line, today }) {
  const [at, setAt] = useState(null);
  const [table, setTable] = useState(false);
  const narrow = matchMedia("(max-width: 899px)").matches;
  const [W, H, L, T, B] = [narrow ? 330 : 560, 192, 60, 14, 26];
  const top = Math.max(...points.map((p) => p.v), 1);
  const step = [100, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000].find((s) => top / s <= 4) ?? top / 4;
  const max = Math.ceil(top / step) * step;
  const at0 = (k) => k.slice(0, 4) * 12 + +k.slice(5, 7);
  const span = Math.max(1, at0(points.at(-1).k) - at0(points[0].k));
  const x = (i) => L + ((at0(points[i].k) - at0(points[0].k)) / span) * (W - L - 14); // months with no reading leave a gap
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const every = Math.ceil(points.length / (narrow ? 4 : 6));
  const mark = line && points.findIndex((p) => p.k >= line.at);
  const cur = at == null ? null : points[at];
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setAt(points.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0)); };
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-label={`${label}. From ${gbp(points[0].v)} in ${month(points[0].k)} to ${gbp(points.at(-1).v)} in ${month(points.at(-1).k)}.`}
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); setAt(Math.max(0, Math.min(points.length - 1, (at ?? (d > 0 ? -1 : points.length)) + d))); } }}>
        {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => <g key={i}><line className="grid" x1={L} x2={W - 14} y1={y(i * step)} y2={y(i * step)} /><text x={L - 8} y={y(i * step) + 4} textAnchor="end">{gbp(i * step)}</text></g>)}
        {points.map((p, i) => i % every === 0 && <text key={p.k} x={x(i)} y={H - 6} textAnchor={!i ? "start" : i === points.length - 1 ? "end" : "middle"}>{month(p.k, points.length > 14 ? { month: "short", year: "2-digit" } : { month: "short" })}</text>)}
        {mark > 0 && <g><line className="deadline" x1={x(mark)} x2={x(mark)} y1={T} y2={H - B} /><text className="deadline-text" x={x(mark) + 6} y={T + 10}>{line.text}</text></g>}
        <polyline className="series" points={points.map((p, i) => `${x(i)},${y(p.v)}`).join(" ")} />
        {cur ? <g><line className="cross" x1={x(at)} x2={x(at)} y1={T} y2={H - B} /><circle className="dot" cx={x(at)} cy={y(cur.v)} r="5" /></g> : <circle className="dot" cx={x(points.length - 1)} cy={y(points.at(-1).v)} r="4" />}
      </svg>
      <figcaption className="small"><span aria-live="polite">{cur ? <><strong>{gbp(cur.v)}</strong> {cur.k > (today ?? "9") ? "expected in" : "in"} {month(cur.k)}{cur.i ? `, after ${gbp(cur.i)} interest` : ""}</> : label}</span>
        <button type="button" className="link" aria-expanded={table} onClick={() => setTable(!table)}>{table ? "Hide numbers" : "Show numbers"}</button></figcaption>
      {table && <div className="scroll"><table className="plain"><thead><tr><th>Month</th><th>Balance</th></tr></thead><tbody>{points.map((p) => <tr key={p.k}><td>{month(p.k)}</td><td>{gbp(p.v, 2)}</td></tr>)}</tbody></table></div>}
    </figure>
  );
}

function Plan({ c, today }) {
  const last = latest(c);
  const n = paymentsBefore(c, today);
  const min = c.loan ? slowest(last.balance) : Math.ceil(minimum(c, last.balance));
  const top = Math.max(min + 10, Math.ceil((n ? last.balance / n : last.balance / 6) / 10) * 10, c.loan ? Math.ceil(c.plan ?? 0) : 0);
  const pay = Math.min(top, Math.max(min, c.plan ?? (c.loan ? 100 : min)));
  const [live, setLive] = useState(null);
  const p = live ?? pay;
  const r = project(c, last.balance, p, today);
  const at = c.promoEnds && r.points.filter((x) => x.ym <= c.promoEnds.slice(0, 7)).slice(0, n + 1).at(-1);
  const save = () => { if (live != null) { card(c.id, (x) => { x.plan = live; }); setLive(null); } };
  return (
    <div className="plan">
      <div className="slider"><label htmlFor={`pay-${c.id}`}>Pay each month</label><span className="pen">{gbp(p)}</span>
        <input id={`pay-${c.id}`} aria-valuetext={`${gbp(p)} a month`} type="range" min={min} max={top} step="5" value={p} onChange={(e) => setLive(+e.target.value)} onPointerUp={save} onKeyUp={save} onBlur={save} style={{ "--at": `${((p - min) / (top - min)) * 100}%` }} /></div>
      <p className="verdict">
        {!r.cleared ? "At this rate the interest outruns the payments." : r.interest < 1 ? <>Cleared in <b>{month(r.cleared, { month: "long", year: "numeric" })}</b> with no interest.</>
          : <>{at && at.balance > 0 ? <><b>{gbp(at.balance)}</b> is left when 0% ends. </> : null}Cleared in <b>{month(r.cleared, { month: "long", year: "numeric" })}</b>, after about <b>{gbp(r.interest)}</b> interest.</>}
      </p>
      {r.points.length > 1 && <Chart points={r.points.map((q) => ({ k: q.ym, v: q.balance, i: q.interest }))} label="Balance if you keep to this" line={c.promoEnds > today ? { at: addMonths(c.promoEnds.slice(0, 7), 0), text: "0% ends" } : null} today={today.slice(0, 7)} />}
      <p className="small">{c.loan ? "An estimate, if you pay the same every month." : <>An estimate. It assumes no new spending on this card and a steady {c.apr}% rate{c.promoEnds > today ? ` from ${fmt(c.promoEnds, { day: "numeric", month: "long" })}` : ""}.</>}</p>
    </div>
  );
}

export function MoneyLeft({ today }) {
  const { cards: all } = json("money");
  const cards = all.filter((c) => !c.loan);
  const loans = all.filter((c) => c.loan);
  const first = cards.filter((c) => latest(c)?.balance > 0 && c.promoEnds > today).sort((a, b) => latest(b).balance - latest(a).balance)[0];
  const [sel, setSel] = useState(null);
  const on = sel ?? first?.id;
  const total = cards.reduce((n, c) => n + (latest(c)?.balance ?? 0), 0);
  const row = (c) => { const l = latest(c); const d = c.promoEnds ? daysBetween(today, c.promoEnds) : -1; const back = c.borrowed && l ? (c.borrowed - l.balance) / c.borrowed : 0; return (
          <li key={c.id}>
            <div className="card-row">
              <button type="button" className="card-name" aria-expanded={on === c.id} onClick={() => setSel(on === c.id ? "none" : c.id)}>{c.name}</button>
              <Amount label={`${c.name} balance`} placeholder="Balance" value={l?.balance} onSave={(balance) => card(c.id, (x) => { x.history = [...(x.history ?? []).filter((h) => h.id !== today), { id: today, balance }]; })} />
            </div>
            <p className="small">{l && `Balance on ${fmt(l.id, { day: "numeric", month: "long" })}. `}{d >= 0 ? <strong className={d <= 180 ? "late" : ""}>0% ends {fmt(c.promoEnds, { day: "numeric", month: "long", ...(d > 300 ? { year: "numeric" } : {}) })}, then {c.apr}%.</strong> : c.loan ? (c.apr ? `${c.apr}% interest.` : "No interest.") : c.full ? "Paid in full each month." : `${c.apr}% if not paid in full.`}</p>
            {c.borrowed > 0 && l && <><p className="small">{gbp(c.borrowed - l.balance)} of {gbp(c.borrowed)} repaid, {Math.floor(back * 100)}%</p><span className="bar money"><i style={{ width: `${Math.max(0, back) * 100}%` }} /></span></>}
            {on === c.id && l?.balance > 0 && !c.full && <Plan key={c.id} c={c} today={today} />}
            {on === c.id && <CardForm c={c} />}
          </li>); };
  const create = (extra) => { const id = newId(); setJson("money", (d) => { d.cards.push({ id, history: [], ...extra }); return d; }); setSel(id); };
  return (
    <>
      <h1>Money</h1>
      <Purchases today={today} bond={bondOn()} />
      <FromBond />
      <h2>Cards{cards.length > 1 && <small>{gbp(total)} owed at last count</small>}</h2>
      <ul className="cards">
        {cards.map(row)}
      </ul>
      {!cards.length && <p className="empty">Add a card to plan paying it off, especially one with a 0% offer that ends this year.</p>}
      <button type="button" className="text-btn" onClick={() => create({ name: "New card", apr: 24.9 })}><Icon name="plus" />Add a card</button>
      <WhatIf today={today} />
      <h2>Loans</h2>
      <ul className="cards">{loans.map(row)}</ul>
      <button type="button" className="text-btn" onClick={() => create({ name: "New loan", apr: 0, loan: true })}><Icon name="plus" />Add a loan</button>
    </>
  );
}
function CardForm({ c }) {
  return (
    <details className="card-form"><summary>{c.loan ? "Loan details" : "Card details"}</summary>
      <label>Name<Line value={c.name} label="Name" onSave={(name) => card(c.id, (x) => { x.name = name; })} /></label>
      <label>Rate, % a year<Line inputMode="decimal" label="Rate" value={String(c.apr)} onSave={(v) => { const n = num(v.replace("%", "")); if (n != null && n < 200) card(c.id, (x) => { x.apr = n; }); }} /></label>
      <label>0% ends<input type="date" value={c.promoEnds ?? ""} onChange={(e) => card(c.id, (x) => { if (isIso(e.target.value)) x.promoEnds = e.target.value; else delete x.promoEnds; })} /></label>
      {c.loan ? <label>Amount borrowed<Line inputMode="decimal" label="Amount borrowed" value={c.borrowed ? gbp(c.borrowed) : ""} placeholder="Amount" onSave={(v) => { const n = num(v); if (n) card(c.id, (x) => { x.borrowed = n; }); }} /></label> : <label className="check"><input type="checkbox" checked={!!c.full} onChange={(e) => card(c.id, (x) => { x.full = e.target.checked; })} />I pay this off in full each month</label>}
      <button type="button" className="text-btn" onClick={() => { setJson("money", (d) => ({ ...d, cards: d.cards.filter((x) => x.id !== c.id) })); slip(c.loan ? "Loan removed" : "Card removed", () => setJson("money", (d) => { d.cards.push(c); return d; })); }}><Icon name="bin" />{c.loan ? "Remove loan" : "Remove card"}</button>
    </details>
  );
}

const TRACKED = "2027"; // months before this are the average to compare with

/** Every shop or place, biggest first. Long lists start with the top eight. */
function Places({ title, list, label }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  return (
    <>
      <h2>{title}</h2>
      <table className="spend where"><thead><tr><th>Place</th><th>Times</th><th>Spent</th></tr></thead><tbody>
        {(all ? list : list.slice(0, 8)).map((p) => <tr key={p.id}><td>{p.name}<span className="small gap-word">{p.types.map((t) => label[t] ?? t).join(", ")}</span></td><td>{p.n}</td><td>{gbp(p.total, 2)}</td></tr>)}
      </tbody></table>
      {list.length > 8 && <button type="button" className="text-btn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${list.length} places`}</button>}
    </>
  );
}

/** Types by what they came to, with no limits: a month still filling up, or the whole year. */
function ByType({ totals, label }) {
  const rows = Object.entries(totals).filter(([, n]) => n > 0.5).sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] ?? 1;
  return (
    <table className="spend"><thead><tr><th>Type</th><th>Spent</th></tr></thead><tbody>
      {rows.map(([k, n]) => <tr key={k}><td>{label[k] ?? k}<span className="track"><i style={{ width: `${(n / max) * 100}%` }} /></span></td><td>{gbp(n)}</td></tr>)}
    </tbody></table>
  );
}

function Check({ m, s, months }) {
  const [ym, pick] = useState(months.at(-1));
  const at = months.includes(ym) ? ym : months.at(-1);
  const isIn = (x) => !!s.months[x]; // that month's statements have been checked
  const c = monthCheck(s, m.budgets, at, m.log);
  const left = c.limit - c.spent;
  const max = Math.max(...c.rows.map((x) => Math.max(x.spent, x.limit)), 1);
  const year = months.filter(isIn).map((x) => ({ ym: x, ...monthCheck(s, m.budgets, x, m.log) }));
  const sum = (k) => year.reduce((n, x) => n + x[k], 0);
  const saved = (n) => (Math.round(n) < 0 ? <b className="over">{gbp(-n)} over</b> : gbp(n));
  const gap = (n) => (Math.round(n) < 0 ? <b className="over">{gbp(-n)} over</b> : `${gbp(n)} left`);
  const total = (yms) => yms.reduce((out, x) => { for (const [k, n] of Object.entries(monthTotals(s, m.log, x))) out[k] = (out[k] ?? 0) + n; return out; }, {});
  const add = (t) => Object.values(t).reduce((n, x) => n + x, 0);
  const soFar = total([at]);
  const whole = total(year.map((x) => x.ym));
  const cash = cashCheck(s, m.log, at);
  const name = month(at, { month: "long" });
  return (
    <>
      <h2>{isIn(at) ? <>{name}’s money check<small>{gbp(c.spent)} of {gbp(c.limit)}</small></> : <>{name} so far<small>{pounds(add(soFar))}</small></>}</h2>
      {months.length > 1 && <div className="chips" role="group" aria-label="Month">{months.map((x) => <button type="button" key={x} className="chip" aria-pressed={x === at} onClick={() => pick(x)}>{month(x, { month: "short" })}</button>)}</div>}
      {isIn(at) ? <>
        <p>{Math.round(left) < 0 ? <><b>{gbp(-left)} over</b> your limits this month.</> : <><b>{gbp(left)} saved</b> from your limits this month.</>}</p>
        <table className="spend"><thead><tr><th>Where it went</th><th>Spent</th><th>Limit</th></tr></thead><tbody>
          {c.rows.map((x) => <tr key={x.k}><td>{s.labels[x.k]}<span className="track"><i style={{ width: `${(Math.max(0, x.spent) / max) * 100}%` }} /><b style={{ left: `${(x.limit / max) * 100}%` }} /></span></td><td>{gbp(x.spent)}</td><td>{gbp(x.limit)}<span className="small gap-word">{gap(x.left)}</span></td></tr>)}
        </tbody></table>
        {c.outside.length > 0 && <p className="small">Outside the limits: {c.outside.map((x) => `${s.labels[x.k]} ${gbp(x.spent)}`).join(", ")}.</p>}
      </> : <>
        <p className="small">Only the purchases you’ve added. This month’s statements aren’t in yet.</p>
        <ByType totals={soFar} label={s.labels} />
      </>}
      {cash.out > 0 && <p className="small">{gbp(cash.out)} taken out in cash. {cash.missing > 0.5 ? <><b>{pounds(cash.missing)}</b> of it isn’t explained, so it isn’t counted. Add what it bought under Small purchases.</> : "You’ve explained all of it."}</p>}
      <Places key={at} title={`${name}, place by place`} list={places(s, m.log, [at])} label={s.labels} />
      {year.length > 0 && <>
        <h2>Your year so far</h2>
        <table className="spend year"><thead><tr><th>Month</th><th>Limit</th><th>Spent</th><th>Saved</th></tr></thead><tbody>
          {year.map((x) => <tr key={x.ym}><td>{month(x.ym, { month: "long" })}</td><td>{gbp(x.limit)}</td><td>{gbp(x.spent)}</td><td>{saved(x.limit - x.spent)}</td></tr>)}
          {year.length > 1 && <tr><td><b>Total</b></td><td>{gbp(sum("limit"))}</td><td>{gbp(sum("spent"))}</td><td>{saved(sum("limit") - sum("spent"))}</td></tr>}
        </tbody></table>
        {year.length > 1 && <>
          <h2>Where the year went<small>{gbp(add(whole))} in all</small></h2>
          <ByType totals={whole} label={s.labels} />
          <Places title="The year, place by place" list={places(s, m.log, year.map((x) => x.ym))} label={s.labels} />
        </>}
      </>}
    </>
  );
}

export function MoneyRight() {
  const m = { ...json("money"), log: bought() };
  const s = { labels: TYPES, months: {}, ...m.spending };
  const every = Object.keys(s.months).sort();
  const months = every.filter((x) => x < TRACKED);
  const checked = [...new Set([...every, ...(m.log ?? []).filter((e) => e.amount > 0).map((e) => e.on?.slice(0, 7) ?? "")])].filter((x) => x >= TRACKED).sort();
  const cats = Object.keys(s.labels).map((k) => ({ k, avg: months.reduce((n, x) => n + (s.months[x][k] ?? 0), 0) / (months.length || 1) })).filter((c) => c.avg > 0.5 || m.budgets?.[c.k] != null).sort((a, b) => (m.budgets?.[b.k] != null) - (m.budgets?.[a.k] != null) || b.avg - a.avg);
  const max = Math.max(...cats.map((c) => Math.max(c.avg, m.budgets?.[c.k] ?? 0)), 1);
  const limited = cats.filter((c) => m.budgets?.[c.k] != null);
  const total = (limited.length ? limited : cats).reduce((n, c) => n + c.avg, 0);
  const plan = cats.reduce((n, c) => n + (m.budgets?.[c.k] ?? 0), 0);
  const pot = (id, fn) => setJson("money", (d) => { const p = d.pots.find((x) => x.id === id); if (p) fn(p); return d; });
  return (
    <>
      {m.owed?.length > 1 && <><h2>What the cards add up to</h2><Chart points={m.owed.map((o) => ({ k: o.id, v: o.total }))} label="Total owed at each month’s statements" />{m.owedNote && <p className="small">{m.owedNote}</p>}</>}
      {checked.length > 0 && <Check m={m} s={s} months={checked} />}
      {cats.length > 0 && <>
        <h2>Monthly limits<small>{plan ? `${gbp(plan)} a month. 2026: ${gbp(total)}` : `${gbp(total)} average`}</small></h2>
        <p className="small">{s.note}</p>
        <table className="spend"><thead><tr><th>Where it went</th><th>2026 average</th><th>Limit</th></tr></thead><tbody>
          {cats.map((c) => { const b = m.budgets?.[c.k]; return (
            <tr key={c.k} title={`${s.labels[c.k]}: ${gbp(c.avg)} a month on average`}><td>{s.labels[c.k]}<span className="track"><i style={{ width: `${(c.avg / max) * 100}%` }} />{b != null && <b style={{ left: `${(b / max) * 100}%` }} />}</span></td><td>{gbp(c.avg)}</td>
              <td><Amount label={`Monthly limit for ${s.labels[c.k]}`} placeholder="Set" value={b} onSave={(n) => setJson("money", (d) => { (d.budgets ??= {})[c.k] = n; return d; })} /></td></tr>); })}
        </tbody></table></>}
      <h2>Pots and trips</h2>
      <ul className="pots">{m.pots.map((p) => { const share = p.target ? Math.min(1, (p.saved ?? 0) / p.target) : 0; return (
        <li key={p.id}><Line value={p.name} label="Pot" onSave={(name) => pot(p.id, (x) => { x.name = name; delete x.eg; })} />
          <div className="pot-row"><Amount label={`Saved for ${p.name}`} placeholder="Saved" value={p.saved ?? 0} onSave={(n) => pot(p.id, (x) => { x.saved = n; })} /><span className="small">of</span><Amount label={`Target for ${p.name}`} placeholder="Target" value={p.target} onSave={(n) => pot(p.id, (x) => { x.target = n; })} />
            <button type="button" className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => { setJson("money", (d) => ({ ...d, pots: d.pots.filter((x) => x.id !== p.id) })); slip("Pot deleted", () => setJson("money", (d) => { d.pots.push(p); return d; })); }}><Icon name="x" /></button></div>
          <span className="bar money"><i style={{ width: `${share * 100}%` }} /></span></li>); })}</ul>
      <div className="new-task"><Icon name="plus" /><Line clearOnSave label="New pot" placeholder="Add a pot or a trip" onSave={(name) => setJson("money", (d) => { d.pots.push({ id: newId(), name, saved: 0, target: null }); return d; })} /></div>
    </>
  );
}
