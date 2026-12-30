// The list of every file in Google Drive (files.json). A script on the computer makes it, and the
// app only reads it. It holds names, folders and links: the files themselves stay in Drive.
const KIND = {
  pdf: "PDF", gdoc: "Google Doc", gsheet: "Google Sheet", gslides: "Google Slides", gform: "Google Form",
  doc: "Word", docx: "Word", xls: "Excel", xlsx: "Excel", csv: "Spreadsheet", ppt: "PowerPoint", pptx: "PowerPoint",
  jpg: "Photo", jpeg: "Photo", png: "Picture", heic: "Photo", svg: "Picture", webp: "Picture", mp3: "Audio", m4a: "Audio", wav: "Audio",
  mp4: "Video", mov: "Video", mts: "Video", zip: "Zip", rar: "Zip", eml: "Email", txt: "Text", md: "Text",
};
const ending = (name) => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase();
export const kindOf = (name) => { const e = ending(name); return e ? KIND[e] ?? e.toUpperCase() : "File"; };
/** The name without an ending the kind already says. */
export const bare = (name) => (KIND[ending(name)] ? name.slice(0, name.lastIndexOf(".")).trim() || name : name);

const ID = /^[\w-]{15,60}$/;
export const fileLink = (id) => (ID.test(id ?? "") ? `https://drive.google.com/open?id=${id}` : null);
export const folderLink = (id) => (ID.test(id ?? "") ? `https://drive.google.com/drive/folders/${id}` : null);
export const leaf = (path) => path.split("/").at(-1);

/** Small letters, no accents, and punctuation as spaces, so "bank-statement_Sept" matches "bank statement". */
export const plain = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const ready = new WeakMap(); // each list is prepared once, not on every key press
function prepared(data) {
  let l = ready.get(data);
  if (!l) ready.set(data, l = (data.files ?? []).map((f) => { const path = data.folders?.[f.in]?.path ?? ""; const name = plain(f.name); return { ...f, path, plain: name, all: `${name} ${plain(path)} ${plain(kindOf(f.name))}` }; }));
  return l;
}

/** Files whose name, folder or kind holds every word. Those with all the words in the name come first, then the newest. */
export function find(data, text) {
  const words = plain(text).split(" ").filter(Boolean);
  if (!words.length) return [];
  const score = (f) => (words.every((w) => f.plain.includes(w)) ? 2 : words.some((w) => f.plain.includes(w)) ? 1 : 0);
  return prepared(data).filter((f) => words.every((w) => f.all.includes(w))).map((f) => [score(f), f])
    .sort(([a, x], [b, y]) => b - a || (y.date ?? "").localeCompare(x.date ?? "") || x.name.localeCompare(y.name, "en", { numeric: true })).map(([, f]) => f);
}

const inside = (path, parent) => (parent ? path.startsWith(`${parent}/`) : path !== "");
/** One folder: what it holds itself, and the folders in it with how many files are anywhere below. */
export function open(data, path) {
  const folders = data.folders ?? [];
  const files = prepared(data);
  const here = folders.find((f) => f.path === path);
  if (!here) return null;
  const depth = path ? path.split("/").length : 0;
  const count = (p) => files.filter((f) => f.path === p || inside(f.path, p)).length + folders.filter((f) => f.path === p || inside(f.path, p)).reduce((n, f) => n + (f.hidden ?? 0), 0);
  return {
    ...here,
    folders: folders.filter((f) => inside(f.path, path) && f.path.split("/").length === depth + 1).map((f) => ({ ...f, count: count(f.path) })).filter((f) => f.count),
    files: files.filter((f) => f.path === path).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })),
  };
}
