import { dropFile, fetchFile, sendFile } from "./lib/github.mjs";
import { LIMIT, isImage, opensAs } from "./lib/attach.mjs";

// Photos and files are kept on the device in a database of their own, then sent to GitHub. `send` is "add" or
// "drop" while something waits, and missing once GitHub agrees.
let db = null;
let waiting = 0;
export const GRACE = 9000; // a removed file stays on GitHub until its Undo has gone
const ready = new Promise((ok) => {
  try {
    const r = indexedDB.open("planner-2027-files", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "path" }).createIndex("send", "send");
    r.onsuccess = () => { db = r.result; ok(); };
    r.onerror = () => ok();
  } catch { ok(); }
});
const tx = async (mode, fn) => {
  await ready;
  if (!db) throw new Error("This browser can’t save files.");
  return new Promise((ok, no) => { const t = db.transaction("files", mode); const r = fn(t.objectStore("files")); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(new Error("There’s no room on this device for that file.")); });
};
const get = (path) => tx("readonly", (s) => s.get(path));
const count = async () => { waiting = await tx("readonly", (s) => s.index("send").count()).catch(() => 0); };
const save = async (rec) => { await tx("readwrite", (s) => s.put(rec)); await count(); };
export const filesWaiting = () => waiting;
count();

/** Make a photo small enough to sync quickly. Redrawing it also leaves out where it was taken. */
export async function shrink(file) {
  if (!isImage(file.name) || /\.gif$/i.test(file.name) || (/\.png$/i.test(file.name) && file.size < 400000)) return { name: file.name, blob: file };
  let pic;
  try { pic = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { return { name: file.name, blob: file }; }
  const k = Math.min(1, 1800 / Math.max(pic.width, pic.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(pic.width * k)); c.height = Math.max(1, Math.round(pic.height * k));
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height);
  pic.close();
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  return blob ? { name: file.name.replace(/\.[^.]+$/, ".jpg"), blob } : { name: file.name, blob: file };
}
export async function keep(path, blob) {
  if (blob.size > LIMIT) throw new Error("too big");
  await save({ path, blob: new Blob([await blob.arrayBuffer()], { type: opensAs(path) ?? "application/octet-stream" }), send: "add", at: Math.random() });
}
/** Remove files here and on GitHub. Returns a way to put them back. */
export async function drop(paths) {
  const was = (await Promise.all(paths.map(get))).filter(Boolean);
  for (const path of paths) await save({ path, send: "drop", at: Math.random(), after: Date.now() + GRACE });
  return async () => {
    for (const path of paths) {
      const w = was.find((r) => r.path === path);
      if (w?.blob) await save({ ...w, send: "add", at: Math.random() });
      else if ((await get(path))?.send) { await tx("readwrite", (s) => s.delete(path)); await count(); } // never opened here, and not removed from GitHub yet
    }
  };
}
/** After disconnecting, everything counts as unsent, so another repository gets it too. */
export async function unsent() {
  const all = await tx("readonly", (s) => s.getAll());
  for (const r of all) r.blob ? await save({ ...r, send: "add", at: Math.random() }) : await tx("readwrite", (s) => s.delete(r.path));
  await count();
}

const base64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
export async function sendFiles(config) {
  await ready;
  if (!db) return;
  for (const { path, send, at, blob, after } of await tx("readonly", (s) => s.index("send").getAll())) {
    if (after > Date.now()) continue;
    send === "add" ? await sendFile(config, path, await base64(blob)) : await dropFile(config, path);
    const now = await get(path);
    if (now?.at !== at) continue; // changed while it was being sent: the next round sees to it
    if (send === "add") { const { send: _, ...rest } = now; await save(rest); } else { await tx("readwrite", (s) => s.delete(path)); await count(); }
  }
}

const urls = new Map();
/** The file as a blob: from this device, or from GitHub the first time. Null when neither has it. */
export async function fileBlob(path, config) {
  const here = await get(path).catch(() => null);
  if (here) return here.blob ?? null;
  if (!config?.repo || !config.token) return null;
  const bytes = await fetchFile(config, path);
  if (!bytes) return null;
  const blob = new Blob([bytes], { type: opensAs(path) ?? "application/octet-stream" });
  if (!(await get(path).catch(() => null))) await tx("readwrite", (s) => s.put({ path, blob })).catch(() => {});
  return blob;
}
export async function fileUrl(path, config) {
  if (urls.has(path)) return urls.get(path);
  const blob = await fileBlob(path, config);
  if (!blob) return null;
  if (!urls.has(path)) urls.set(path, URL.createObjectURL(blob));
  return urls.get(path);
}
