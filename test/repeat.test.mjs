import test from "node:test";
import assert from "node:assert/strict";
import { everyText, kind, makeEvery, nextDue, nextTask } from "../src/lib/repeat.mjs";
import { buildTasks, parseTasks } from "../src/lib/markdown.mjs";
import { mergeFile } from "../src/lib/merge.mjs";
import { localDay, messages } from "../reminders/due.mjs";

test("a repeating task moves to its next date", () => {
  assert.equal(nextDue("2027-01-05", "month", "2027-01-05"), "2027-02-05");
  assert.equal(nextDue("2027-01-05", "month", "2027-01-02"), "2027-02-05"); // done early
  assert.equal(nextDue("2027-01-05", "month", "2027-03-20"), "2027-04-05"); // months missed
  assert.equal(nextDue("2027-01-04", "week", "2027-01-04"), "2027-01-11");
  assert.equal(nextDue("2027-11-15", "3month", "2027-11-15"), "2028-02-15");
  assert.equal(nextDue("2028-02-29", "year-29", "2028-02-29"), "2029-02-28");
  assert.equal(nextDue(undefined, "month", "2027-01-05"), null);
  assert.equal(nextDue("2027-01-05", "nonsense", "2027-01-05"), null);
});
test("a bill due on the 31st goes back to the 31st after a short month", () => {
  const every = makeEvery("month", "2027-01-31");
  assert.equal(every, "month-31");
  assert.equal(nextDue("2027-01-31", every, "2027-01-31"), "2027-02-28");
  assert.equal(nextDue("2027-02-28", every, "2027-02-28"), "2027-03-31");
  assert.equal(makeEvery("month", "2027-01-12"), "month");
  assert.equal(kind(every), "month");
  assert.equal(everyText("3month-31"), "every 3 months");
});
test("the next task keeps its details and gets one id on every device", () => {
  const md = "# Tasks\n- [ ] Pay the bill  Due 2027-01-31 <!-- id:t-bill area:money goal:g step:s1 every:month-31 -->\n";
  const l = parseTasks(md);
  assert.equal(buildTasks(l), md);
  const n = nextTask({ ...l[1], done: true, on: "2027-01-30" }, "2027-01-30");
  assert.deepEqual(n, { id: "t-bill.20270228", title: "Pay the bill", done: false, due: "2027-02-28", area: "money", goal: "g", every: "month-31" });
  assert.equal(nextTask(n, "2027-02-28").id, "t-bill.20270331");
  const ticked = buildTasks([l[0], { ...l[1], done: true, on: "2027-01-30" }, n]);
  assert.equal(mergeFile("tasks.md", md, ticked, ticked.replace("on:2027-01-30", "on:2027-01-31")).match(/20270228/g).length, 1);
});
test("an amount in brackets stays with its own date", () => {
  assert.equal(nextTask({ id: "c", title: "Card: pay in full (£1,120.50)", due: "2027-01-05", every: "month" }, "2027-01-05").title, "Card: pay in full");
  assert.equal(nextTask({ id: "c", title: "Water: £20", due: "2027-01-05", every: "month" }, "2027-01-05").title, "Water: £20");
});
test("a bill keeps its reminders when an earlier one wasn't ticked off", () => {
  const md = "- [ ] Card (£12)  Due 2027-01-31 <!-- id:a every:month-31 -->\n- [ ] Bins  Due 2027-01-04 <!-- id:b every:week -->\n- [ ] Tax  Due 2027-01-15 <!-- id:c every:3month -->\n";
  assert.deepEqual(messages(md, "2027-02-28").map((m) => [m.title, m.body]), [["Due today", "Card\n2 older tasks are still open."], ["Due tomorrow", "Bins"]]);
  assert.match(messages(md, "2027-04-15")[0].body, /^Tax/);
  assert.equal(messages(md, "2027-02-15").some((m) => /Tax/.test(m.body)), false);
});
test("reminders cover today and tomorrow", () => {
  const md = "# Tasks\n- [ ] Pay rent  Due 2027-01-31 <!-- id:a area:money -->\n- [x] Paid  Due 2027-01-31 <!-- id:b -->\n- [ ] Bins  Due 2027-02-01\n- [ ] Call mum  Due 2027-02-01 <!-- id:c -->\n- [ ] Old  Due 2027-01-02\n- [ ] No date <!-- id:d -->\n- [ ] Later  Due 2027-02-02\n";
  assert.deepEqual(messages(md, "2027-01-31"), [
    { title: "Due today", body: "Pay rent\n1 older task is still open.", tag: "today-2027-01-31" },
    { title: "2 tasks due tomorrow", body: "• Bins\n• Call mum", tag: "tomorrow-2027-01-31" }]);
  assert.deepEqual(messages(md, "2027-03-01"), []);
  assert.match(messages("- [ ] x  Due 2027-01-01\n".repeat(8), "2027-01-01")[0].body, /and 2 more$/);
  assert.equal(localDay(new Date("2027-06-30T23:30:00Z")), "2027-07-01");
});
