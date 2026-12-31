import test from "node:test";
import assert from "node:assert/strict";
import { FILES, canBuy, fromBond, leftToSpend, typeOf } from "../src/lib/bond.mjs";
import { monthTotals } from "../src/lib/money.mjs";
import { MANAGED } from "../src/lib/github.mjs";

const spending = { labels: { groceries: "Groceries", fuel: "Fuel", eating: "Eating out and other", transit: "Trains and parking", shopping: "Shopping", travel: "Trips", unknown: "Not identified yet" }, months: {}, places: { "2026-11": [{ name: "Corner Shop", type: "groceries", total: 9 }] } };
const budgets = { groceries: 100, shopping: 50, eating: 40 };
const buy = (id, amount, category, on = "2027-01-05", more = {}) => ({ id, on, amount, what: "Thing", category, account: "Card A", paid: "card", ...more });

test("Bond's files sync, and nothing beside them does", () => {
  for (const p of ["bond/2027-01.json"]) assert.ok(MANAGED.test(p) && FILES.test(p));
  for (const p of ["bond/x.json", "bond/2027-01.json.bak", "bond/../tasks.md", "x/bond/2027-01.json"]) assert.ok(!MANAGED.test(p));
});
test("Bond's categories find the planner's types", () => {
  const t = (c, w = "Thing") => typeOf(c, w, spending);
  assert.equal(t("Groceries"), "groceries"); assert.equal(t(" fuel "), "fuel"); assert.equal(t("Shopping"), "shopping");
  assert.equal(t("Food & Dining", "Lunch"), "eating"); assert.equal(t("Food & Dining", "Lidl"), "groceries");
  assert.equal(t("Food & Dining", "the corner shop, milk"), "groceries"); // known from a statement
  assert.equal(t("Transportation", "Bus"), "transit"); assert.equal(t("Transportation", "Petrol"), "fuel");
  assert.equal(t("Healthcare"), "unknown"); assert.equal(t(""), "unknown"); assert.equal(t("Bills & Utilities"), "unknown"); // no such type here
});
test("a broken file or purchase is left out, and a repeat counts once", () => {
  for (const f of [null, undefined, {}, { purchases: "x" }, { purchases: [null, 3] }]) assert.deepEqual(fromBond(f, spending), []);
  const l = fromBond({ purchases: [buy("a", 5, "Shopping"), buy("a", 5, "Shopping"), buy("b", "5", "Shopping"), buy("c", -3, "Shopping"), buy("d", 4, "Shopping", "2027-02-31"), buy("e", 2, null, "2027-01-02", { what: 7, account: 9 })] }, spending);
  assert.deepEqual(l.map((x) => x.id), ["a", "e"]);
  assert.equal(l[1].what, "Purchase");
});
test("what's left counts this month only, and unsorted purchases come off the total", () => {
  const log = fromBond({ purchases: [buy("a", 30.1, "Shopping"), buy("b", 10, "Healthcare"), buy("c", 99, "Shopping", "2026-12-31"), buy("d", 200, "Travel")] }, spending);
  const l = leftToSpend(spending, budgets, log, "2027-01-31");
  assert.equal(l.left, 149.9); assert.equal(l.unsorted, 10); assert.equal(l.days, 1); assert.equal(l.perDay, 149.9); assert.equal(l.next, "2027-02-01");
  assert.equal(l.rows.find((r) => r.k === "shopping").left, 19.9);
  assert.deepEqual(l.outside.map((x) => x.k), ["travel"]);
  assert.equal(leftToSpend(spending, {}, log, "2027-01-31"), null);
  assert.equal(leftToSpend(spending, budgets, log, "2027-12-31").next, "2028-01-01");
});
test("once the statement is in, card purchases from Bond aren't added again, but cash is", () => {
  const log = fromBond({ purchases: [buy("a", 30, "Shopping"), buy("b", 5, "Shopping", "2027-01-06", { paid: "cash" })] }, spending);
  assert.equal(monthTotals({ ...spending, months: { "2027-01": { shopping: 31 } } }, log, "2027-01").shopping, 36);
});
test("can I buy it: to the penny, for the type and for the month", () => {
  const l = leftToSpend(spending, budgets, fromBond({ purchases: [buy("a", 30, "Shopping"), buy("b", 90, "Groceries")] }, spending), "2027-01-10"); // 20 for shopping, 70 in all
  assert.deepEqual(canBuy(l, 20, "shopping"), { answer: "yes", after: 50, typeAfter: 0 });
  assert.equal(canBuy(l, 20.01, "shopping").answer, "type");
  assert.equal(canBuy(l, 70, "shopping").answer, "type");
  assert.equal(canBuy(l, 70.01, "shopping").answer, "no");
});
