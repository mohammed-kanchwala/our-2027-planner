// Same files as the earlier Life OS app: tasks.md, daily/*.md, notes/*.md.
// Everything stays readable and editable on github.com.
const TASK = /^\s*[-*]\s*\[( |x|X)\]\s+(.*)$/;
const DUE = /\s+Due\s+(\d{4}-\d{2}-\d{2})\s*$/i;
const META = /\s*<!--\s*(.*?)\s*-->\s*$/;

export const newId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
function hash(s) {
  let h = 5381;
  for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
  return h.toString(36);
}

/** Every line of tasks.md becomes an item, so hand-written headings survive. */
export function parseTasks(md = "") {
  const seen = {};
  const stable = (prefix, s) => {
    const k = prefix + hash(s);
    seen[k] = (seen[k] ?? 0) + 1;
    return seen[k] > 1 ? `${k}-${seen[k]}` : k;
  };
  return md.replace(/\r/g, "").replace(/\n+$/, "").split("\n").map((line) => {
    const m = line.match(TASK);
    if (!m) return { id: stable("l", line), line };
    let body = m[2];
    const meta = {};
    const c = body.match(META);
    if (c) {
      for (const p of c[1].split(/\s+/)) {
        const i = p.indexOf(":");
        if (i > 0) meta[p.slice(0, i)] = p.slice(i + 1);
      }
      body = body.slice(0, c.index);
    }
    const due = body.match(DUE);
    const title = (due ? body.slice(0, due.index) : body).trim();
    const t = { id: meta.id ?? stable("t", title), title, done: m[1] !== " " };
    if (due) t.due = due[1];
    for (const k of ["area", "goal", "step", "renew", "every", "on", "eg"]) if (meta[k]) t[k] = meta[k];
    if (meta.note) { try { t.note = decodeURIComponent(meta.note); } catch { t.note = meta.note; } }
    return t;
  });
}
export const isTask = (i) => i.title !== undefined;
export const cleanTitle = (s) => s.replace(/<!--|-->/g, "").replace(/\s+/g, " ").trim().slice(0, 300);

export function buildTasks(items) {
  return items.map((t) => {
    if (!isTask(t)) return t.line;
    const meta = ["id", "area", "goal", "step", "renew", "every", "on", "eg"].filter((k) => t[k]).map((k) => `${k}:${t[k]}`);
    if (t.note) meta.push(`note:${encodeURIComponent(t.note).replace(/%2F/g, "/")}`); // its steps, in notes/
    return `- [${t.done ? "x" : " "}] ${cleanTitle(t.title)}${t.due ? `  Due ${t.due}` : ""} <!-- ${meta.join(" ")} -->`;
  }).join("\n") + "\n";
}

/** "## Heading" sections. Text round-trips exactly, and unknown headings are kept. */
export function parseSections(md = "") {
  const text = md.replace(/\r/g, "");
  const heads = [...text.matchAll(/^## +(.+?) *$/gm)];
  const out = [];
  const intro = heads.length ? text.slice(0, heads[0].index) : text;
  if (intro.trim()) out.push({ id: "", body: intro.trim() });
  heads.forEach((h, i) => {
    const last = i === heads.length - 1;
    let body = text.slice(h.index + h[0].length, last ? undefined : heads[i + 1].index);
    body = body.replace(/^\n{1,2}/, "").replace(last ? /\n$/ : /\n{1,2}$/, "");
    const same = out.find((s) => s.id === h[1]);
    if (same) same.body += `\n${body}`;
    else out.push({ id: h[1], body });
  });
  return out;
}
export function buildSections(list) {
  return list.map((s) => (s.id ? `## ${s.id}\n\n${s.body.replace(/^## /gm, "### ")}` : s.body)).join("\n\n") + "\n";
}
export const section = (list, id) => list.find((s) => s.id === id)?.body ?? "";
export function withSection(list, id, body, order = []) {
  const next = list.some((s) => s.id === id) ? list.map((s) => (s.id === id ? { ...s, body } : s)) : [...list, { id, body }];
  const rank = (s) => (s.id === "" ? -1 : order.includes(s.id) ? order.indexOf(s.id) : 99);
  return next.map((s, i) => [s, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([s]) => s);
}
export const bullets = (body) => body.split("\n").map((l) => l.replace(/^\s*[-*]\s*/, "").trim()).filter(Boolean);
export const noteFile = (title) => title.replace(/[/\\:*?"<>|#%\n\r]+/g, " ").replace(/\s+/g, " ").replace(/^\.+/, "").trim().slice(0, 100);
