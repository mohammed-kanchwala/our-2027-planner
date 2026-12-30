/* Photos and files in notes. They live in files/notes/ in the repository, and a note links to them. */
export const FOLDER = "files/notes/";
export const LIMIT = 10 * 1024 * 1024;
const IMAGE = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
// Only these open inside the browser. Anything else, such as a web page or an SVG, could run code with the
// planner's own access, so it is only ever saved to the device.
const OPENS = { ...IMAGE, pdf: "application/pdf", txt: "text/plain" };
const ending = (path) => /\.([a-z0-9]{1,8})$/i.exec(path)?.[1].toLowerCase() ?? "";
export const isImage = (path) => ending(path) in IMAGE;
export const opensAs = (path) => OPENS[ending(path)] ?? null;

/** A safe, unique path: the day, an id, then the file's own name in plain letters. */
export function attachPath(name, day, id) {
  const e = ending(name);
  const stem = (e ? name.slice(0, name.lastIndexOf(".")) : name).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-$/, "");
  return `${FOLDER}${day}-${id}${stem ? `-${stem}` : ""}${e ? `.${e}` : ""}`;
}
const up = (note) => "../".repeat(`notes/${note}`.split("/").length - 1);
/** The Markdown that puts a file in a note. */
export function attachLink(note, path, name) {
  const words = (isImage(path) ? name.replace(/\.[^.]+$/, "") : name).replace(/[[\]\\`*_<>~|\n\r]+/g, " ").replace(/\s+/g, " ").trim() || (isImage(path) ? "Photo" : "File");
  return `${isImage(path) ? "!" : ""}[${words}](${up(note)}${path})`;
}
/** Add links on lines of their own, at `at` or at the end. */
export function insert(text, links, at = text.length) {
  const [a, b] = [text.slice(0, at).replace(/[ \t]+$/, ""), text.slice(at).replace(/^[ \t]+/, "")];
  const gap = (s, end) => (!s.trim() ? "" : (end ? /\n\n$/ : /^\n\n/).test(s) ? "" : (end ? /\n$/ : /^\n/).test(s) ? "\n" : "\n\n");
  return `${a}${gap(a, true)}${links.join("\n\n")}${b ? gap(b, false) || (b.trim() ? "" : "\n") : "\n"}${b}`;
}
const LINK = /!?\[([^\]\n]*)\]\(((?:\.\.\/)+files\/notes\/[^)\s]+)\)/g;
const pathOf = (href) => href.replace(/^(\.\.\/)+/, "");
/** What a note holds: { path, name, link }, once each. */
export const attached = (text) => [...new Map([...text.matchAll(LINK)].map((m) => [pathOf(m[2]), { path: pathOf(m[2]), name: m[1], link: m[0] }])).values()];
/** Take a file out of a note, and the empty line it leaves. */
export const detach = (text, path) => text.replace(LINK, (all, _, href) => (pathOf(href) === path ? "\0" : all)).replace(/\n*^[ \t]*\0[ \t]*$\n*/gm, "\n\n").replaceAll("\0", "").replace(/^\n+/, "");
