import test from "node:test";
import assert from "node:assert/strict";
import { asked, cleared, dial, draftOf, due, gaps, inStage, mail, pictureOf, register, stageOf, step, steps, whole } from "../src/lib/clients.mjs";
import { mergeFile } from "../src/lib/merge.mjs";
import { MANAGED } from "../src/lib/github.mjs";

const D = "2027-03-01";
test("from the first ring to a client, with one chase", () => {
  const c = { id: "a", title: "Made-up Bakery" };
  assert.equal(stageOf(c), "ring");
  step(c, "out", D, "1"); assert.deepEqual([stageOf(c), c.next], ["ring", "2027-03-03"]);
  step(c, "yes", D, "2"); assert.deepEqual([c.stage, c.next], ["send", undefined]);
  step(c, "sent", D, "3"); assert.deepEqual([c.stage, c.next], ["wait", "2027-03-08"]);
  step(c, "chased", "2027-03-08", "4"); assert.equal(c.next, "2027-03-15");
  assert.ok(!steps(c).some((s) => s.id === "chased")); // never twice
  step(c, "chased", "2027-03-15", "5"); assert.equal(c.log.length, 4);
  step(c, "talk", D, "6"); step(c, "won", D, "7"); assert.deepEqual([c.stage, c.log.length], ["won", 6]);
});
test("someone who said no can’t be put back, someone who went quiet can", () => {
  const [a, b] = [{ id: "a" }, { id: "b", stage: "wait" }];
  step(a, "stop", D, "1"); step(b, "quiet", D, "1");
  assert.deepEqual([steps(a).length, steps(b).length], [0, 1]);
  step(b, "back", D, "2"); assert.equal(b.stage, "ring");
});
test("some start with an email, and a draft only opens in Gmail", () => {
  const c = { id: "a", first: "email" };
  assert.equal(stageOf(c), "email"); assert.deepEqual(steps(c).map((s) => s.id), ["sent", "stop"]);
  step(c, "sent", D, "1"); assert.deepEqual([c.stage, c.next], ["wait", "2027-03-08"]);
  step(c, "quiet", D, "2"); step(c, "back", D, "3"); assert.equal(stageOf(c), "email");
  assert.equal(draftOf({ draft: "https://mail.google.com/mail/#drafts" }), "https://mail.google.com/mail/#drafts");
  for (const l of ["javascript:alert(1)", "https://mail.google.com.example.com/x", "http://mail.google.com/x", undefined]) assert.equal(draftOf({ draft: l }), "");
});
test("nothing is due until everything before it is settled", () => {
  const items = [{ id: "a", stage: "wait", next: D }, { id: "b", stage: "send", log: [{}] }, { id: "c", stage: "wait", next: "2027-03-02" }, { id: "d", stage: "nonsense" }];
  assert.deepEqual(due({ items, before: [{ id: "x", on: D }, { id: "y", on: null }] }, D), []);
  assert.deepEqual(due({ items, before: [{ id: "x", on: D }] }, D).map((c) => c.id), ["b", "a"]);
  assert.ok(cleared({ items })); assert.equal(asked(items), 1); assert.deepEqual(inStage(items, "ring").map((c) => c.id), ["d"]);
});
test("words, numbers and links are safe to use", () => {
  assert.equal(whole(" Hi ", "Sam"), "Hi\n\nSam"); assert.equal(whole("", undefined), "");
  assert.deepEqual(gaps("Sam, [address] and [address] [link]"), ["[address]", "[link]"]);
  assert.equal(dial("0141 496 0000"), "tel:01414960000"); assert.equal(dial("ask Sam"), "");
  assert.equal(mail({ email: "sam@example.com", subject: "A & B" }, "Hi\nyou"), "mailto:sam@example.com?subject=A%20%26%20B&body=Hi%0D%0Ayou");
  assert.equal(mail({ email: "sam@example.com?bcc=x@y.zz" }, ""), ""); assert.equal(register("../x"), "");
  assert.equal(pictureOf({ picture: "files/a/b.png" }), "files/a/b.png");
  for (const p of ["files/../tasks.md", "files/../a.png", "https://x.com/a.png", undefined]) assert.equal(pictureOf({ picture: p }), "");
});
test("the list syncs, and two devices can change different businesses", () => {
  assert.ok(MANAGED.test("clients.json"));
  const f = (a, b) => JSON.stringify({ items: [{ id: "a", title: "A", ...a }, { id: "b", title: "B", ...b }] });
  const m = JSON.parse(mergeFile("clients.json", f(), f({ stage: "send" }), f({}, { note: "Ask for Sam" })));
  assert.deepEqual([m.items[0].stage, m.items[1].note], ["send", "Ask for Sam"]);
});
