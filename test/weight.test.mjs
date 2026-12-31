import test from "node:test";
import assert from "node:assert/strict";
import { aimOn, kilos, line, put, read, span, status, weighHabit } from "../src/lib/weight.mjs";
import { buildJson, mergeFile } from "../src/lib/merge.mjs";

// Every figure here is made up.
const w = (log, more) => read({ days: {}, weight: { start: { on: "2027-01-01", kg: 70 }, aims: [{ id: "2027-03-01", kg: 66 }, { id: "2027-01-11", kg: 69 }], log, ...more } });

test("a planner with no weights still opens", () => {
  assert.deepEqual(read({ days: {} }), { start: undefined, log: [], aims: [] });
  assert.equal(status(read({ days: {} }), "2027-01-01"), null); assert.equal(aimOn(read({ days: {} }), "2027-01-01"), null);
});
test("weights are read as typed, and nonsense is refused", () => {
  assert.equal(kilos("70.25 kg"), 70.3); assert.equal(kilos(" 70,4 "), 70.4);
  for (const v of ["", "x", "7", "900", "-70"]) assert.equal(kilos(v), null);
});
test("one weigh-in a day, and it can be taken out", () => {
  const g = { days: {} };
  put(g, "log", "2027-01-09", 69.5); put(g, "log", "2027-01-02", 70); put(g, "log", "2027-01-09", 69.4);
  assert.deepEqual(g.weight.log, [{ id: "2027-01-02", kg: 70 }, { id: "2027-01-09", kg: 69.4 }]);
  put(g, "log", "2027-01-02", null); assert.equal(g.weight.log.length, 1);
});
test("the target for a day lies on the line between targets", () => {
  const x = w([]);
  assert.deepEqual(line(x).map((p) => p.kg), [70, 69, 66]);
  assert.equal(aimOn(x, "2027-01-06"), 69.5); assert.equal(aimOn(x, "2027-01-11"), 69);
  assert.equal(aimOn(x, "2026-12-31"), null); assert.equal(aimOn(x, "2027-03-02"), null);
});
test("how it's going, for losing and for gaining", () => {
  const s = status(w([{ id: "2027-01-06", kg: 69.2 }]), "2027-01-06");
  assert.ok(Math.abs(s.behind + 0.3) < 1e-9); assert.ok(Math.abs(s.change + 0.8) < 1e-9);
  assert.equal(s.next.kg, 69); assert.equal(s.met, false); assert.ok(Math.abs(s.perWeek - 0.2) < 1e-9);
  assert.equal(status(w([{ id: "2027-01-06", kg: 69 }]), "2027-01-06").met, true);
  assert.equal(status(w([{ id: "2027-01-06", kg: 69 }]), "2027-04-01").next, undefined);
  assert.equal(status(w([{ id: "2027-01-06", kg: 69 }]), "2027-01-20").stale, true);
  const up = status(w([{ id: "2027-01-06", kg: 70.6 }], { aims: [{ id: "2027-01-11", kg: 71 }] }), "2027-01-06");
  assert.equal(up.met, false); assert.ok(up.behind < 0);
});
test("weigh-ins from two devices come together", () => {
  const f = (...log) => buildJson({ days: {}, weight: { log } });
  const [a, b, c] = [{ id: "2027-01-02", kg: 70 }, { id: "2027-01-09", kg: 69 }, { id: "2027-01-16", kg: 68 }];
  assert.deepEqual(JSON.parse(mergeFile("gym.json", f(a), f(a, b), f(a, c))).weight.log.map((x) => x.id).sort(), [a.id, b.id, c.id]);
});
test("the weigh-in habit is found, and a gym one isn't mistaken for it", () => {
  const h = (name, more) => ({ id: name, name, ...more });
  assert.equal(weighHabit([h("Lift weights"), h("Weigh myself")]).name, "Weigh myself");
  assert.equal(weighHabit([h("Lift weights"), h("Weigh in", { archived: "2027-01-01" })]), undefined);
});
test("the picture always has some width", () => assert.deepEqual(span(w([{ id: "2027-01-01", kg: 70 }], { aims: [] }), "2027-01-01"), ["2027-01-01", "2027-01-29"]));
test("the picture runs to the next target, then to the one after", () => {
  const x = w([{ id: "2027-01-02", kg: 70 }]);
  assert.deepEqual(span(x, "2027-01-20"), ["2027-01-01", "2027-03-01"]);
  assert.deepEqual(span(x, "2027-05-01"), ["2027-01-01", "2027-05-01"]);
});
