import test from "node:test";
import assert from "node:assert/strict";
import { buildTasks, parseTasks } from "../src/lib/markdown.mjs";
import { nextTask } from "../src/lib/repeat.mjs";
import { addStep, steps, untick } from "../src/lib/notes.mjs";
import { mergeFile } from "../src/lib/merge.mjs";

test("a task remembers its note, whatever the name", () => {
  for (const note of ["Tasks/Book the trip", "Café, 50 & more (new)", "Work/a -- b's"]) {
    const md = buildTasks([{ id: "a", title: "Go", done: false, due: "2027-02-01", area: "family", note }]);
    assert.equal(md.trim().split("\n").length, 1);
    assert.deepEqual(parseTasks(md), [{ id: "a", title: "Go", done: false, due: "2027-02-01", area: "family", note }]);
    assert.equal(buildTasks(parseTasks(md)), md);
  }
  const old = "- [ ] Go  Due 2027-02-01 <!-- id:a area:family -->\n";
  assert.equal(buildTasks(parseTasks(old)), old);
  assert.equal(parseTasks("- [ ] Go <!-- id:a note:50%zz -->")[0].note, "50%zz");
});
test("the next one of a repeating task keeps the note", () => assert.equal(nextTask({ id: "a", title: "Go", due: "2027-02-01", every: "month", note: "Tasks/Go" }, "2027-02-01").note, "Tasks/Go"));
test("a note added on one device and a new date on another are both kept", () => {
  const l = (more, due = "2027-02-01") => `- [ ] Go  Due ${due} <!-- id:a${more} -->\n`;
  assert.deepEqual(parseTasks(mergeFile("tasks.md", l(""), l(" note:Tasks/Go"), l("", "2027-02-05")))[0], { id: "a", title: "Go", done: false, due: "2027-02-05", note: "Tasks/Go" });
});
test("steps are counted, added after the last one, and cleared", () => {
  assert.deepEqual(steps(null), { done: 0, total: 0 });
  assert.deepEqual(steps("Words\n- plain"), { done: 0, total: 0 });
  const t = "Intro\n\n- [x] One\n- [ ] Two\n\nThe end";
  assert.deepEqual(steps(t), { done: 1, total: 2 });
  assert.equal(addStep(t, "Three"), "Intro\n\n- [x] One\n- [ ] Two\n- [ ] Three\n\nThe end");
  assert.equal(addStep("", "One"), "- [ ] One\n"); assert.equal(addStep("Intro\n", "One"), "Intro\n\n- [ ] One\n");
  assert.equal(untick(t), "Intro\n\n- [ ] One\n- [ ] Two\n\nThe end");
});
