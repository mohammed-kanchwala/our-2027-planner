import { useState } from "react";
import { getSettings, getShared, json, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { daysBetween, fmt, isIso, isoDay } from "../lib/dates.mjs";
import { TYPES, gbp, num } from "../lib/money.mjs";
import { GROUPS, NEEDS, OURS, best, bought, cost, monthsOf, shopOf, together, waiting, webLink } from "../lib/wishes.mjs";
import { Icon, Line, Writing, slip } from "../bits.jsx";
import { Fact, useReveal } from "../facts.jsx";
import { Verdict, bondOn, useLeft } from "../bond.jsx";
import { pounds } from "./Purchases.jsx";

/* Your own wishes are in wishes.json. Shared ones travel with the joint goals in together.json, so nothing else can go with them. */
const ours = () => json("together").wishes ?? [];
const items = () => together(json("wishes").items, ours());
const change = (shared, fn) => (shared ? setJson("together", (d) => ({ ...d, wishes: fn(d.wishes ?? []) })) : setJson("wishes", (d) => ({ ...d, items: fn(d.items) })));
const isOurs = (id) => ours().some((x) => x.id === id);
const edit = (id, fn) => change(isOurs(id), (l) => { const w = l.find((x) => x.id === id); if (w) fn(w); return l; });
const take = (id) => { for (const s of [true, false]) if ((s ? ours() : json("wishes").items).some((x) => x.id === id)) change(s, (l) => l.filter((x) => x.id !== id)); };
const give = ({ shared, ...w }, to) => change(to, (l) => (l.some((x) => x.id === w.id) ? l : [...l, { ...w, ...(to && !w.by && { by: me()?.id }) }]));
const move = (w, to) => { take(w.id); give(w, to); };
const me = () => getSettings().me;
const sharing = () => !!(getSettings().together && me());
const who = (id) => json("together").people.find((p) => p.id === id)?.name;
const other = (id) => (id && id !== me()?.id ? who(id) : null);
/** The one you share with, by name when there's only one. */
const them = () => { const l = json("together").people.filter((p) => p.id !== me()?.id); return l.length === 1 ? l[0].name : ""; };
const put = (id, k) => (v) => edit(id, (w) => { if (v) w[k] = v; else delete w[k]; });
const day = (iso) => fmt(iso, { day: "numeric", month: "long" });
const since = (w, today) => { const n = isIso(w.added) ? daysBetween(w.added, today) : 0; return n < 1 ? "added today" : n === 1 ? "added yesterday" : `on the list for ${n} days`; };

function Row({ w, arg, go, today }) {
  const c = cost(w);
  const o = best(w);
  return (
    <li><button type="button" className="runs wish" aria-current={w.id === arg ? "true" : undefined} onClick={() => go("wishes", w.id)}>
      <span className="pen">{w.title}</span><b>{w.got ? (w.got.price ? pounds(w.got.price) : "") : c ? pounds(c) : "No price"}</b>
      <small>{[w.got ? `bought${other(w.got.by) ? ` by ${other(w.got.by)}` : ""} on ${day(w.got.on)}` : since(w, today), !w.got && w.shared && other(w.by) && `from ${other(w.by)}`, !w.shared && sharing() && "only you see it"].filter(Boolean).join(", ")}</small><small>{!w.got && (o ? `at ${o.shop}` : c ? "a guess" : "")}</small>
    </button></li>
  );
}

export function WishesLeft({ arg, go, today }) {
  const [old, setOld] = useState(false);
  const [secret, setSecret] = useState(false);
  const on = sharing();
  const s = getShared();
  const all = items();
  const done = bought(all);
  const lone = all.filter((w) => !w.shared && !w.got);
  const add = (title) => { const id = newId(); give({ id, title, added: isoDay() }, on && !secret); go("wishes", id); };
  const list = (l) => <ul className="run-list">{l.map((w) => <Row key={w.id} w={w} arg={arg} go={go} today={today} />)}</ul>;
  return (
    <>
      <h1>Wish list</h1>
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New wish" placeholder="Add something you want to buy" onSave={add} /></div>
      {on && <div className="chips" role="group" aria-label="Who sees what you add">{[[false, "On our list"], [true, "Only for me"]].map(([k, n]) => <button type="button" className="chip" key={n} aria-pressed={secret === k} onClick={() => setSecret(k)}>{n}</button>)}</div>}
      {on && s.state === "error" && <p className="error" role="alert">{s.message}</p>}
      {!all.length && <p className="empty">Put it here instead of buying it straight away. Come back later, decide if you need it, and compare prices.</p>}
      {GROUPS.map(([k, name]) => {
        const l = waiting(all, k);
        const sum = l.reduce((n, w) => n + (cost(w) ?? 0), 0);
        return l.length > 0 && <section key={k}><h2>{name}<small>{sum ? `${l.length}, ${gbp(sum)}` : l.length}</small></h2>{list(l)}</section>;
      })}
      {done.length > 0 && <button type="button" className="text-btn" aria-expanded={old} onClick={() => setOld(!old)}>{old ? "Hide what you bought" : `Show what you bought (${done.length})`}</button>}
      {old && list(done)}
      {!on && <button type="button" className="text-btn" onClick={() => go("together", "invite")}><Icon name="plus" />Share this list with someone</button>}
      {on && lone.length > 0 && !ours().length && <button type="button" className="text-btn" onClick={() => { const l = lone; l.forEach((w) => move(w, true)); slip("Now on your shared list", () => l.forEach((w) => move(w, false))); }}><Icon name="plus" />{lone.length === 1 ? "Share the one already here" : `Share the ${lone.length} already here`}</button>}
    </>
  );
}

export function WishesRight({ arg, go, today }) {
  const w = items().find((x) => x.id === arg);
  if (!w) return items().length ? <p className="empty">Choose something from the list to see its prices.</p> : null;
  return <Wish key={w.id} w={w} go={go} today={today} />;
}

/** Does it fit this month? Before Bond is connected there's no "left", so it's compared with the whole limit. */
function Fits({ w, today }) {
  const l = useLeft(today);
  const m = json("money");
  const price = cost(w);
  const limit = m.budgets?.[w.type];
  const name = (m.spending?.labels ?? TYPES)[w.type];
  if (!price) return <p className="small">Add a price to see if it fits your month.</p>;
  if (!limit) return null;
  if (l?.rows.some((r) => r.k === w.type)) return <p className="says"><Verdict l={l} price={price} k={w.type} /></p>;
  const n = monthsOf(price, limit);
  return <p className="says">{n ? <><b>More than a month’s money for {name}.</b> At {gbp(limit)} a month, it takes all of it for about {n} months.</> : <>It would use {pounds(price)} of your {gbp(limit)} a month for {name}.</>}</p>;
}

function Wish({ w, go, today }) {
  useReveal(w.id);
  const m = json("money");
  const names = m.spending?.labels ?? TYPES;
  const bin = () => { take(w.id); go("wishes"); slip(`${w.title} taken off the list`, () => { give(w, !!w.shared); go("wishes", w.id); }); };
  const theirs = other(w.got?.by);
  const got = () => { const price = cost(w); edit(w.id, (x) => { x.got = { on: isoDay(), ...(price && { price }), ...(w.shared && me() && { by: me().id }) }; }); slip("Marked as bought", () => edit(w.id, (x) => { delete x.got; })); };
  return (
    <>
      <Line className="note-title" value={w.title} label="What you want" onSave={(t) => edit(w.id, (x) => { x.title = t; })} />
      <div className="note-bar"><button type="button" className="text-btn to-list" onClick={() => go("wishes")}><Icon name="left" />Wish list</button></div>
      {w.got ? <>
        <p>Bought{theirs ? ` by ${theirs}` : ""} on {day(w.got.on)}{w.got.price ? ` for ${pounds(w.got.price)}` : ""}.{!theirs && ` Add the purchase ${bondOn() ? "in Bond" : "under Money"} too, so it counts in your month.`}</p>
        <button type="button" className="btn" onClick={() => edit(w.id, (x) => { delete x.got; })}>Put it back on the list</button>
      </> : <Fits w={w} today={today} />}
      <div className="facts">
        {!w.got && <div><span>{w.shared ? "Need it?" : "Do I need it?"}</span><div className="chips" role="group" aria-label="Do I need it?">{(w.shared ? OURS : NEEDS).map(([k, n]) => <button type="button" className="chip" key={k} aria-pressed={w.need === k} onClick={() => put(w.id, "need")(w.need === k ? "" : k)}>{n}</button>)}</div></div>}
        {sharing() && <div><span>Who sees it</span><div className="chips" role="group" aria-label="Who sees it">{[[true, them() ? `Me and ${them()}` : "All of us"], [false, "Only me"]].map(([k, n]) => <button type="button" className="chip" key={n} aria-pressed={!!w.shared === k} onClick={() => { if (!!w.shared !== k) move(w, k); }}>{n}</button>)}</div></div>}
        <Fact label={w.shared ? "Our guess" : "My guess"} inputMode="decimal" placeholder="£, roughly" value={w.price ? String(w.price) : ""} onSave={(t) => put(w.id, "price")(num(t))} />
        <label><span>Type</span><select value={w.type ?? ""} onChange={(e) => put(w.id, "type")(e.target.value)}><option value="">Choose</option>{Object.entries(names).filter(([k]) => k !== "unknown").map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      </div>
      <Offers w={w} />
      <Writing label={w.shared ? "Why we want it" : "Why I want it"} rows={2} value={w.note ?? ""} onChange={put(w.id, "note")} placeholder="Size, colour, what it replaces" />
      {!w.got && <div className="btns"><button type="button" className="btn main" onClick={got}>I bought it</button><button type="button" className="btn" onClick={bin}>I don’t need it</button></div>}
      {w.got && <button type="button" className="text-btn" onClick={bin}><Icon name="bin" />Delete</button>}
    </>
  );
}

function Offers({ w }) {
  const none = { shop: "", price: "", link: "" };
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState(none);
  const [bad, setBad] = useState("");
  const top = best(w);
  const set = (k) => (e) => { setBad(""); setV({ ...v, [k]: e.target.value }); };
  const save = (e) => {
    e.preventDefault();
    const price = num(v.price);
    const link = webLink(v.link);
    if (!price) return setBad("Add the price.");
    if (v.link.trim() && !link) return setBad("That link doesn’t look right. Copy it from the shop’s page.");
    const shop = v.shop.trim() || shopOf(link);
    if (!shop) return setBad("Add the shop’s name or a link.");
    edit(w.id, (x) => { (x.offers ??= []).push({ id: newId(), shop, price, ...(link && { link }), on: isoDay() }); });
    setV(none); setAdding(false);
  };
  const drop = (o) => { edit(w.id, (x) => { x.offers = x.offers.filter((y) => y.id !== o.id); }); slip("Price removed", () => edit(w.id, (x) => { if (!x.offers?.some((y) => y.id === o.id)) (x.offers ??= []).push(o); })); };
  return (
    <>
      <h2>Prices{w.offers?.length > 0 && <small>{w.offers.length}</small>}</h2>
      {w.offers?.length > 0 && <ul className="offers">{[...w.offers].sort((a, b) => a.price - b.price).map((o) => { const link = webLink(o.link); return (
        <li key={o.id}><span>{link ? <a href={link} target="_blank" rel="noreferrer">{o.shop}</a> : o.shop}<small>{o.id === top?.id && w.offers.length > 1 ? "Cheapest, " : ""}seen {day(o.on)}</small></span><b>{pounds(o.price)}</b>
          <button type="button" className="icon-btn" aria-label={`Remove the price at ${o.shop}`} onClick={() => drop(o)}><Icon name="x" /></button></li>); })}</ul>}
      {adding ? <form className="buy" onSubmit={save}>
        <div className="facts">
          <label><span>Price</span><input autoFocus inputMode="decimal" autoComplete="off" placeholder="£, with delivery" value={v.price} onChange={set("price")} /></label>
          <label><span>Shop</span><input autoComplete="off" value={v.shop} onChange={set("shop")} /></label>
          <label><span>Link</span><input inputMode="url" autoComplete="off" placeholder="Optional" value={v.link} onChange={set("link")} /></label>
        </div>
        {bad && <p className="error" role="alert">{bad}</p>}
        <div className="btns"><button className="btn main">Save price</button><button type="button" className="btn" onClick={() => { setAdding(false); setBad(""); }}>Cancel</button></div>
      </form> : <button type="button" className="text-btn" onClick={() => setAdding(true)}><Icon name="plus" />Add a price</button>}
    </>
  );
}
