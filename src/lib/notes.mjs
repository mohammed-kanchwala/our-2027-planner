/* Notes live in notes/, one folder deep or loose. A note's name is its path without "notes/" and ".md". */
export const split = (name) => { const i = name.lastIndexOf("/"); return { folder: i < 0 ? "" : name.slice(0, i), title: name.slice(i + 1) }; };
export const join = (folder, title) => (folder ? `${folder}/${title}` : title);

/** Loose notes first, then folders by name, with Archive last. */
export function shelve(names) {
  const by = {};
  for (const n of names) (by[split(n).folder] ??= []).push(n);
  const rank = (f) => (f === "" ? 0 : f === "Archive" ? 2 : 1);
  return Object.entries(by).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, "en")).map(([folder, notes]) => ({ folder, notes }));
}

/** The repository path a relative link points to, or null when it leaves the repository. */
export function resolve(name, href) {
  const parts = `notes/${name}`.split("/").slice(0, -1);
  let h = href.split("#")[0];
  try { h = decodeURIComponent(h); } catch { /* keep it as typed */ }
  for (const p of h.split("/")) { if (p === "..") { if (!parts.length) return null; parts.pop(); } else if (p && p !== ".") parts.push(p); }
  return parts.join("/");
}
const relative = (name, path) => {
  const from = `notes/${name}`.split("/").slice(0, -1);
  const to = path.split("/");
  while (from.length && to.length > 1 && from[0] === to[0]) { from.shift(); to.shift(); }
  return [...from.map(() => ".."), ...to].map(encodeURIComponent).join("/");
};
/** Keep a note's links working after it moves to another folder. */
export const relink = (text, from, to) => (split(from).folder === split(to).folder ? text
  : text.replace(/\]\((?![a-z][a-z\d+.-]*:|\/|#)([^()\s]+)\)/gi, (all, h) => { const p = resolve(from, h); return p ? `](${relative(to, p)})` : all; }));

const LI = /^(\s*)([-*+]|\d{1,3}[.)])\s+(?:\[([ xX])\](?:\s+|$))?(.*)$/;
const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

/** Markdown as a flat list of blocks. Checkbox items carry their line number, so ticking one changes only that line. */
export function blocks(text) {
  const out = [];
  const L = text.split("\n");
  let p = null;
  const end = () => { p = null; };
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    let m;
    if ((m = l.match(/^\s*(`{3,}|~{3,})/))) {
      end();
      const body = [];
      for (i++; i < L.length && !(L[i].trim().startsWith(m[1]) && !L[i].trim().slice(m[1].length)); i++) body.push(L[i]);
      out.push({ type: "code", text: body.join("\n") });
    } else if (!l.trim()) end();
    else if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) { end(); if (m[2]) out.push({ type: "head", level: m[1].length, text: m[2] }); }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { end(); out.push({ type: "rule" }); }
    else if (l.trim().startsWith("|") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[i + 1] ?? "") && L[i + 1].includes("-")) {
      end();
      const head = cells(l);
      const rows = [];
      for (i += 2; i < L.length && L[i].trim().startsWith("|"); i++) rows.push(cells(L[i]));
      i--;
      out.push({ type: "table", head, rows });
    } else if ((m = l.match(LI))) {
      end();
      const depth = Math.min(4, Math.floor(m[1].replace(/\t/g, "    ").length / 2));
      const item = { depth, mark: /\d/.test(m[2]) ? m[2] : "", check: m[3] === undefined ? null : m[3] !== " ", text: m[4], line: i };
      const last = out.at(-1);
      last?.type === "list" ? last.items.push(item) : out.push({ type: "list", items: [item] });
      p = item;
    } else if ((m = l.match(/^\s*>\s?(.*)$/))) {
      const last = out.at(-1);
      if (p && last?.type === "quote") last.text += `\n${m[1]}`; else { out.push({ type: "quote", text: m[1] }); p = out.at(-1); }
    } else if (p) p.text += `\n${l.trim()}`;
    else { p = { type: "text", text: l.trim() }; out.push(p); }
  }
  return out;
}

/** Tick or untick the checkbox on one line, if that line still holds one. */
export function check(text, line, on) {
  const L = text.split("\n");
  if (!LI.test(L[line] ?? "")) return text;
  L[line] = L[line].replace(/\[[ xX]\]/, on ? "[x]" : "[ ]");
  return L.join("\n");
}

const INLINE = /(`+)(.+?)\1|!?\[((?:\\.|\[[^[\]]{0,80}\]|[^[\]\\]){0,600})\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)|(https?:\/\/[^\s<>|]+[^\s<>|.,;:!?'")\]*_])|\*\*(?=[^\s*])([\s\S]{1,1500}?)\*\*|~~(?=[^\s~])([\s\S]{1,1500}?)~~|(?<![\w*])[*](?=[^\s*])([^*\n]+?)[*](?![\w*])/;
const plain = (s) => s.replace(/\\([\\`*_{}[\]()#+\-.!|<>~$])/g, "$1");
/** Inline Markdown as text and { type, text or kids, href } parts. */
export function inline(s) {
  const out = [];
  while (s) {
    const m = s.match(INLINE);
    if (!m) { out.push(plain(s)); break; }
    if (m.index) out.push(plain(s.slice(0, m.index)));
    if (m[1]) out.push({ type: "code", text: m[2] });
    else if (m[4] !== undefined) out.push({ type: "link", href: m[4], kids: inline(m[3] || m[4]), ...(m[0][0] === "!" && { image: true }) });
    else if (m[5]) out.push({ type: "link", href: m[5], kids: [m[5].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")] });
    else if (m[6]) out.push({ type: "strong", kids: inline(m[6]) });
    else if (m[7]) out.push({ type: "s", kids: inline(m[7]) });
    else out.push({ type: "em", kids: inline(m[8]) });
    s = s.slice(m.index + m[0].length);
  }
  return out;
}
/** The first words of a note, without its Markdown. */
export const gist = (text) => { const b = blocks(text.slice(0, 600)).find((x) => ["text", "list", "quote"].includes(x.type)); const flat = (k) => k.map((x) => (typeof x === "string" ? x : x.text ?? flat(x.kids))).join(""); return b ? flat(inline(b.items ? b.items[0].text : b.text)).replace(/\s+/g, " ").trim().slice(0, 70) : ""; };

/** How many of a note's boxes are ticked. */
export function steps(text) {
  const all = blocks(text ?? "").flatMap((b) => (b.type === "list" ? b.items : [])).filter((i) => i.check !== null);
  return { done: all.filter((i) => i.check).length, total: all.length };
}
/** Adds a step after the last one, or at the end when there are none yet. */
export function addStep(text, step) {
  const boxes = blocks(text).flatMap((b) => (b.type === "list" ? b.items : [])).filter((i) => i.check !== null);
  const line = `- [ ] ${step}`;
  if (boxes.length) return text.split("\n").toSpliced(boxes.at(-1).line + 1, 0, line).join("\n");
  return text.trim() ? `${text.replace(/\s+$/, "")}\n\n${line}\n` : `${line}\n`;
}
/** The same steps, ready for the next time a repeating task comes round. */
export const untick = (text) => blocks(text).flatMap((b) => (b.type === "list" ? b.items : [])).filter((i) => i.check).reduce((t, i) => check(t, i.line, false), text);
