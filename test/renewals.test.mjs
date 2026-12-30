import test from "node:test";
import assert from "node:assert/strict";
import { ahead, away, guess, isWhen, link, inDrive, numberLike, offers, opens, pressing, renew, shift, show, state } from "../src/lib/renewals.mjs";
import { buildTasks, parseTasks } from "../src/lib/markdown.mjs";
import { mergeFile, buildJson } from "../src/lib/merge.mjs";
import { MANAGED } from "../src/lib/github.mjs";

const r = (ends, lead, extra) => ({ id: `r-${ends}`, title: "Thing", ends, lead, ...extra });

test("a date can be a day or only a month", () => {
  assert.deepEqual(["2034-09", "2034-09-30", "2034-13", "2034-02-30", "", undefined].map(isWhen), [true, true, false, false, false, false]);
  assert.equal(show("2034-09"), "September 2034");
  assert.equal(show("2034-09-03"), "3 September 2034");
  assert.equal(shift("2034-03-31", -1), "2034-02-28");
  assert.equal(shift("2034-01", -1), "2033-12");
});

test("a reminder starts the chosen time before, and a month counts from its first day", () => {
  const p = r("2034-09", 12);
  assert.equal(opens(p), "2033-09-01");
  assert.deepEqual(["2033-08-31", "2033-09-01", "2034-09-30", "2034-10-01"].map((d) => state(p, d)), ["later", "open", "open", "past"]);
  const e = r("2028-05-10", 1);
  assert.deepEqual(["2028-04-09", "2028-04-10", "2028-05-10", "2028-05-11"].map((d) => state(e, d)), ["later", "open", "open", "past"]);
  assert.equal(state({ title: "x" }, "2028-01-01"), "undated");
});

test("how far off is rounded down", () => {
  const at = (ends, today) => away(ends, today);
  assert.equal(at("2034-09", "2028-10-02"), "5 years");
  assert.equal(at("2028-05-10", "2028-03-11"), "60 days");
  assert.equal(at("2028-05-10", "2028-03-10"), "2 months");
  assert.equal(at("2028-05-10", "2028-05-09"), "1 day");
  assert.equal(at("2028-05-10", "2028-05-10"), "Today");
  assert.equal(at("2028-05", "2028-05-20"), "This month");
  assert.equal(at("2028-05-10", "2028-05-12"), "2 days ago");
  assert.equal(at("2028-05", "2028-08-01"), "2 months ago");
});

test("today mentions what is due until it becomes a task; anything past stays", () => {
  const items = [r("2028-06-01", 3), r("2028-05-01", 3), r("2030-01", 12), r("2028-03-01", 1), { id: "none", title: "No date" }];
  const ids = (tasks) => pressing(items, tasks, "2028-04-01").map((x) => x.ends);
  assert.deepEqual(ids([]), ["2028-03-01", "2028-05-01", "2028-06-01"]);
  assert.deepEqual(ids([{ renew: "r-2028-05-01" }, { renew: "r-2028-03-01" }]), ["2028-03-01", "2028-06-01"]);
  assert.deepEqual(ids([{ renew: "r-2028-05-01", done: true }]), ["2028-03-01", "2028-05-01", "2028-06-01"]);
});

test("a task keeps the renewal it came from", () => {
  const items = [{ id: "head", line: "# Tasks" }, { id: "t1", title: "Renew it", done: false, due: "2028-04-01", renew: "abc" }];
  assert.deepEqual(parseTasks(buildTasks(items))[1], items[1]);
});

test("the years ahead reach the furthest date, within reason", () => {
  const { rows, beyond } = ahead([r("2034-09", 12), r("2028-02-10", 1), r("2099-01", 12), r("2027-01", 1)], "2028-01-15", { least: 3, most: 8 });
  assert.deepEqual(rows.map((y) => y.year), [2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035]);
  assert.deepEqual(beyond.map((x) => x.ends), ["2099-01"]);
  assert.equal(rows[6].months[8].ends.length, 1);
  assert.deepEqual(rows[5].months.map((m) => (m.on ? 1 : 0)), [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  assert.ok(rows[0].months[0].now && rows[0].months[0].on);
  assert.equal(ahead([], "2028-01-15").rows.length, 5);
});

test("0% offers come from Money only while something is owed", () => {
  const card = (id, promoEnds, balance) => ({ id, name: id, promoEnds, history: [{ id: "2028-01-01", balance }] });
  assert.deepEqual(offers([card("a", "2028-06-01", 10), card("b", "2028-06-01", 0), card("c", "2027-06-01", 10), { id: "d", name: "d" }], "2028-01-01").map((o) => o.title), ["0% on a"]);
});

test("renewing moves the date and keeps the old one once", () => {
  const x = r("2028-05-10", 1);
  renew(x, "2029-05-10", "2028-05-01");
  assert.deepEqual([x.ends, x.past], ["2029-05-10", [{ id: "2028-05-10", on: "2028-05-01" }]]);
});

test("names suggest a sensible reminder", () => {
  assert.deepEqual(guess("Sam’s passport"), { lead: 12, area: "family" });
  assert.deepEqual(guess("Library card"), { lead: 3 });
});

test("only secure web links open", () => {
  assert.equal(link(" https://drive.google.com/file/d/x/view "), "https://drive.google.com/file/d/x/view");
  for (const bad of ["javascript:alert(1)", "http://a.b", "file:///etc", "passport", ""]) assert.equal(link(bad), null);
  assert.ok(inDrive("https://docs.google.com/document/d/x") && !inDrive("https://drive.google.com.evil.test/x"));
});

test("warns about what looks like a document or card number, not dates or phone numbers", () => {
  for (const t of ["123456789", "no. 123456789.", "AB1234567", "4000 0000 0000 0000", "4000000000000000", "SMITH801010AB9CD"]) assert.ok(numberLike(t), t);
  for (const t of ["", "Renew by 2034-09-30", "Call 01632 960123", "Form 1234, 2 photos, £88.50", "https://drive.google.com/file/d/123456789/view", "01632960123"]) assert.ok(!numberLike(t), t);
});

test("both files sync, and additions on two devices are both kept", () => {
  assert.ok(MANAGED.test("renewals.json") && MANAGED.test("documents.json") && !MANAGED.test("notes/renewals.json"));
  const f = (...items) => buildJson({ items });
  const [a, b, c] = [r("2030-01"), r("2031-01"), r("2032-01")];
  const out = JSON.parse(mergeFile("renewals.json", f(a), f(a, b), f({ ...a, lead: 6 }, c)));
  assert.deepEqual(out.items.map((x) => x.ends).sort(), ["2030-01", "2031-01", "2032-01"]);
  assert.equal(out.items.find((x) => x.id === a.id).lead, 6);
});
