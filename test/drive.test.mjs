import test from "node:test";
import assert from "node:assert/strict";
import { SCOPE, driveLink, home, readAnswer, readClient, signInUrl, upload } from "../src/lib/drive.mjs";
import { MANAGED, TOGETHER } from "../src/lib/github.mjs";
import { inline } from "../src/lib/notes.mjs";

const reply = (status, body, headers) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers });
test("a client ID is accepted, and a secret never is", () => {
  assert.equal(readClient(" 12-ab.apps.googleusercontent.com\n"), "12-ab.apps.googleusercontent.com");
  assert.throws(() => readClient("GOCSPX-abc"), /secret/);
  assert.throws(() => readClient("hello"), /isn’t a client ID/);
  assert.throws(() => readClient("x.apps.googleusercontent.com&scope=all"), /isn’t a client ID/);
});
test("sign-in asks only for the files this app adds", () => {
  const u = new URL(signInUrl({ client: "c", back: "https://a.b/drive", state: "s" }));
  assert.equal(u.origin, "https://accounts.google.com");
  assert.equal(u.searchParams.get("scope"), SCOPE);
  assert.equal(u.searchParams.get("redirect_uri"), "https://a.b/drive");
});
test("an answer counts only when it matches the question", () => {
  const good = { state: "s", access_token: "t", expires_in: "3600", scope: SCOPE };
  assert.equal(readAnswer(good, "other"), null);
  assert.equal(readAnswer({ access_token: "t" }, undefined), null);
  assert.deepEqual(readAnswer(good, "s", 0), { token: "t", until: 3540000 });
  assert.throws(() => readAnswer({ state: "s", error: "access_denied" }, "s"), /permission/);
  assert.throws(() => readAnswer({ ...good, scope: "openid" }, "s"), /ticked/);
});
test("the folder is reused, and made when there isn't one", async () => {
  const seen = [];
  const f = (found) => async (url, o = {}) => { seen.push(o.method ?? "GET"); return o.method ? reply(200, { id: "new" }) : reply(200, { files: found }); };
  assert.equal(await home("t", f([{ id: "old" }])), "old");
  assert.equal(await home("t", f([])), "new");
  assert.deepEqual(seen, ["GET", "GET", "POST"]);
});
test("a file goes up whole, and the pass is only sent to Google's own address", async () => {
  const file = new File(["hello"], "Lease.pdf", { type: "application/pdf" });
  const calls = [];
  const ok = (to) => async (url, o) => { calls.push([url, o]); return o.method === "POST" ? reply(200, "", { Location: to }) : reply(200, { id: "abc" }); };
  assert.equal(await upload("t", "dir", file, ok("https://www.googleapis.com/upload/x")), "abc");
  assert.deepEqual(JSON.parse(calls[0][1].body), { name: "Lease.pdf", parents: ["dir"] });
  assert.equal(calls[1][1].body, file);
  assert.equal(calls[1][1].headers.Authorization, undefined);
  await assert.rejects(upload("t", "dir", file, ok("https://elsewhere.example/")), /didn’t accept/);
});
test("each refusal says what to do", async () => {
  const no = (s, b) => home("t", async () => reply(s, b));
  await assert.rejects(no(401, ""), { code: "again" });
  await assert.rejects(no(403, '{"reason":"accessNotConfigured"}'), { code: "off" });
  await assert.rejects(no(403, '{"reason":"storageQuotaExceeded"}'), { code: "full" });
  await assert.rejects(no(500, ""), /500/);
  await assert.rejects(home("t", async () => { throw new TypeError("x"); }), { code: "offline" });
});
test("the link reads as one link, and the set-up syncs to your own planner only", () => {
  const [l] = inline(driveLink("a](b) [c].pdf", "id123"));
  assert.equal(l.type, "link");
  assert.equal(l.href, "https://drive.google.com/file/d/id123/view");
  assert.ok(MANAGED.test("drive.json"));
  assert.ok(!TOGETHER.test("drive.json"));
});
