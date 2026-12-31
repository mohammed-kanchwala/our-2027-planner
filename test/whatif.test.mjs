import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/lib/money.mjs";
import { carried, compare, simulate } from "../src/lib/whatif.mjs";

// Every figure here is made up.
const card = (id, balance, more = {}) => ({ id, name: id, apr: 20, payDay: 10, history: [{ id: "2026-12-20", balance }], ...more });
const A = card("a", 5000, { promoEnds: "2027-03-15", plan: 200 });
const B = card("b", 1000, { promoEnds: "2028-01-15", plan: 100 });
const today = "2026-12-28";
const at = (l, ym) => l.find((p) => p.ym === ym);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test("with nothing switched on it agrees with each card's own plan", () => {
  const l = simulate([A, B], [{ id: "x", kind: "once", on: false, ym: "2027-01", amount: 999 }], today);
  for (const ym of ["2027-01", "2027-04", "2027-12"]) near(at(l, ym).total, [A, B].reduce((n, c) => { const p = project(c, c.history[0].balance, c.plan, today).points; return n + (p.find((q) => q.ym === ym) ?? p.at(-1)).balance; }, 0));
  assert.equal(at(l, "2027-03").cost, 0); assert.ok(at(l, "2027-04").cost > 0);
});
test("loans and cards paid in full stay out", () => {
  assert.deepEqual(carried([A, card("c", 50, { full: true }), card("d", 900, { loan: true }), card("e", 0), { id: "f", name: "New", apr: 20, history: [] }]).map((c) => c.id), ["a"]);
});
test("extra money goes to the offer that ends soonest, then rolls on to the next card", () => {
  const l = simulate([A, B], [{ id: "x", kind: "once", on: true, ym: "2027-01", amount: 5300 }], today);
  near(at(l, "2027-01").total, 400); // 4800 clears A, and 500 comes off B's 900
  const m = simulate([A, B], [{ id: "x", kind: "monthly", on: true, ym: "2027-02", amount: 50 }], today);
  near(at(m, "2027-01").total, 5700); near(at(m, "2027-03").total, 5000);
});
test("once interest starts, extra money goes to the card that charges it", () => {
  const free = card("free", 1000, { promoEnds: "2027-02-01", plan: 100 });
  const dear = card("dear", 1000, { apr: 30, plan: 100 });
  const [with1, without] = [simulate([free, dear], [{ id: "x", kind: "once", on: true, ym: "2027-01", amount: 500 }], today, "2027-02"), simulate([free, dear], [], today, "2027-02")];
  near(at(without, "2027-02").cost - at(with1, "2027-02").cost, 500 * (1.3 ** (1 / 12) - 1));
});
test("one dated in the past counts straight away, and only once", () => {
  near(at(simulate([A], [{ id: "x", kind: "once", on: true, ym: "2026-11", amount: 100 }], today), "2027-02").total, 4500);
});
test("a new 0% card takes the balance and its fee, and stops the interest", () => {
  const move = { id: "m", kind: "move", on: true, ym: "2027-03", from: "a", fee: 3, months: 12, apr: 25, pay: 300 };
  const l = simulate([A], [move], today);
  near(at(l, "2027-03").total, 4400 * 1.03); near(at(l, "2027-03").cost, 132);
  near(at(l, "2027-12").total, 4400 * 1.03 - 9 * 300); near(at(l, "2027-12").cost, 132);
  const part = simulate([A], [{ ...move, amount: 1000 }], today);
  near(at(part, "2027-03").total, 4430); assert.ok(at(part, "2027-12").cost > 30);
  const short = simulate([A], [{ ...move, months: 2 }], today);
  near(at(short, "2027-05").cost, 132); assert.ok(at(short, "2027-06").cost > 132);
  near(at(simulate([A], [{ ...move, from: "gone" }], today), "2027-12").total, at(simulate([A], [], today), "2027-12").total);
});
test("quarters still to come are set against their targets", () => {
  const c = compare([A, B], [{ id: "x", kind: "once", on: true, ym: "2027-01", amount: 1000 }], { "2027-03": 4100, "2027-06": 10 }, today);
  assert.deepEqual(c.rows.map((r) => [r.ym, r.met]), [["2027-03", true], ["2027-06", false], ["2027-09", null], ["2027-12", null]]);
  near(c.rows[0].plain - c.rows[0].mine, 1000); assert.ok(c.cost < c.plainCost);
  assert.deepEqual(compare([A], [], undefined, "2027-06-30").rows.map((r) => r.ym), ["2027-09", "2027-12"]);
  assert.deepEqual(compare([A], [], {}, "2027-12-05").rows, []);
  assert.equal(compare([], [], {}, today).rows[0].mine, 0);
});
