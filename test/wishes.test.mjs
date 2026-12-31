import test from "node:test";
import assert from "node:assert/strict";
import { best, bought, cost, monthsOf, shopOf, together, waiting, webLink } from "../src/lib/wishes.mjs";
import { mergeFile } from "../src/lib/merge.mjs";
import { MANAGED } from "../src/lib/github.mjs";

const offer = (id, price, more = {}) => ({ id, shop: id, price, on: "2027-01-02", ...more });
test("the best price found beats your guess", () => {
  assert.equal(cost({}), null); assert.equal(cost({ price: 50 }), 50); assert.equal(best({ offers: [] }), null);
  const w = { price: 50, offers: [offer("a", 60), offer("b", 55), offer("c", 55)] };
  assert.equal(best(w).id, "b"); assert.equal(cost(w), 55);
});
test("the list keeps its groups, oldest first, and bought things apart", () => {
  const l = [{ id: "1", added: "2027-01-03", need: "need" }, { id: "2", added: "2027-01-01", need: "need" }, { id: "3" }, { id: "4", need: "need", got: { on: "2027-01-05" } }];
  assert.deepEqual(waiting(l, "need").map((w) => w.id), ["2", "1"]); assert.deepEqual(waiting(l, "").map((w) => w.id), ["3"]); assert.deepEqual(bought(l).map((w) => w.id), ["4"]);
});
test("only web links are kept", () => {
  assert.equal(webLink("www.shop.co.uk/x?a=1"), "https://www.shop.co.uk/x?a=1"); assert.equal(webLink(" https://a.com/b "), "https://a.com/b");
  for (const s of ["javascript:alert(1)", "data:text/html,x", "file:///etc", "hello", "", undefined, "not a link.com x"]) assert.equal(webLink(s), "", s);
  assert.equal(shopOf("https://www.shop.co.uk/x"), "shop.co.uk"); assert.equal(shopOf(""), "");
});
test("months of a limit, only when it takes more than one", () => { assert.equal(monthsOf(75, 75), 0); assert.equal(monthsOf(75.01, 75), 2); assert.equal(monthsOf(200, 75), 3); assert.equal(monthsOf(10, undefined), 0); });
test("prices added on two devices are both kept", () => {
  assert.ok(MANAGED.test("wishes.json"));
  const f = (offers, more = {}) => JSON.stringify({ items: [{ id: "w", title: "Coat", offers, ...more }] });
  const m = JSON.parse(mergeFile("wishes.json", f([offer("a", 9)]), f([offer("a", 9), offer("b", 8)], { need: "need" }), f([offer("a", 9), offer("c", 7)]))).items[0];
  assert.deepEqual(m.offers.map((o) => o.id).sort(), ["a", "b", "c"]); assert.equal(m.need, "need");
});
test("your own and shared wishes read as one list, without doubles", () => {
  const l = together([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "c" }]);
  assert.deepEqual(l.map((w) => [w.id, !!w.shared]), [["b", true], ["c", true], ["a", false]]); assert.deepEqual(together([], undefined), []);
});
test("both people can add and remove on the shared list, even before either file had one", () => {
  const f = (wishes) => JSON.stringify({ people: [], goals: [], ...(wishes && { wishes }) });
  const ids = (s) => JSON.parse(s).wishes.map((w) => w.id).sort();
  assert.deepEqual(ids(mergeFile("together.json", f(), f([{ id: "a" }]), f([{ id: "b" }]))), ["a", "b"]);
  assert.deepEqual(ids(mergeFile("together.json", f([{ id: "a" }, { id: "b" }]), f([{ id: "a" }]), f([{ id: "a" }, { id: "b" }, { id: "c" }]))), ["a", "c"]);
  assert.equal(MANAGED.test("together.json"), false);
});
