import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISES, MUSCLES, FRONT, BACK } from "../src/lib/exercises.mjs";
import { PLANS, slug, known, sessionFor, lastTime, best, suggest, weekStats, weeksRunning, showSets, addSet, editDay, lifts, gymHabit, number, effort } from "../src/lib/gym.mjs";
import { mergeFile, buildJson } from "../src/lib/merge.mjs";
import { MANAGED } from "../src/lib/github.mjs";

const set = (w, r) => ({ id: `${w}-${r}-${Math.random()}`, w, r });
const day = (name, ...sets) => ({ ex: [{ id: slug(name), name, sets }], cardio: [] });

test("every planned exercise has form notes, and every muscle is on the body", () => {
  for (const p of Object.values(PLANS)) for (const s of p) for (const e of s.ex) assert.ok(known(e.id), e.name);
  for (const e of EXERCISES) for (const m of [...e.main, ...e.also]) assert.ok(MUSCLES[m] && (FRONT[m] || BACK[m]), `${e.name}: ${m}`);
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length);
  for (const s of PLANS.gym) assert.ok(["Legs", "Back", "Core"].every((g) => s.ex.some((e) => known(e.id).group === g)), s.name);
});

test("sessions run in order from Monday, so a missed day is done next", () => {
  const g = { days: {} };
  assert.equal(sessionFor(g, "2027-01-04").id, "a");
  assert.equal(sessionFor(g, "2027-01-06").id, "a", "Monday was missed");
  g.days["2027-01-04"] = day("Squat", set(20, 10));
  assert.equal(sessionFor(g, "2027-01-06").id, "b");
  assert.equal(sessionFor(g, "2027-01-04").id, "a");
  assert.equal(sessionFor(g, "2027-01-11").id, "a", "a new week starts again");
  g.days["2027-01-05"] = { ex: [], cardio: [{ id: "c", type: "Run", min: 20, km: 2 }] };
  assert.equal(sessionFor(g, "2027-01-06").id, "b", "cardio alone doesn't use up a session");
  g.days["2027-01-06"] = { ...day("Squat", set(20, 10)), session: "c" };
  assert.equal(sessionFor(g, "2027-01-06").id, "c", "a session you chose stays");
});

test("last time, heaviest and the next set offered", () => {
  const g = { days: { "2026-11-18": day("Push ups", set(0, 10)), "2026-12-01": day("Bench Press", set(15, 8), set(12.5, 10)), "2026-12-07": day("Bench Press", set(10, 12), set(10, 11)) } };
  assert.equal(lastTime(g, "bench-press", "2027-01-04").iso, "2026-12-07");
  assert.equal(lastTime(g, "bench-press", "2026-12-01"), null);
  assert.equal(best(g, "bench-press", "2027-01-04"), 15);
  assert.equal(suggest(g, "bench-press", "2027-01-04").r, 12);
  addSet(g, "2027-01-04", { name: "Bench Press", w: 17.5, r: 6, session: "a" }, "n1");
  assert.equal(suggest(g, "bench-press", "2027-01-04").w, 17.5);
  assert.equal(best(g, "bench-press", "2027-01-04"), 15, "today doesn't count against itself");
  assert.equal(slug("Push ups"), slug("Push-ups"));
  assert.deepEqual(lifts(g).map((l) => [l.id, l.first, l.last, l.best]), [["bench-press", 15, 17.5, 17.5]]);
  assert.equal(showSets("bench-press", g.days["2026-12-01"].ex[0].sets), "15 kg × 8; 12.5 kg × 10");
  assert.equal(showSets("plank", [set(0, 30), set(0, 60)]), "30, 60 sec");
  editDay(g, "2027-01-04", (d) => { d.ex[0].sets = []; });
  assert.ok(!("2027-01-04" in g.days), "an empty day is forgotten");
});

test("weeks, minutes and muscle groups add up", () => {
  const g = { days: {} };
  for (const d of ["2027-01-04", "2027-01-06", "2027-01-08", "2027-01-11"]) g.days[d] = { ...day("Squat", set(20, 10), set(20, 10)), cardio: [{ id: "c", type: "Run", min: 20, km: 2 }] };
  const w = weekStats(g, "2027-01-10");
  assert.deepEqual([w.workouts, w.mins, w.groups.Legs, w.groups.Chest], [3, 60, 6, 0]);
  assert.equal(weeksRunning(g, "2027-01-12", 3), 1, "this week isn't over, so it doesn't break the run");
  assert.equal(weeksRunning(g, "2027-01-19", 3), 0);
  assert.deepEqual([effort(g, "2027-01-04"), effort(g, "2027-01-05")], [2, 0]);
  assert.deepEqual([number("12,5"), number(""), number("abc")], [12.5, null, null]);
});

test("sets logged on two devices at once are all kept", () => {
  const start = { days: { "2027-01-04": day("Squat", { id: "s1", w: 20, r: 10 }) } };
  const [mine, theirs] = [structuredClone(start), structuredClone(start)];
  addSet(mine, "2027-01-04", { name: "Squat", w: 22.5, r: 8 }, "s2");
  addSet(theirs, "2027-01-04", { name: "squat", w: 25, r: 6 }, "s3");
  addSet(theirs, "2027-01-04", { name: "Plank", w: 0, r: 45 }, "s4");
  const out = JSON.parse(mergeFile("gym.json", buildJson(start), buildJson(mine), buildJson(theirs)));
  assert.deepEqual(out.days["2027-01-04"].ex.map((e) => [e.id, e.sets.map((s) => s.id).sort()]), [["squat", ["s1", "s2", "s3"]], ["plank", ["s4"]]]);
  assert.ok(MANAGED.test("gym.json") && !MANAGED.test("notes.json"));
});

test("finds the habit a workout ticks", () => {
  assert.equal(gymHabit([{ id: "x", name: "Walk" }, { id: "h-gym", name: "Gym, 1.5 hours" }]).id, "h-gym");
  assert.equal(gymHabit([{ id: "y", name: "Strength training" }]).id, "y");
  assert.equal(gymHabit([{ id: "h-gym", name: "Gym", archived: true }, { id: "z", name: "Giving" }]), undefined);
});
