import { addMonths, isoDay } from "./dates.mjs";
import { latest, minimum, monthlyRate } from "./money.mjs";

/* What ifs live in money.json, so they follow you between devices:
     ifs:  [{ id, kind, name, on, ym, amount, ... }]
       once     one payment of `amount` in month `ym`
       monthly  `amount` more every month from `ym`
       move     a new 0% card in `ym`: takes `amount` (or everything) off card `from`, adds `fee` %, is free for `months` months, then `apr` %, and gets `pay` a month
     aims: { "2027-06": 5000 }  the most you want to owe by the end of that month
   Cards paid off in full every month are left out, because they don't carry a balance. */
export const carried = (cards) => cards.filter((c) => !c.loan && !c.full && latest(c)?.balance > 0);
const dayIn = (c, ym) => `${ym}-${String(c.payDay ?? 14).padStart(2, "0")}`;
const isFree = (c, ym) => !!c.promoEnds && dayIn(c, ym) <= c.promoEnds;

/** Every card month by month, with the what ifs that are switched on. The same sums as one card's own plan. Estimate only. */
export function simulate(cards, ifs = [], today = isoDay(), end = "2027-12") {
  const l = carried(cards).map((c) => { const { balance } = latest(c); return { c, balance, pay: Math.max(Math.ceil(minimum(c, balance)), c.plan ?? 0) }; });
  const now = today.slice(0, 7);
  const first = addMonths(now, 1);
  let cost = 0;
  const sum = () => l.reduce((n, x) => n + x.balance, 0);
  const points = [{ ym: now, total: sum(), cost }];
  const live = ifs.filter((x) => x.on);
  for (let ym = first; ym <= end; ym = addMonths(ym, 1)) {
    const starts = (x) => x.ym === ym || (ym === first && x.ym < ym); // one dated in the past happens straight away
    for (const x of l) {
      const i = isFree(x.c, ym) ? 0 : x.balance * monthlyRate(x.c.apr);
      cost += i;
      x.balance = Math.max(0, x.balance + i - x.pay);
    }
    // Extra money goes to the card that costs most, then to the 0% offer that ends soonest, and rolls on once that's clear.
    let extra = live.reduce((n, x) => n + ((x.kind === "once" && starts(x)) || (x.kind === "monthly" && x.ym <= ym) ? x.amount ?? 0 : 0), 0);
    const rate = (x) => (isFree(x.c, ym) ? 0 : x.c.apr);
    for (const x of [...l].sort((a, b) => rate(b) - rate(a) || (a.c.promoEnds ?? "9").localeCompare(b.c.promoEnds ?? "9"))) {
      const n = Math.min(extra, x.balance);
      x.balance -= n;
      extra -= n;
    }
    for (const x of live) if (x.kind === "move" && starts(x)) {
      const from = l.find((y) => y.c.id === x.from);
      const n = Math.min(from?.balance ?? 0, x.amount || Infinity);
      if (!(n > 0)) continue;
      const fee = (n * (x.fee ?? 0)) / 100;
      cost += fee;
      from.balance -= n;
      l.push({ c: { id: x.id, apr: x.apr ?? 24.9, payDay: from.c.payDay, promoEnds: `${addMonths(ym, x.months ?? 0)}-31` }, balance: n + fee, pay: x.pay ?? 0 });
    }
    points.push({ ym, total: sum(), cost });
  }
  return points;
}

/** The end of each quarter still to come, with the what ifs off and on. */
export function compare(cards, ifs, aims = {}, today = isoDay()) {
  const year = today < "2027" ? "2027" : today.slice(0, 4);
  const [plain, mine] = [simulate(cards, [], today, `${year}-12`), simulate(cards, ifs, today, `${year}-12`)];
  const rows = ["03", "06", "09", "12"].map((m) => `${year}-${m}`).filter((ym) => ym > today.slice(0, 7)).map((ym) => {
    const at = (l) => l.find((p) => p.ym === ym).total;
    return { ym, plain: at(plain), mine: at(mine), aim: aims?.[ym], met: aims?.[ym] == null ? null : Math.round(at(mine)) <= aims[ym] };
  });
  return { rows, plainCost: plain.at(-1).cost, cost: mine.at(-1).cost, end: `${year}-12` };
}
