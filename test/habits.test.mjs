import test from "node:test";
import assert from "node:assert/strict";
import { asked, bringBack, canTick, due, howOften, kept, offered, putAway, readHabit, setPlan, streak } from "../src/lib/habits.mjs";

const log = (id, ...days) => Object.fromEntries(days.map((d) => [d, { [id]: 1 }]));
const fri = { id: "f", days: [5], from: "2027-01-08" }; // 8 January 2027 is a Friday

test("a one-day-a-week habit can only be ticked on that day, before its start date too", () => {
  const can = (d, l = {}) => canTick(fri, l, d, "2027-01-17");
  assert.deepEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-09", "2027-01-10"].filter((d) => can(d)), []);
  assert.ok(can("2027-01-01") && can("2027-01-08") && can("2027-01-15"));
  assert.equal(canTick(fri, {}, "2027-01-22", "2027-01-17"), false, "not in the future");
  assert.ok(can("2027-01-05", log("f", "2027-01-05")), "an old stray tick can be taken off");
  assert.equal(due(fri, "2027-01-01"), false);
});

test("stray ticks add nothing to a streak", () => {
  assert.equal(streak(fri, log("f", "2027-01-08", "2027-01-12", "2027-01-15"), "2027-01-16"), 2);
  assert.equal(streak(fri, log("f", "2027-01-12"), "2027-01-16"), 0);
});

test("any-day habits: offered until done, asked for when there are no spare days, streak in weeks", () => {
  const h = { id: "s", days: [], times: 2, from: "2027-01-04" };
  assert.equal(asked(h, {}, "2027-01-08"), false);
  assert.equal(asked(h, {}, "2027-01-09"), true); // Saturday, two still to do
  assert.equal(asked(h, log("s", "2027-01-05"), "2027-01-09"), false);
  const done = log("s", "2027-01-05", "2027-01-06");
  assert.equal(offered(h, done, "2027-01-06"), true);
  assert.equal(offered(h, done, "2027-01-07"), false);
  assert.equal(streak(h, { ...done, ...log("s", "2027-01-11", "2027-01-17") }, "2027-01-19"), 2);
  assert.equal(streak(h, { ...done, ...log("s", "2027-01-11") }, "2027-01-19"), 0);
  assert.deepEqual(kept(h, { ...done, ...log("s", "2027-01-11", "2027-01-18") }, "2027-01-04", "2027-01-24", "2027-01-19"), { did: 4, of: 5 });
});

test("changing how often counts from this Monday and leaves earlier weeks alone", () => {
  const h = { id: "d", days: [], from: "2027-01-04" };
  const l = log("d", "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10", "2027-01-15");
  setPlan(h, { days: [5] }, "2027-01-14");
  setPlan(h, { days: [5, 6] }, "2027-01-14");
  setPlan(h, { days: [5] }, "2027-01-15");
  assert.equal(h.was.length, 1);
  assert.equal(canTick(h, {}, "2027-01-12", "2027-01-15"), false);
  assert.equal(canTick(h, {}, "2027-01-05", "2027-01-15"), true);
  assert.equal(streak(h, l, "2027-01-16"), 8);
  const fresh = { id: "n", days: [], from: "2027-01-14" };
  setPlan(fresh, { days: [], times: 3 }, "2027-01-15");
  assert.deepEqual(fresh, { id: "n", days: [], times: 3, from: "2027-01-14" });
});

test("time put away is rest", () => {
  const h = { id: "p", days: [], from: "2027-01-04" };
  putAway(h, "2027-01-06");
  bringBack(h, "2027-01-20");
  const l = log("p", "2027-01-04", "2027-01-05", "2027-01-20");
  assert.equal(streak(h, l, "2027-01-20"), 3);
  assert.deepEqual(kept(h, l, "2027-01-04", "2027-01-20", "2027-01-20"), { did: 3, of: 3 });
  const old = { id: "o", days: [], archived: true };
  bringBack(old, "2027-01-20");
  assert.deepEqual(old, { id: "o", days: [] });
});

test("reads how often from what was typed", () => {
  const is = (t, name, days, times) => assert.deepEqual(readHabit(t), { name, ...(days && { days }), ...(times && { times }) }, t);
  is("Call Mum every Friday", "Call Mum", [5]);
  is("Fast on Mondays and Thursdays", "Fast", [1, 4]);
  is("Swim every tue, thu & sat", "Swim", [2, 4, 6]);
  is("Stretch 3 times a week", "Stretch", [], 3);
  is("Clean the car once a week", "Clean the car", [], 1);
  is("Run 2x a week", "Run", [], 2);
  is("Floss daily", "Floss", []);
  is("Plan the day every weekday", "Plan the day", [1, 2, 3, 4, 5]);
  is("Plan my weekend", "Plan my weekend");
  is("Drink water", "Drink water");
  is("every day", "every day");
});

test("says how often in words", () => {
  assert.deepEqual([{ days: [] }, { days: [5] }, { days: [1, 4] }, { days: [1, 3, 5] }, { days: [6, 7] }, { times: 1 }, { times: 3 }].map(howOften),
    ["Every day", "Fridays", "Mondays and Thursdays", "Mon, Wed and Fri", "Weekends", "Once a week, any day", "3 times a week, any days"]);
});
