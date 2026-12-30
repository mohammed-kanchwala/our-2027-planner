import test from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { addDays, addMonths, isoWeek, monday, weekKey } from "../src/lib/dates.mjs";
import { parseTasks, buildTasks, parseSections, buildSections, section } from "../src/lib/markdown.mjs";
import { mergeText, mergeFile } from "../src/lib/merge.mjs";
import { MANAGED, syncOnce, applySync, blobSha } from "../src/lib/github.mjs";
import { project, paymentsBefore, slowest, monthCheck, monthTotals, places, cashCheck, guessType } from "../src/lib/money.mjs";
import { streak } from "../src/lib/habits.mjs";

test("dates around New Year", () => {
  assert.deepEqual(isoWeek("2027-01-01"), { year: 2026, week: 53 });
  assert.equal(weekKey("2027-01-04"), "2027-W01");
  assert.equal(monday("2027-01-03"), "2026-12-28");
  assert.equal(addDays("2027-03-27", 2), "2027-03-29");
  assert.equal(addMonths("2026-12", 1), "2027-01");
});

test("tasks from the earlier app load, keep due dates and keep other lines", () => {
  const old = "# Tasks\n\n- [ ] Pay invoice  Due 2027-01-05\n- [x] Call bank\n\n## Later\n- [ ] Pay invoice\n";
  const items = parseTasks(old);
  assert.equal(items[2].due, "2027-01-05");
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const again = parseTasks(buildTasks(items));
  assert.deepEqual(again, items);
  assert.match(buildTasks(items), /^## Later$/m);
});

test("journal text round-trips exactly, including blank lines", () => {
  for (const t of ["", "a", "a\n", "\na\n\n\nb\n\n", "  spaced  "]) {
    const s = [{ id: "Journal", body: t }, { id: "Mine", body: t }, { id: "Wins", body: t }];
    assert.deepEqual(parseSections(buildSections(s)), s);
  }
  assert.equal(section(parseSections("## Journal\n\nhello\n\n## Wins\n\n- a\n\n## Learnings\n\n\n"), "Journal"), "hello");
});

test("writing merges keep both sides", () => {
  assert.equal(mergeText("a\nb\nc", "A\nb\nc", "a\nb\nC"), "A\nb\nC");
  const both = mergeText("a", "a mine", "a theirs");
  assert.match(both, /mine/); assert.match(both, /theirs/);
  assert.equal(mergeText("Went", "Went for a run", "Went for a run\nand slept"), "Went for a run\nand slept");
});

test("an edit beats a deletion, a clean deletion sticks", () => {
  assert.equal(mergeFile("notes/a.md", "x", null, "x"), null);
  assert.equal(mergeFile("notes/a.md", "x", null, "x2"), "x2");
  assert.equal(mergeFile("notes/a.md", "x", "x2", null), "x2");
});

test("git blob ids match git", () => {
  for (const t of ["", "hello\n", "£ é 🎉 ".repeat(40), ..."x".repeat(9).split("").map((_, i) => "y".repeat(50 + i))]) {
    const b = Buffer.from(t);
    assert.equal(blobSha(t), createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex"));
  }
  assert.equal(blobSha("hello\n"), execSync("git hash-object --stdin", { input: "hello\n" }).toString().trim());
});

/** A small in-memory GitHub that enforces fast-forward updates, like the real one. */
function fakeGitHub({ isPrivate = true } = {}) {
  const g = { head: null, commits: {}, trees: {}, blobs: {}, n: 0, private: isPrivate, beforePatch: null };
  const put = (t) => { const s = blobSha(t); g.blobs[s] = t; return s; };
  const reply = (status, v) => ({ ok: status < 300, status, headers: new Map(), json: async () => structuredClone(v), text: async () => v });
  g.files = () => Object.fromEntries(Object.entries(g.trees[g.commits[g.head].tree]).map(([p, s]) => [p, g.blobs[s]]));
  g.fetch = async (url, { method, body }) => {
    await new Promise((r) => setTimeout(r, Math.random() * 3));
    const p = url.replace("https://api.github.com/repos/me/data", ""); const b = body && JSON.parse(body);
    if (p === "") return reply(200, { private: g.private, default_branch: "main", permissions: { push: true } });
    if (p.startsWith("/git/ref/")) return g.head ? reply(200, { object: { sha: g.head } }) : reply(409, {});
    if (p.startsWith("/contents/")) { if (g.head) return reply(422, {}); g.trees.t0 = { "README.md": put("x") }; g.commits.c0 = { tree: "t0" }; g.head = "c0"; return reply(201, {}); }
    if (method === "GET" && p.startsWith("/git/commits/")) return reply(200, { tree: { sha: g.commits[p.split("/").pop()].tree } });
    if (method === "GET" && p.startsWith("/git/trees/")) return reply(200, { tree: Object.entries(g.trees[p.split("/").pop().split("?")[0]]).map(([path, sha]) => ({ path, sha, type: "blob" })) });
    if (p.startsWith("/git/blobs/")) return reply(200, g.blobs[p.split("/").pop()]);
    if (p === "/git/trees") { const t = { ...g.trees[b.base_tree] }; for (const e of b.tree) e.sha === null ? delete t[e.path] : (t[e.path] = put(e.content)); const id = `t${++g.n}`; g.trees[id] = t; return reply(201, { sha: id }); }
    if (p === "/git/commits") { const id = `c${++g.n}`; g.commits[id] = { tree: b.tree, parent: b.parents[0] }; return reply(201, { sha: id }); }
    if (method === "PATCH") { if (g.commits[b.sha].parent !== g.head) return reply(422, {}); g.head = b.sha; return reply(200, {}); }
    throw new Error(`unexpected ${method} ${p}`);
  };
  return g;
}
const cfg = { token: "t", repo: "me/data" };
const device = (g) => {
  const d = { files: {} };
  d.write = (p, text) => { d.files = { ...d.files, [p]: { base: null, baseSha: null, ...d.files[p], text } }; };
  d.sync = async (during) => { const snap = d.files; const run = syncOnce(cfg, snap, { fetchFn: g.fetch }); during?.(); const r = await run; d.files = applySync(d.files, snap, r.files); return r; };
  return d;
};

test("two devices editing at the same time both keep their work", async () => {
  const g = fakeGitHub(); const [a, b] = [device(g), device(g)];
  a.write("tasks.md", buildTasks([{ id: "h", line: "# Tasks" }, { id: "1", title: "One", done: false }, { id: "2", title: "Two", done: false }]));
  a.write("habits.json", JSON.stringify({ habits: [{ id: "run" }], log: {} }));
  await a.sync(); await b.sync();
  assert.equal(parseTasks(b.files["tasks.md"].text).length, 3);
  a.write("tasks.md", a.files["tasks.md"].text.replace("[ ] One", "[x] One") + "- [ ] From laptop <!-- id:L -->\n");
  b.write("tasks.md", b.files["tasks.md"].text.replace("Two", "Two, edited") + "- [ ] From phone <!-- id:P -->\n");
  a.write("habits.json", JSON.stringify({ habits: [{ id: "run" }], log: { "2027-01-01": { run: 1 } } }));
  b.write("habits.json", JSON.stringify({ habits: [{ id: "run" }], log: { "2027-01-02": { run: 1 } } }));
  b.write("daily/2027-01-01.md", "## Journal\n\nphone\n");
  await Promise.all([a.sync(), b.sync()]);
  await a.sync(); await b.sync(); await a.sync();
  assert.equal(a.files["tasks.md"].text, b.files["tasks.md"].text);
  assert.equal(g.files()["tasks.md"], a.files["tasks.md"].text);
  const t = parseTasks(a.files["tasks.md"].text);
  assert.equal(t.find((x) => x.id === "1").done, true);
  assert.equal(t.find((x) => x.id === "2").title, "Two, edited");
  assert.ok(t.some((x) => x.id === "L") && t.some((x) => x.id === "P"));
  assert.deepEqual(JSON.parse(a.files["habits.json"].text).log, { "2027-01-01": { run: 1 }, "2027-01-02": { run: 1 } });
  assert.equal(a.files["daily/2027-01-01.md"].text, "## Journal\n\nphone\n");
});

test("typing while a sync is running is not lost", async () => {
  const g = fakeGitHub(); const a = device(g);
  a.write("notes/n.md", "first");
  await a.sync(() => a.write("notes/n.md", "first and more"));
  assert.equal(a.files["notes/n.md"].text, "first and more");
  await a.sync();
  assert.equal(g.files()["notes/n.md"], "first and more");
});

test("deletes and renames reach the other device; an idle sync commits nothing", async () => {
  const g = fakeGitHub(); const [a, b] = [device(g), device(g)];
  a.write("notes/n.md", "x"); await a.sync(); await b.sync();
  a.write("notes/n.md", null); a.write("notes/m.md", "x"); await a.sync(); await b.sync();
  assert.deepEqual(Object.keys(b.files), ["notes/m.md"]);
  assert.equal((await b.sync()).pushed, 0);
  assert.equal(g.files()["README.md"], "x");
});

test("random edits on three devices always converge and never drop a task", async () => {
  const g = fakeGitHub(); const ds = [device(g), device(g), device(g)]; const made = new Set();
  for (let round = 0; round < 15; round++) {
    for (const d of ds) if (Math.random() < 0.7) {
      const id = `r${round}${ds.indexOf(d)}`; made.add(id);
      d.write("tasks.md", (d.files["tasks.md"]?.text ?? "") + `- [ ] ${id} <!-- id:${id} -->\n`);
    }
    await Promise.all(ds.filter(() => Math.random() < 0.7).map((d) => d.sync()));
  }
  for (let i = 0; i < 2; i++) for (const d of ds) await d.sync();
  assert.equal(new Set(ds.map((d) => d.files["tasks.md"].text)).size, 1);
  const ids = parseTasks(ds[0].files["tasks.md"].text).filter((t) => t.title).map((t) => t.id);
  assert.deepEqual([...ids].sort(), [...made].sort());
});

test("refuses to send anything to a public repository", async () => {
  const g = fakeGitHub({ isPrivate: false }); const a = device(g); a.write("money.json", "{}");
  await assert.rejects(a.sync(), { code: "public" });
  assert.equal(g.head, null);
});

test("payoff: no interest before the 0% offer ends, interest after", () => {
  const card = { apr: 20, promoEnds: "2027-04-06", payDay: 10 };
  assert.equal(paymentsBefore(card, "2026-12-28"), 3);
  const p = project(card, 9000, 3000, "2026-12-28");
  assert.equal(p.cleared, "2027-03"); assert.equal(p.interest, 0);
  const q = project(card, 12000, 1000, "2026-12-28");
  assert.equal(q.points[3].balance, 9000);
  assert.ok(Math.abs(q.points[4].interest - 9000 * (1.2 ** (1 / 12) - 1)) < 0.01);
  assert.equal(project(card, 12000, 50, "2026-12-28").cleared, null);
});

test("small loans can have small payments", () => {
  assert.equal(slowest(30000), 100);
  assert.equal(slowest(480), 8);
  assert.equal(slowest(60), 5);
  assert.equal(slowest(2.5), 3);
  assert.equal(project({ apr: 0, payDay: 10 }, 480, 20, "2026-12-28").cleared, "2028-12");
});

test("a month is checked against its limits", () => {
  const spending = { labels: { food: "Food", fuel: "Fuel", trips: "Trips", gifts: "Gifts" }, months: { "2027-01": { food: 120, fuel: 30, trips: 400 } } };
  const c = monthCheck(spending, { food: 100, fuel: 50, gifts: 10 }, "2027-01");
  assert.deepEqual(c.rows.map((r) => [r.k, r.left]), [["food", -20], ["fuel", 20], ["gifts", 10]]);
  assert.equal(c.spent, 150);
  assert.equal(c.limit, 160);
  assert.deepEqual(c.outside.map((r) => r.k), ["trips"]);
  assert.equal(monthCheck({ ...spending, limits: { "2027-01": { food: 200 } } }, { food: 100 }, "2027-01").limit, 200);
  assert.deepEqual(monthCheck(undefined, {}, "2027-01"), { rows: [], spent: 0, limit: 0, outside: [] });
});

const buy = (id, on, amount, type, paid, more) => ({ id, on, amount, type, paid, what: id, ...more });

test("purchases you add never count twice", () => {
  const log = [buy("snack", "2027-03-04", 2.1, "food", "cash"), buy("lamp", "2027-03-05", 20, "home", "card"), buy("socks", "2027-03-06", 7, "gifts", "voucher"), buy("later", "2027-04-01", 9, "food", "cash")];
  assert.deepEqual(monthTotals(undefined, log, "2027-03"), { food: 2.1, home: 20, gifts: 7 });
  const spending = { months: { "2027-03": { food: 50.2, home: 20 } } };
  assert.deepEqual(monthTotals(spending, log, "2027-03"), { food: 52.3, home: 20 });
  assert.deepEqual(spending.months["2027-03"], { food: 50.2, home: 20 });
  assert.equal(monthCheck({ ...spending, labels: { food: "Food" } }, { food: 60 }, "2027-03", log).spent, 52.3);
});

test("a payment nobody recognised moves once it has a type", () => {
  const spending = { months: { "2027-03": { food: 10, unknown: 30 } } };
  const ask = (type) => [buy("x", "2027-03-09", 12.5, type, "card", { ask: true })];
  assert.deepEqual(monthTotals(spending, ask("unknown"), "2027-03"), { food: 10, unknown: 30 });
  assert.deepEqual(monthTotals(spending, ask("food"), "2027-03"), { food: 22.5, unknown: 17.5 });
  const at = (type) => places(spending, ask(type).map((e) => ({ ...e, where: "Kiosk" })), ["2027-03"]).map((p) => p.total);
  assert.deepEqual([at("unknown"), at("food")], [[], [12.5]]);
});

test("places join the statements and your own cash purchases", () => {
  const spending = { months: { "2027-03": { food: 40, fuel: 30 } }, cash: { "2027-03": 20 }, places: { "2027-03": [{ id: "a", name: "Corner Shop", type: "food", total: 40, n: 3 }, { id: "b", name: "Corner Shop", type: "fuel", total: 30, n: 1 }] } };
  const log = [buy("milk", "2027-03-02", 1.5, "food", "cash", { where: "corner shop " }), buy("tea", "2027-03-02", 4, "food", "card", { where: "Corner Shop" }), buy("fair", "2027-03-03", 6, "fun", "cash", { where: "Fair" })];
  assert.deepEqual(places(spending, log, ["2027-03"]).map((p) => [p.name, p.total, p.n, p.types]), [["Corner Shop", 71.5, 5, ["food", "fuel"]], ["Fair", 6, 1, ["fun"]]]);
  assert.deepEqual(cashCheck(spending, log, "2027-03"), { out: 20, noted: 7.5, missing: 12.5 });
  assert.equal(guessType(log, "Milk", ""), "food");
  assert.equal(guessType(log, "Candyfloss", "fair"), "fun");
  assert.equal(guessType(log, "Something", ""), undefined);
});

test("purchases added on two devices are both kept", () => {
  const f = (log) => JSON.stringify({ cards: [], pots: [], ...(log && { log }) });
  const out = JSON.parse(mergeFile("money.json", f(), f([buy("p", "2027-03-02", 1, "food", "cash")]), f([buy("l", "2027-03-02", 2, "food", "cash")])));
  assert.deepEqual(out.log.map((e) => e.id).sort(), ["l", "p"]);
});

test("streaks skip rest days and wait for today", () => {
  const h = { id: "g", days: [1, 3, 5] };
  assert.equal(streak(h, { "2027-01-01": { g: 1 }, "2027-01-04": { g: 1 } }, "2027-01-06"), 2);
  assert.equal(streak(h, { "2027-01-01": { g: 1 } }, "2027-01-06"), 0);
});

test("life goals added on two devices are both kept, even if one has none yet", () => {
  const g = (life) => JSON.stringify({ ...(life ? { life } : {}), goals: [] });
  const out = JSON.parse(mergeFile("goals.json", g(), g([{ id: "a", title: "A" }]), g([{ id: "b", title: "B" }])));
  assert.deepEqual(out.life.map((l) => l.id).sort(), ["a", "b"]);
  assert.equal(JSON.parse(mergeFile("goals.json", g(), g([{ id: "a", title: "A" }]), JSON.stringify({ goals: [{ id: "x" }] }))).life.length, 1);
});

test("clearing a note for Claude keeps one written meanwhile", () => {
  assert.ok(MANAGED.test("inbox.json"));
  const f = (...l) => JSON.stringify({ items: l.map((id) => ({ id, on: "2027-01-05", text: `Note ${id}` })) });
  const ids = (s) => JSON.parse(s).items.map((x) => x.id);
  assert.deepEqual(ids(mergeFile("inbox.json", f("a", "b"), f("a", "b", "c"), f())), ["c"]);
  assert.deepEqual(ids(mergeFile("inbox.json", f("a"), f(), f("a", "c"))), ["c"]);
});
