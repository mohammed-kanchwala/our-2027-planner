import { addMonths, isoDay } from "./dates.mjs";
export const gbp = (n, dp = 0) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: dp, maximumFractionDigits: dp });
export const num = (s) => { const n = parseFloat(String(s).replace(/[£,\s]/g, "")); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };
export const latest = (card) => [...(card.history ?? [])].sort((a, b) => a.id.localeCompare(b.id)).at(-1);
export const minimum = (card, balance) => Math.min(balance, Math.max(card.minFloor ?? 5, balance * (card.minRate ?? 0.025)));
/** The slowest loan payment the slider offers: about five years' worth, so small loans can have small payments. */
export const slowest = (balance) => Math.min(100, Math.ceil(balance), Math.max(5, Math.ceil(balance / 60)));
export const monthlyRate = (apr) => (1 + apr / 100) ** (1 / 12) - 1;

/** Month by month: interest (once any 0% offer has ended), then one payment. Estimate only. */
export function project(card, balance, payment, today = isoDay(), max = 120) {
  const points = [{ ym: today.slice(0, 7), balance, interest: 0 }];
  let interest = 0;
  let ym = today.slice(0, 7);
  while (balance > 0.005 && points.length <= max) {
    ym = addMonths(ym, 1);
    const payDay = `${ym}-${String(card.payDay ?? 14).padStart(2, "0")}`;
    const free = card.promoEnds && payDay <= card.promoEnds;
    const i = free ? 0 : balance * monthlyRate(card.apr);
    interest += i;
    balance += i;
    balance = Math.max(0, balance - (payment === "minimum" ? minimum(card, balance) : payment));
    points.push({ ym, balance, interest });
  }
  return { points, interest, cleared: balance <= 0.005 ? ym : null };
}
export function paymentsBefore(card, today = isoDay()) {
  if (!card.promoEnds) return 0;
  let n = 0;
  for (let ym = addMonths(today.slice(0, 7), 1); `${ym}-${String(card.payDay ?? 14).padStart(2, "0")}` <= card.promoEnds; ym = addMonths(ym, 1)) n++;
  return n;
}

/** Types to choose from until a planner has its own list. */
export const TYPES = { groceries: "Groceries", eating: "Eating out", shopping: "Shopping", transit: "Transport", fuel: "Fuel", home: "Home", bills: "Bills", unknown: "Not identified yet" };
const inMonth = (log, ym) => (log ?? []).filter((e) => e.on?.startsWith(ym) && e.amount > 0);
const pence = (n) => Math.round(n * 100) / 100;

/** Until a month's statements are in, every purchase you added counts. After that only cash does,
 *  because card payments and vouchers are already in the statement totals. */
export const counts = (e, spending) => e.paid === "cash" || !spending?.months?.[e.on.slice(0, 7)];

/** What a month came to by type: its statements, plus the purchases you added. A payment nobody
 *  recognised (`ask`) sits under unknown in the statements, and moves once it has a type. */
export function monthTotals(spending, log, ym) {
  const out = { ...spending?.months?.[ym] };
  const add = (k, n) => { out[k] = pence((out[k] ?? 0) + n); };
  for (const e of inMonth(log, ym)) {
    const type = e.type ?? "unknown";
    if (counts(e, spending)) add(type, e.amount);
    else if (e.ask && type !== "unknown") { add(type, e.amount); add("unknown", -e.amount); }
  }
  return out;
}

/** Where the money went over one or more months, biggest first. The same shop is one line, whatever was bought there. */
export function places(spending, log, yms) {
  const by = new Map();
  const add = (name, type, total, n) => {
    const key = name.trim().toLowerCase();
    const p = by.get(key) ?? { id: key, name: name.trim(), types: [], total: 0, n: 0 };
    p.total = pence(p.total + total); p.n += n;
    if (!p.types.includes(type)) p.types.push(type);
    by.set(key, p);
  };
  for (const ym of yms) {
    for (const p of spending?.places?.[ym] ?? []) add(p.name, p.type, p.total, p.n ?? 1);
    for (const e of inMonth(log, ym)) if (e.where && (counts(e, spending) || (e.ask && e.type !== "unknown"))) add(e.where, e.type ?? "unknown", e.amount, 1);
  }
  return [...by.values()].sort((a, b) => b.total - a.total);
}

/** Cash taken out of the bank, next to the cash purchases you added. */
export function cashCheck(spending, log, ym) {
  const out = spending?.cash?.[ym] ?? 0;
  const noted = pence(inMonth(log, ym).filter((e) => e.paid === "cash").reduce((n, e) => n + e.amount, 0));
  return { out, noted, missing: Math.max(0, pence(out - noted)) };
}

/** The type you gave the same thing, or the same place, last time. */
export function guessType(log, what, where) {
  const is = (a, b) => a && b && a.trim().toLowerCase() === b.trim().toLowerCase();
  const past = (log ?? []).filter((e) => e.type && e.type !== "unknown");
  return (past.findLast((e) => is(e.what, what)) ?? past.findLast((e) => is(e.where, where)))?.type;
}

/** One month's spending next to its limits. Anything without a limit is listed separately and never counts as over. */
export function monthCheck(spending, budgets = {}, ym, log = []) {
  budgets = spending?.limits?.[ym] ?? budgets; // a checked month keeps the limits it had
  const got = monthTotals(spending, log, ym);
  const all = Object.keys(spending?.labels ?? {}).map((k) => ({ k, spent: got[k] ?? 0, limit: budgets[k] }));
  const rows = all.filter((r) => r.limit != null).map((r) => ({ ...r, left: r.limit - r.spent })).sort((a, b) => b.limit - a.limit);
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0);
  return { rows, spent: sum("spent"), limit: sum("limit"), outside: all.filter((r) => r.limit == null && r.spent > 0.5).sort((a, b) => b.spent - a.spent) };
}
