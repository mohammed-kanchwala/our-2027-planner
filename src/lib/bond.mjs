import { addMonths, daysBetween, isIso } from "./dates.mjs";
import { TYPES, monthCheck, monthTotals } from "./money.mjs";

/* Purchases sent from the Bond app, one file a month: bond/2027-01.json
     { "updated": "2027-01-05T18:40:00Z", "purchases": [{ "id", "on", "amount", "what", "category", "account", "paid" }] }
   Bond rewrites a month's file whenever a purchase in it changes. The planner only reads them, so the two never clash. */
export const FILES = /^bond\/(\d{4}-\d{2})\.json$/;

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const BUILT_IN = { shopping: "shopping", entertainment: "eating", "personal care": "eating", travel: "travel", "bills & utilities": "bills", subscriptions: "bills", fitness: "bills", "home & garden": "home" };
// Bond has one name for each of these pairs, but the planner has a limit for both. Words first, then the second type.
const PAIRS = {
  "food & dining": [/\b(grocer\w*|supermarket|tesco|asda|lidl|aldi|sainsbury'?s?|morrisons|iceland|co-?op|waitrose|m&s food|butcher\w*|halal meat)\b/i, "groceries", "eating"],
  transportation: [/\b(fuel|petrol|diesel|shell|esso|texaco|jet)\b|\bbp\b/i, "fuel", "transit"],
};
/** The planner's type for a Bond category: the same name, then the shop as your statements know it, then Bond's own list. */
export function typeOf(category, what, spending) {
  const labels = spending?.labels ?? TYPES;
  const c = (category ?? "").trim().toLowerCase();
  const own = Object.keys(labels).find((k) => k === c || same(labels[k], c));
  if (own) return own;
  let type = BUILT_IN[c];
  if (PAIRS[c]) {
    const [words, yes, no] = PAIRS[c];
    const shop = Object.values(spending?.places ?? {}).flat().findLast((p) => p.name?.trim().length > 2 && what.toLowerCase().includes(p.name.trim().toLowerCase()) && [yes, no].includes(p.type));
    type = shop?.type ?? (words.test(what) ? yes : no);
  }
  return type && type in labels ? type : "unknown";
}

/** One month's file as purchases like the ones added by hand. Anything that doesn't make sense is left out. */
export function fromBond(file, spending) {
  const seen = new Set();
  return (Array.isArray(file?.purchases) ? file.purchases : []).flatMap((p) => {
    if (!p || !isIso(p.on) || !(Number.isFinite(p.amount) && p.amount > 0) || typeof p.id !== "string" || seen.has(p.id)) return [];
    seen.add(p.id);
    const what = typeof p.what === "string" && p.what.trim() ? p.what.trim() : "Purchase";
    return [{ id: p.id, on: p.on, amount: Math.round(p.amount * 100) / 100, what, type: typeOf(typeof p.category === "string" ? p.category : "", what, spending), paid: p.paid === "cash" ? "cash" : "card", bond: typeof p.account === "string" ? p.account : "" }];
  });
}

/** What's left of this month's limits today. A purchase nobody has sorted comes off the total, so it never looks like more than it is. */
export function leftToSpend(spending, budgets, log, today) {
  const ym = today.slice(0, 7);
  const c = monthCheck(spending, budgets, ym, log);
  if (!c.limit) return null;
  const unsorted = Math.max(0, monthTotals(spending, log, ym).unknown ?? 0);
  const left = Math.round((c.limit - c.spent - unsorted) * 100) / 100;
  const next = `${addMonths(ym, 1)}-01`;
  const days = daysBetween(today, next);
  return { left, limit: c.limit, unsorted, days, next, perDay: left > 0 ? left / days : 0, rows: c.rows.map((r) => ({ ...r, left: Math.round(r.left * 100) / 100 })), outside: c.outside.filter((r) => r.k !== "unknown") };
}

/** Can I buy it? "yes", "type" when only that type's limit is too small, or "no" when the whole month is. */
export function canBuy(l, price, k) {
  const row = l.rows.find((r) => r.k === k);
  const after = Math.round((l.left - price) * 100) / 100;
  const typeAfter = Math.round(((row?.left ?? 0) - price) * 100) / 100;
  return { answer: after < 0 ? "no" : typeAfter < 0 ? "type" : "yes", after, typeAfter };
}
