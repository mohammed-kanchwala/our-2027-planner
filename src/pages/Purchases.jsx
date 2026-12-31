import { useRef, useState } from "react";
import { json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { fmt, isIso } from "../lib/dates.mjs";
import { TYPES, gbp, guessType, num } from "../lib/money.mjs";
import { Icon, slip } from "../bits.jsx";

const PAID = [["cash", "Cash"], ["card", "Card"], ["voucher", "Voucher"]];
const HINT = {
  cash: "Added to your totals. Statements only show the cash you took out.",
  card: "Or straight from the bank. Explains a payment. It isn’t added again once the month’s statement is in.",
  voucher: "Says what a voucher bought. The voucher itself is already on your statement.",
};
export const pounds = (n) => gbp(n, n % 1 ? 2 : 0);
export const purchases = () => json("money").log ?? [];
export const labels = () => json("money").spending?.labels ?? TYPES;
const setLog = (fn) => setJson("money", (d) => ({ ...d, log: fn(d.log ?? []) }));
const put = (e) => setLog((l) => (l.some((x) => x.id === e.id) ? l.map((x) => (x.id === e.id ? e : x)) : [...l, e]));
const drop = (id) => setLog((l) => l.filter((x) => x.id !== id));

/** One form for a new purchase, for changing one, and for answering what a payment was. */
function Form({ was, today, onDone }) {
  const log = purchases();
  const types = labels();
  const [v, setV] = useState(() => ({ amount: was ? String(was.amount) : "", what: was?.ask && was.type === "unknown" ? "" : was?.what ?? "", where: was?.where ?? "", type: was && was.type !== "unknown" ? was.type : "", paid: was?.paid ?? log.at(-1)?.paid ?? "cash", on: was?.on ?? today }));
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const first = useRef(null);
  const amount = num(v.amount);
  const type = v.type || guessType(log.filter((e) => e.id !== was?.id), v.what, v.where) || "unknown";
  const ready = amount > 0 && v.what.trim() && isIso(v.on);
  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    const { where: _, ...rest } = was ?? { id: newId() };
    const next = { ...rest, on: v.on, amount, what: v.what.trim(), ...(v.where.trim() && { where: v.where.trim() }), type, paid: v.paid, ...(was?.ask && { seen: was.seen ?? was.what }) }; // the statement's own words, to know it next time
    put(next);
    slip(was ? "Purchase saved" : `${pounds(amount)} added`, () => (was ? put(was) : drop(next.id)));
    if (was) return onDone();
    setV({ ...v, amount: "", what: "", where: "", type: "" });
    first.current?.focus();
  };
  const fixed = !!was?.ask; // the statement already says how much, when and how
  return (
    <form className="buy" onSubmit={save}>
      <div className="facts">
        {!fixed && <label><span>Amount</span><input ref={first} data-new={was ? undefined : ""} inputMode="decimal" autoComplete="off" placeholder="£" value={v.amount} onChange={set("amount")} /></label>}
        <label><span>What</span><input autoComplete="off" autoFocus={fixed} placeholder="Coffee, haircut, bus fare" value={v.what} onChange={set("what")} /></label>
        <label><span>Where</span><input autoComplete="off" list="buy-places" placeholder="Optional" value={v.where} onChange={set("where")} /></label>
        <label><span>Type</span><select value={type} onChange={set("type")}>{Object.entries(types).filter(([k]) => k !== "unknown").map(([k, n]) => <option key={k} value={k}>{n}</option>)}<option value="unknown">Not sure</option></select></label>
        {!fixed && <><div><span>Paid by</span><div className="chips" role="group" aria-label="Paid by">{PAID.map(([k, n]) => <button type="button" className="chip" key={k} aria-pressed={v.paid === k} onClick={() => setV({ ...v, paid: k })}>{n}</button>)}</div></div>
          <label><span>Date</span><input type="date" value={v.on} onChange={set("on")} /></label></>}
      </div>
      <datalist id="buy-places">{[...new Set(log.map((e) => e.where).filter(Boolean))].map((w) => <option key={w} value={w} />)}</datalist>
      <p className="small">{fixed ? `On your statement as ${was.seen ?? was.what}.` : HINT[v.paid]}</p>
      <div className="btns"><button className="btn main" disabled={!ready}>{was ? "Save" : "Add purchase"}</button>
        {was && !fixed && <button type="button" className="btn" onClick={() => { drop(was.id); slip("Purchase deleted", () => put(was)); }}>Delete</button>}
        <button type="button" className="btn" onClick={onDone}>{was ? "Cancel" : "Close"}</button></div>
    </form>
  );
}

function Row({ e, open, onOpen, today }) {
  const types = labels();
  const asks = e.ask && e.type === "unknown";
  const how = PAID.find(([k]) => k === e.paid)?.[1];
  return (
    <li>
      <button type="button" className="bought" aria-expanded={open} onClick={() => onOpen(open ? null : e.id)}>
        <span>{e.what}</span><b>{pounds(e.amount)}</b>
        <small>{[fmt(e.on, { weekday: "short", day: "numeric", month: "short" }), e.where, asks ? "What was this?" : types[e.type] ?? "Not sure", !asks && how].filter(Boolean).join(", ")}</small>
      </button>
      {open && <Form was={e} today={today} onDone={() => onOpen(null)} />}
    </li>
  );
}

const SHOWN = 5;
export function Purchases({ today, bond }) {
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  const log = [...purchases()].filter((e) => isIso(e.on)).sort((a, b) => b.on.localeCompare(a.on));
  const asks = log.filter((e) => e.ask && e.type === "unknown");
  const mine = log.filter((e) => !asks.includes(e));
  const row = (e) => <Row key={e.id} e={e} today={today} open={open === e.id} onOpen={setOpen} />;
  return (
    <>
      <h2>Small purchases</h2>
      {bond && <p className="small">Add new purchases in Bond, so none is counted twice.</p>}
      {bond ? null : adding ? <Form today={today} onDone={() => setAdding(false)} /> : <>
        {!log.length && <p className="empty">Cash, and anything a bank statement won’t explain. Add it here and it counts in your month.</p>}
        <button type="button" className="text-btn" onClick={() => setAdding(true)}><Icon name="plus" />Add a purchase</button></>}
      {asks.length > 0 && <><h2>What were these?<small>{asks.length} to answer</small></h2><ul className="buys">{asks.map(row)}</ul></>}
      {mine.length > 0 && <ul className="buys">{(all ? mine : mine.slice(0, SHOWN)).map(row)}</ul>}
      {mine.length > SHOWN && <button type="button" className="text-btn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${mine.length}`}</button>}
    </>
  );
}
