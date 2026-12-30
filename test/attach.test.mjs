import test from "node:test";
import assert from "node:assert/strict";
import { attached, attachLink, attachPath, detach, insert, isImage, opensAs } from "../src/lib/attach.mjs";
import { MANAGED, TOGETHER, dropFile, fetchFile, sendFile } from "../src/lib/github.mjs";
import { blocks, gist, inline, relink, resolve } from "../src/lib/notes.mjs";

test("file names become safe paths, and links lead back to them from any folder", () => {
  assert.equal(attachPath("Café menu (1).PDF", "2027-01-02", "abc"), "files/notes/2027-01-02-abc-cafe-menu-1.pdf");
  assert.equal(attachPath("../../tasks.md", "2027-01-02", "abc"), "files/notes/2027-01-02-abc-tasks.md");
  assert.equal(attachPath("صورة", "2027-01-02", "abc"), "files/notes/2027-01-02-abc");
  const p = attachPath("Beach.jpg", "2027-01-02", "abc");
  for (const note of ["Trip", "Family/Trip"]) {
    const [, href] = /\]\((.+)\)/.exec(attachLink(note, p, "Beach.jpg"));
    assert.equal(resolve(note, href), p);
  }
  const text = `Hi\n\n${attachLink("Trip", p, "Beach.jpg")}`;
  const moved = relink(text, "Trip", "Family/Trip");
  assert.equal(attached(moved)[0].path, p);
  assert.ok(moved.includes("(../../files/"));
});
test("brackets in a file name can't break its link", () => {
  const l = attachLink("N", "files/notes/x.pdf", "a](b) [c]\n.pdf");
  assert.equal(attached(l).length, 1);
  assert.equal(inline(l).length, 1);
});
test("photos are marked as images, and other notes still read the same", () => {
  const l = attachLink("N", "files/notes/x.jpg", "Beach.jpg");
  assert.equal(inline(l)[0].image, true);
  assert.equal("image" in inline("[a](b)")[0], false);
  assert.equal(gist(l), "Beach");
});
test("files go in on lines of their own and come out cleanly", () => {
  const [a, b] = ["![A](../files/notes/a.jpg)", "[B.pdf](../files/notes/b.pdf)"];
  assert.equal(insert("", [a]), `${a}\n`);
  const t = insert("One\nTwo", [a, b], 3);
  assert.equal(t, `One\n\n${a}\n\n${b}\n\nTwo`);
  assert.equal(blocks(t).length, 4);
  assert.deepEqual(attached(t).map((x) => x.path), ["files/notes/a.jpg", "files/notes/b.pdf"]);
  assert.equal(detach(detach(t, "files/notes/a.jpg"), "files/notes/b.pdf"), "One\n\nTwo");
  assert.equal(detach("see ![A](../files/notes/a.jpg) here", "files/notes/a.jpg"), "see  here");
});
test("web pages and SVGs never open inside the planner", () => {
  for (const f of ["a.html", "a.svg", "a.xml", "a.js", "a.jpg.html", "a"]) { assert.equal(opensAs(f), null); assert.equal(isImage(f), false); }
  assert.equal(opensAs("a.PDF"), "application/pdf");
});
test("attached files stay out of the text sync", () => { assert.ok(!MANAGED.test("files/notes/a.md") && !TOGETHER.test("files/notes/a.jpg")); });

const hub = ({ isPrivate = true, refuse = false, clash = 0 } = {}) => {
  const files = {}; let clashes = clash;
  const reply = (status, v = {}) => ({ ok: status < 300, status, headers: new Map(), json: async () => v, arrayBuffer: async () => v });
  return { files, fetch: async (url, { method, body, headers }) => {
    const path = decodeURIComponent(url.split("/contents/")[1] ?? "");
    if (!path) return reply(200, { private: isPrivate });
    if (method === "GET") return !(path in files) ? reply(404) : reply(200, headers.Accept.includes("raw") ? Uint8Array.from(Buffer.from(files[path], "base64")).buffer : { sha: "s" });
    if (clashes-- > 0) return reply(409);
    if (method === "PUT") { if (refuse || path in files) return reply(422); files[path] = JSON.parse(body).content; return reply(201); }
    delete files[path]; return reply(200);
  } };
};
const cfg = { token: "t", repo: "me/data" };
test("a file reaches GitHub, comes back the same, and can be removed twice", async () => {
  const g = hub({ clash: 1 }); const p = "files/notes/a.pdf"; const body = Buffer.from([0, 255, 128, 10]);
  await sendFile(cfg, p, body.toString("base64"), g.fetch);
  await sendFile(cfg, p, body.toString("base64"), g.fetch); // sent again after a lost answer
  assert.deepEqual(Buffer.from(await fetchFile(cfg, p, g.fetch)), body);
  await dropFile(cfg, p, g.fetch); await dropFile(cfg, p, g.fetch);
  assert.equal(await fetchFile(cfg, p, g.fetch), null);
});
test("a refused file is never counted as sent, and nothing goes to a public repository", async () => {
  await assert.rejects(sendFile(cfg, "files/notes/a.pdf", "AA==", hub({ refuse: true }).fetch), { code: "github" });
  const g = hub({ isPrivate: false });
  await assert.rejects(sendFile(cfg, "files/notes/a.pdf", "AA==", g.fetch), { code: "public" });
  assert.deepEqual(g.files, {});
});
