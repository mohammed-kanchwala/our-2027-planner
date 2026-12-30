import { addMonths, isoDay } from "./dates.mjs";
export const gbp = (n, dp = 0) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: dp, maximumFractionDigits: dp });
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

/** One month's spending next to its limits. Anything without a limit is listed separately and never counts as over. */
export function monthCheck(spending, budgets = {}, ym) {
  budgets = spending?.limits?.[ym] ?? budgets; // a checked month keeps the limits it had
  const got = spending?.months?.[ym] ?? {};
  const all = Object.keys(spending?.labels ?? {}).map((k) => ({ k, spent: got[k] ?? 0, limit: budgets[k] }));
  const rows = all.filter((r) => r.limit != null).map((r) => ({ ...r, left: r.limit - r.spent })).sort((a, b) => b.limit - a.limit);
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0);
  return { rows, spent: sum("spent"), limit: sum("limit"), outside: all.filter((r) => r.limit == null && r.spent > 0.5).sort((a, b) => b.spent - a.spent) };
}
