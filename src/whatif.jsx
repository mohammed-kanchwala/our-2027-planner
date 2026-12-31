import { useState } from "react";
import { json, setJson } from "./store.js";
import { newId } from "./lib/markdown.mjs";
import { addMonths, fmt } from "./lib/dates.mjs";
import { gbp, num } from "./lib/money.mjs";
import { carried, compare } from "./lib/whatif.mjs";
import { Line, slip } from "./bits.jsx";

const month = (ym, o = { month: "long" }) => fmt(`${ym}-01`, o);
const setIfs = (fn) => setJson("money", (d) => ({ ...d, ifs: fn(d.ifs ?? []) }));
const edit = (id, fn) => setJson("money", (d) => { const x = d.ifs?.find((y) => y.id === id); if (x) fn(x); return d; });
const Money = ({ label, value, placeholder = "Amount", onSave }) => <Line inputMode="decimal" label={label} placeholder={placeholder} value={value ? gbp(value, value % 1 ? 2 : 0) : ""} onSave={(v) => { const n = num(v); if (n != null) onSave(n); }} />;

function about(x, cards) {
  if (x.kind === "move") {
    const from = cards.find((c) => c.id === x.from)?.name;
    return from ? `${x.amount ? gbp(x.amount) : "Everything"} on ${from} moves in ${month(x.ym)}. ${x.fee ?? 0}% fee, 0% for ${x.months ?? 0} months, ${gbp(x.pay ?? 0)} a month` : "Choose which card it takes over";
  }
  if (!x.amount) return "Add an amount";
  return x.kind === "once" ? `${gbp(x.amount)} in ${month(x.ym)}` : `${gbp(x.amount)} a month from ${month(x.ym)}`;
}

function Form({ x, cards, today, done }) {
  const now = today.slice(0, 7);
  const start = x.ym < now ? x.ym : now;
  const months = Array.from({ length: 25 }, (_, i) => addMonths(start, i)).filter((ym) => ym <= (now < "2027-01" ? "2027-12" : `${now.slice(0, 4)}-12`) || ym === x.ym);
  const set = (k) => (v) => edit(x.id, (y) => { y[k] = v; });
  const whole = (k, label, max) => <Line inputMode="decimal" label={label} value={String(x[k] ?? 0)} onSave={(v) => { const n = num(v.replace("%", "")); if (n != null && n <= max) set(k)(n); }} />;
  return (
    <div className="card-form if-form">
      <label>Name<Line label="Name" value={x.name} onSave={set("name")} /></label>
      {x.kind === "move" ? <>
        <label>Takes over<select value={x.from ?? ""} onChange={(e) => set("from")(e.target.value)}>{!cards.some((c) => c.id === x.from) && <option value="">Choose a card</option>}{cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>How much<Money label="How much to move" placeholder="Everything" value={x.amount} onSave={set("amount")} /></label>
        <label>Transfer fee, %{whole("fee", "Transfer fee, percent", 20)}</label>
        <label>Months at 0%{whole("months", "Months at 0%", 60)}</label>
        <label>Rate after, %{whole("apr", "Rate after 0% ends, percent", 199)}</label>
        <label>Pay each month<Money label="Pay each month" value={x.pay} onSave={set("pay")} /></label>
      </> : <label>{x.kind === "once" ? "Amount" : "Extra a month"}<Money label={x.kind === "once" ? "Amount" : "Extra a month"} value={x.amount} onSave={set("amount")} /></label>}
      <label>{x.kind === "monthly" ? "From" : "When"}<select value={x.ym} onChange={(e) => set("ym")(e.target.value)}>{months.map((ym) => <option key={ym} value={ym}>{month(ym, { month: "long", year: "numeric" })}</option>)}</select></label>
      <div className="btns"><button type="button" className="btn" onClick={done}>Done</button>
        <button type="button" className="btn" onClick={() => { const at = (json("money").ifs ?? []).findIndex((y) => y.id === x.id); setIfs((l) => l.filter((y) => y.id !== x.id)); slip("What if deleted", () => setIfs((l) => l.toSpliced(at, 0, x))); }}>Delete</button></div>
    </div>
  );
}

const KINDS = [["once", "One-off payment"], ["monthly", "Extra each month"], ["move", "New 0% card"]];

/** Try a payment, a bit more each month or a new card, and see every card together at the end of each quarter. */
export function WhatIf({ today }) {
  const m = json("money");
  const cards = carried(m.cards);
  const ifs = m.ifs ?? [];
  const [open, setOpen] = useState(null);
  if (!cards.length) return null;
  const c = compare(m.cards, ifs, m.aims, today);
  const last = c.rows.at(-1);
  if (!last) return null;
  const on = ifs.some((x) => x.on);
  const saved = Math.round(c.plainCost - c.cost);
  const add = (kind, name) => {
    const id = newId();
    const from = [...cards].sort((a, b) => (a.promoEnds ?? "9").localeCompare(b.promoEnds ?? "9"))[0].id;
    const first = addMonths(today.slice(0, 7), 1);
    setIfs((l) => [...l, { id, kind, name, on: true, ym: first <= c.end ? first : c.end, ...(kind === "move" && { from, fee: 3, months: 18, apr: 24.9, pay: 100 }) }]);
    setOpen(id);
  };
  return (
    <section className="what-if">
      <h2>What if?</h2>
      <p className="small">Switch on what might happen. Extra money goes to the card that costs you most.</p>
      <ul className="ifs">{ifs.map((x) => (
        <li key={x.id}>
          <div className="if-row">
            <label><input type="checkbox" checked={!!x.on} onChange={(e) => edit(x.id, (y) => { y.on = e.target.checked; })} /><span><b>{x.name}</b><small>{about(x, cards)}</small></span></label>
            <button type="button" className="link small" aria-expanded={open === x.id} aria-label={`${open === x.id ? "Close" : "Change"} ${x.name}`} onClick={() => setOpen(open === x.id ? null : x.id)}>{open === x.id ? "Close" : "Change"}</button>
          </div>
          {x.on && x.kind !== "monthly" && x.ym < today.slice(0, 7) && <p className="small late">{month(x.ym)} has passed. Switch this off once your balances include it.</p>}
          {open === x.id && <Form x={x} cards={cards} today={today} done={() => setOpen(null)} />}
        </li>))}</ul>
      <div className="chips">{KINDS.map(([k, n]) => <button type="button" className="chip" key={k} onClick={() => add(k, n)}>Add {n[0].toLowerCase() + n.slice(1)}</button>)}</div>
      <p className="verdict" aria-live="polite">{on ? <>At the end of {month(last.ym)} you’d owe <b>{gbp(last.mine)}</b> instead of <b>{gbp(last.plain)}</b>. Interest and fees until then: <b>{gbp(c.cost)}</b>{saved > 0 ? `, ${gbp(saved)} less` : saved < 0 ? `, ${gbp(-saved)} more` : ""}.</>
        : <>If nothing changes, you’d owe <b>{gbp(last.plain)}</b> at the end of {month(last.ym)}, after about <b>{gbp(c.plainCost)}</b> interest.</>}</p>
      <table className="spend aims"><thead><tr><th>End of</th><th>No change</th>{on && <th>With these</th>}<th>Target</th></tr></thead><tbody>
        {c.rows.map((r) => { const now = on ? r.mine : r.plain; const gap = Math.round(now - r.aim); return (
          <tr key={r.ym}><td>{month(r.ym)}</td><td>{gbp(r.plain)}</td>{on && <td><b>{gbp(r.mine)}</b></td>}
            <td><Line className="amount" inputMode="decimal" label={`Most to owe at the end of ${month(r.ym)}`} placeholder="Set" value={r.aim == null ? "" : gbp(r.aim)} onSave={(v) => { const n = num(v); if (n != null) setJson("money", (d) => { (d.aims ??= {})[r.ym] = n; return d; }); }} />
              {r.aim != null && <span className="small gap-word">{gap > 0 ? <b className="over">{gbp(gap)} to find</b> : "On track"}</span>}</td></tr>); })}
      </tbody></table>
      <p className="small">An estimate for {cards.map((x) => x.name).join(", ").replace(/, ([^,]*)$/, " and $1")}, with no new spending on them and the payments you’ve set above. Cards you pay in full each month are left out.</p>
    </section>
  );
}
