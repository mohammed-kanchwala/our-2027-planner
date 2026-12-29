import test from "node:test";
import assert from "node:assert/strict";
import { syncOnce, reachesFurther, blobSha, MANAGED, TOGETHER } from "../src/lib/github.mjs";
import { mergeFile, buildJson } from "../src/lib/merge.mjs";

const reply = (status, body) => ({ status, ok: status < 300, headers: new Map(), json: async () => body, text: async () => body });
test("joint goals never carry anything else off the device", async () => {
  const sent = [];
  const fetchFn = async (url, { method, body } = {}) => {
    if (body) sent.push(body);
    if (url.endsWith("/o/r")) return reply(200, { private: true, default_branch: "main" });
    if (url.includes("/git/ref/")) return reply(200, { object: { sha: "h" } });
    if (url.includes("/git/commits/h")) return reply(200, { tree: { sha: "t" } });
    if (url.includes("/git/trees/t")) return reply(200, { tree: [] });
    return reply(201, { sha: "n" });
  };
  const rec = (text) => ({ text, base: null, baseSha: null });
  const files = { "together.json": rec("{}\n"), "money.json": rec("SECRET"), "daily/2027-01-01.md": rec("SECRET"), "notes/a.md": rec("SECRET") };
  const r = await syncOnce({ token: "x", repo: "o/r" }, files, { fetchFn, managed: TOGETHER });
  assert.equal(sent.some((b) => b.includes("SECRET") || b.includes("money")), false);
  assert.deepEqual(Object.keys(r.files), ["together.json"]);
  sent.length = 0;
  const p = await syncOnce({ token: "x", repo: "o/r" }, files, { fetchFn, managed: MANAGED });
  assert.equal(sent.some((b) => b.includes("together")), false);
  assert.equal("together.json" in p.files, false);
});
test("a token that opens other private repositories is caught", async () => {
  const world = (open) => async (url) => url.includes("/user/repos") ? reply(200, [{ full_name: "me/ours" }, { full_name: "me/planner" }]) : reply(open.some((n) => url.endsWith(`/repos/${n}`)) ? 200 : 404, {});
  assert.deepEqual(await reachesFurther({ token: "t", repo: "me/ours", own: "me/planner" }, world(["me/ours"])), []);
  assert.deepEqual(await reachesFurther({ token: "t", repo: "Me/Ours", own: null }, world(["me/ours", "me/planner"])), ["me/planner"]);
});
test("two people adding to the same joint goal both count", () => {
  const g = (log, hearts) => buildJson({ people: [], goals: [{ id: "g", kind: "count", target: 100, log, ...(hearts && { hearts }) }] });
  const merged = JSON.parse(mergeFile("together.json", g([{ id: "1", by: "a", n: 5 }]), g([{ id: "1", by: "a", n: 5 }, { id: "2", by: "a", n: 7 }]), g([{ id: "1", by: "a", n: 5, hearts: { b: 1 } }, { id: "3", by: "b", n: 9 }])));
  assert.equal(merged.goals[0].log.reduce((n, l) => n + l.n, 0), 21);
  assert.equal(merged.goals[0].log.find((l) => l.id === "1").hearts.b, 1);
});
