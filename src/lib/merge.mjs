import { parseTasks, buildTasks, parseSections, buildSections } from "./markdown.mjs";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const keyed = (v) => Array.isArray(v) && v.every((x) => isObj(x) && "id" in x);

/** Three-way merge of plain data. Lists of {id} merge by id. An edit beats a deletion. If both
 *  sides changed one single value, this device's value wins. */
export function mergeData(base, mine, theirs, mergeText) {
  if (same(mine, theirs) || same(base, theirs)) return mine;
  if (same(base, mine)) return theirs;
  if (keyed(mine) && keyed(theirs)) {
    const by = (l) => new Map((keyed(l) ? l : []).map((x) => [x.id, x]));
    const [b, m, t] = [by(base), by(mine), by(theirs)];
    const out = [];
    // New items from the other side keep the neighbour they were written after.
    const order = mine.map((x) => x.id);
    theirs.forEach((x, i) => {
      if (m.has(x.id)) return;
      const at = i ? order.indexOf(theirs[i - 1].id) : -1;
      order.splice(i && at < 0 ? order.length : at + 1, 0, x.id);
    });
    for (const id of order) {
      const v = mergeData(b.get(id), m.get(id), t.get(id), mergeText);
      if (v !== undefined) out.push(v);
    }
    return out;
  }
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    const out = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const v = mergeData(b[k], mine[k], theirs[k], mergeText);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if (mine === undefined) return theirs;
  if (theirs === undefined) return mine;
  if (mergeText && typeof mine === "string" && typeof theirs === "string") return mergeText(typeof base === "string" ? base : "", mine, theirs);
  return mine;
}

function matches(a, b) { // longest common subsequence: index in a -> index in b
  const w = b.length + 1;
  const L = new Uint32Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    L[i * w + j] = a[i] === b[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
  const out = new Map();
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) out.set(i++, j++);
    else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) i++;
    else j++;
  }
  return out;
}

/** Line-by-line merge for writing. When both sides changed the same lines, both versions are kept. */
export function mergeText(base, mine, theirs) {
  if (mine === theirs || base === theirs) return mine;
  if (base === mine) return theirs;
  const [b, m, t] = [base, mine, theirs].map((s) => (s === "" ? [] : s.split("\n")));
  if (b.length * Math.max(m.length, t.length) > 4e6) return `${mine}\n\n${theirs}`;
  const [bm, bt] = [matches(b, m), matches(b, t)];
  const out = [];
  let [i, j, k] = [0, 0, 0];
  const chunk = (bi, mi, ti) => {
    const [cb, cm, ct] = [b.slice(i, bi), m.slice(j, mi), t.slice(k, ti)];
    if (same(cm, ct) || same(cb, ct)) out.push(...cm);
    else if (same(cb, cm)) out.push(...ct);
    else if (cm.length && cm.every((l, n) => ct[n]?.startsWith(l))) out.push(...ct);
    else if (ct.length && ct.every((l, n) => cm[n]?.startsWith(l))) out.push(...cm);
    else out.push(...cm, ...ct.filter((l) => !cm.includes(l)));
  };
  for (let x = 0; x < b.length; x++) {
    if (!bm.has(x) || !bt.has(x)) continue;
    chunk(x, bm.get(x), bt.get(x));
    out.push(b[x]);
    [i, j, k] = [x + 1, bm.get(x) + 1, bt.get(x) + 1];
  }
  chunk(b.length, m.length, t.length);
  return out.join("\n");
}

export const buildJson = (v) => JSON.stringify(v, null, 2) + "\n";

/** null means the file does not exist. */
export function mergeFile(path, base, mine, theirs) {
  if (mine === theirs || base === theirs) return mine;
  if (base === mine) return theirs;
  if (mine === null) return theirs;
  if (theirs === null) return mine;
  if (path === "tasks.md") return buildTasks(mergeData(parseTasks(base ?? ""), parseTasks(mine), parseTasks(theirs)));
  if (path.endsWith(".json")) {
    let remote;
    try { remote = JSON.parse(theirs); } catch { throw new Error(`${path} on GitHub is not valid JSON. Fix it there, then sync again.`); }
    let was = {};
    try { was = JSON.parse(base ?? "{}"); } catch { /* treat as no shared history */ }
    return buildJson(mergeData(was, JSON.parse(mine), remote));
  }
  if (/^(daily|reviews)\//.test(path))
    return buildSections(mergeData(parseSections(base ?? ""), parseSections(mine), parseSections(theirs), mergeText));
  return mergeText(base ?? "", mine, theirs);
}
