import test from "node:test"; import assert from "node:assert/strict";
import { blocks, check, gist, inline, relink, resolve, shelve, split } from "../src/lib/notes.mjs";
test("folders: loose notes first, Archive last", () => {
  assert.deepEqual(shelve(["Archive/a", "Work/b", "plan", "Business/c"]).map((s) => s.folder), ["", "Business", "Work", "Archive"]);
  assert.deepEqual(split("Work/b"), { folder: "Work", title: "b" });
});
test("links resolve from the note's own folder and survive a move", () => {
  assert.equal(resolve("Work/a", "../../files/work/x%20y.pdf"), "files/work/x y.pdf");
  assert.equal(resolve("a", "../../../etc"), null);
  const t = "See [b](../Work/b%20c.md), [f](../../files/x.pdf) and [w](https://a.b/c).";
  const out = relink(t, "Work/a", "a");
  assert.equal(out, "See [b](Work/b%20c.md), [f](../files/x.pdf) and [w](https://a.b/c).");
  assert.equal(relink(out, "a", "Money/a"), "See [b](../Work/b%20c.md), [f](../../files/x.pdf) and [w](https://a.b/c).");
});
test("ticking a box changes only that line", () => {
  const t = "# Shop\n\n- [ ] milk\n  - [x] eggs\n\n```\n- [ ] not me\n```\n";
  const l = blocks(t).find((b) => b.type === "list");
  assert.deepEqual(l.items.map((i) => [i.text, i.check, i.depth]), [["milk", false, 0], ["eggs", true, 1]]);
  assert.equal(check(t, l.items[0].line, true), t.replace("[ ] milk", "[x] milk"));
  assert.equal(check(t, 0, true), t);
  assert.equal(blocks(t).at(-1).type, "code");
});
test("blocks: tables, rules, quotes, wrapped text", () => {
  const b = blocks("a\nb\n\n| x | y |\n| --- | --- |\n| 1 | 2 \\| 3 |\n---\n> q\n> r\n1. one\n");
  assert.deepEqual(b.map((x) => x.type), ["text", "table", "rule", "quote", "list"]);
  assert.equal(b[0].text, "a\nb"); assert.deepEqual(b[1].rows, [["1", "2 | 3"]]); assert.equal(b[3].text, "q\nr"); assert.equal(b[4].items[0].mark, "1.");
});
test("inline: links, bold and bare addresses, without eating punctuation", () => {
  const k = inline("Go to https://a.b/c_d. **Now** [x \\[1\\]](../f.md) 2*3*4 `**raw**`");
  assert.equal(k[1].href, "https://a.b/c_d"); assert.equal(k[2], ". "); assert.equal(k[3].type, "strong"); assert.equal(k[5].href, "../f.md"); assert.equal(k[5].kids[0], "x [1]"); assert.equal(k[6], " 2*3*4 "); assert.equal(k[7].text, "**raw**");
  assert.equal(gist("# T\n\n**Bold** [link](https://x.y) here"), "Bold link here");
  const t = Date.now(); inline("*".repeat(4000) + "[".repeat(4000)); assert.ok(Date.now() - t < 1500);
});
