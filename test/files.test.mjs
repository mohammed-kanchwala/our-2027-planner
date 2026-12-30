import test from "node:test";
import assert from "node:assert/strict";
import { bare, fileLink, find, folderLink, kindOf, leaf, open, plain } from "../src/lib/files.mjs";
import { MANAGED } from "../src/lib/github.mjs";
import { mergeFile } from "../src/lib/merge.mjs";

const id = (n) => `made-up-file-id-${n}`;
const data = {
  made: "2027-02-03",
  folders: [{ path: "", id: id("root") }, { path: "Home", id: id("home"), about: "House things" }, { path: "Home/Boiler" }, { path: "Homework" }, { path: "Home/Empty" }, { path: "Keys", hidden: 3, id: id("keys") }],
  files: [
    { name: "Sam - Bank_Statement 2026-09.pdf", in: 1, date: "2026-09-30", id: id(1) }, { name: "Boiler service.pdf", in: 2, date: "2025-01-01", id: id(2) },
    { name: "Notes.gdoc", in: 2, date: "2026-12-01", id: id(3) }, { name: "Résumé v1.2", in: 3, date: "2026-01-01", id: id(4) }, { name: "loose.txt", in: 0, date: "2026-01-01" },
    { name: "Boiler manual 10.pdf", in: 1, date: "2026-02-02", id: id(5) }, { name: "Boiler manual 9.pdf", in: 1, date: "2026-02-02", id: id(6) },
  ],
};
const names = (q) => find(data, q).map((f) => f.name);

test("search needs every word, from the name, the folder or the kind", () => {
  assert.deepEqual(names("bank statement"), ["Sam - Bank_Statement 2026-09.pdf"]);
  assert.deepEqual(names("STATEMENT sam home pdf"), ["Sam - Bank_Statement 2026-09.pdf"]);
  assert.deepEqual(names("google doc boiler"), ["Notes.gdoc"]);
  assert.deepEqual(names("resume"), ["Résumé v1.2"]);
  assert.deepEqual([names("boiler passport"), names("  "), names("- _")], [[], [], []]);
});

test("a match in the name comes before one in the folder, then newest, then by number", () => {
  assert.deepEqual(names("boiler"), ["Boiler manual 9.pdf", "Boiler manual 10.pdf", "Boiler service.pdf", "Notes.gdoc"]);
});

test("a folder shows what is in it and counts everything below", () => {
  const top = open(data, "");
  assert.deepEqual(top.folders.map((f) => [f.path, f.count]), [["Home", 5], ["Homework", 1], ["Keys", 3]]); // Home doesn't count Homework
  assert.deepEqual(top.files.map((f) => f.name), ["loose.txt"]);
  const home = open(data, "Home");
  assert.deepEqual(home.folders.map((f) => f.path), ["Home/Boiler"]); // empty folders are left out
  assert.deepEqual(home.files.map((f) => f.name), ["Boiler manual 9.pdf", "Boiler manual 10.pdf", "Sam - Bank_Statement 2026-09.pdf"]);
  assert.equal(open(data, "Keys").hidden, 3);
  assert.equal(open(data, "Gone"), null);
});

test("names, kinds and links", () => {
  assert.deepEqual(["a.PDF", "b.gsheet", "c.pages", "d"].map(kindOf), ["PDF", "Google Sheet", "PAGES", "File"]);
  assert.deepEqual(["Will v1.2", "a.b.pdf", "x.pages", ".md"].map(bare), ["Will v1.2", "a.b", "x.pages", ".md"]);
  assert.equal(leaf("A/B c"), "B c");
  assert.equal(plain("Año_Nuevo-2027!"), "ano nuevo 2027");
  assert.equal(fileLink(id(1)), `https://drive.google.com/open?id=${id(1)}`);
  assert.equal(folderLink(id(1)), `https://drive.google.com/drive/folders/${id(1)}`);
  assert.deepEqual([fileLink(undefined), fileLink("x"), fileLink("javascript:alert(1)//aaaaaaa")], [null, null, null]);
});

test("the list syncs, and a newer one from the computer replaces it", () => {
  assert.ok(MANAGED.test("files.json"));
  const [a, b] = [JSON.stringify(data), JSON.stringify({ ...data, files: [] })];
  assert.equal(mergeFile("files.json", a, a, b), b);
});
