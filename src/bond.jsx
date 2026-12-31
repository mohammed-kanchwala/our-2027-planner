import { useState } from "react";
import { json, list } from "./store.js";
import { FILES, canBuy, fromBond, leftToSpend } from "./lib/bond.mjs";
import { gbp, num } from "./lib/money.mjs";
import { daysBetween, fmt, isIso, isoDay } from "./lib/dates.mjs";
import { Icon } from "./bits.jsx";
import { labels, pounds, purchases } from "./pages/Purchases.jsx";

export const TRACKED = "2027-01"; // the limits start here
const months = () => list("bond/").filter((p) => FILES.test(p)).map((p) => json(p.slice(0, -5)));
/** True once Bond has sent a first purchase. Until then the planner says nothing about it. */
export const bondOn = () => months().some((f) => fromBond(f).length);
export const fromBondAll = () => { const { spending } = json("money"); return months().flatMap((f) => fromBond(f, spending)); };
/** Everything bought: added here by hand, and sent from Bond. */
export const bought = () => [...purchases(), ...fromBondAll()];
const heard = () => months().map((f) => new Date(f?.updated ?? NaN)).filter((d) => !Number.isNaN(+d)).sort((a, b) => a - b).at(-1);

/** This month's figures, or null until Bond has sent something. */
export function useLeft(today) {
  if (today.slice(0, 7) < TRACKED || !bondOn()) return null;
  const m = json("money");
  return leftToSpend(m.spending, m.budgets, bought(), today);
}

/** The answer for one price and type, in words. */
export function Verdict({ l, price, k }) {
  const { answer, after, typeAfter } = canBuy(l, price, k);
  const name = labels()[k];
  if (answer === "yes") return <><b>Yes, it fits.</b> You’d have {pounds(typeAfter)} left for {name}, and {pounds(after)} in all.</>;
  if (answer === "type") return <><b>Only if you spend less elsewhere.</b> It’s {pounds(-typeAfter)} more than you have left for {name}. You’d have {pounds(after)} left for everything else this month.</>;
  return <><b>Not this month.</b> It’s {pounds(-after)} more than you have left in all. Your limits start again on {fmt(l.next, { day: "numeric", month: "long" })}.</>;
}

function Buy({ l, go }) {
  const names = labels();
  const [price, setPrice] = useState("");
  const [k, setK] = useState(l.rows.some((r) => r.k === "shopping") ? "shopping" : l.rows[0].k);
  const n = num(price);
  return (
    <div className="can-buy">
      <h3>Can I buy it?</h3>
      <div className="facts">
        <label><span>Price</span><input inputMode="decimal" autoComplete="off" placeholder="£" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label><span>Type</span><select value={k} onChange={(e) => setK(e.target.value)}>{l.rows.map((r) => <option key={r.k} value={r.k}>{names[r.k]}</option>)}</select></label>
      </div>
      <p role="status" className="says">{n ? <Verdict l={l} price={n} k={k} /> : "Type a price to check it."}</p>
      <button type="button" className="text-btn" onClick={() => go("wishes")}><Icon name="star" />Open my wish list</button>
    </div>
  );
}

export function LeftToSpend({ today, go }) {
  const [open, setOpen] = useState(false);
  const l = useLeft(today);
  if (!l) return null;
  const names = labels();
  const last = heard();
  const quiet = last ? daysBetween(isoDay(last), today) : null;
  return (
    <section className="left-to-spend">
      <button type="button" className="left-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><strong className={l.left < 0 ? "over" : ""}>{gbp(Math.floor(Math.abs(l.left)))}</strong> {l.left < 0 ? "over your limits this month" : "left to spend this month"}</span>
        <small>{l.left > 0 ? `About ${gbp(Math.floor(l.perDay))} a day until the end of ${fmt(today, { month: "long" })}` : `Your limits start again on ${fmt(l.next, { day: "numeric", month: "long" })}`}</small>
        <Icon name="right" />
      </button>
      {quiet > 3 && <p className="small">Nothing new from Bond since {fmt(isoDay(last), { day: "numeric", month: "long" })}, so this may be too high.</p>}
      {open && <>
        <Buy l={l} go={go} />
        <table className="spend"><thead><tr><th>Type</th><th>Left</th></tr></thead><tbody>
          {l.rows.map((r) => <tr key={r.k}><td>{names[r.k]}<span className="track"><i style={{ width: `${Math.min(1, Math.max(0, r.left) / r.limit) * 100}%` }} /></span></td><td>{r.left < 0 ? <b className="over">{pounds(-r.left)} over</b> : pounds(r.left)}<span className="small gap-word">of {gbp(r.limit)}</span></td></tr>)}
        </tbody></table>
        {l.unsorted > 0 && <p className="small">{pounds(l.unsorted)} isn’t sorted into a type yet, so it only comes off the total. Give it a category in Bond.</p>}
        {l.outside.length > 0 && <p className="small">Not in this, because they have no limit: {l.outside.map((x) => `${names[x.k]} ${pounds(x.spent)}`).join(", ")}.</p>}
        <p className="small">Counts the purchases you’ve added against your limits. It isn’t your bank balance.</p>
      </>}
    </section>
  );
}

/** The newest purchases Bond has sent, on the Money page. They can only be changed in Bond. */
export function FromBond() {
  const [all, setAll] = useState(false);
  if (!bondOn()) return null;
  const names = labels();
  const l = fromBondAll().filter((e) => isIso(e.on)).sort((a, b) => b.on.localeCompare(a.on));
  return (
    <>
      <h2>From Bond<small>{l.length}</small></h2>
      <ul className="buys">{(all ? l : l.slice(0, 5)).map((e) => <li key={e.id}><div className="bought"><span>{e.what}</span><b>{pounds(e.amount)}</b><small>{[fmt(e.on, { weekday: "short", day: "numeric", month: "short" }), names[e.type] ?? "Not sorted", e.bond || (e.paid === "cash" ? "Cash" : "Card")].join(", ")}</small></div></li>)}</ul>
      {l.length > 5 && <button type="button" className="text-btn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${l.length}`}</button>}
      <p className="small">To change one, change it in Bond.</p>
    </>
  );
}
