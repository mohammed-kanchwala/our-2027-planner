import { useSyncExternalStore } from "react";
import { syncOnce, applySync, reachesFurther, MANAGED, TOGETHER } from "./lib/github.mjs";
import { parseTasks, buildTasks, parseSections, buildSections } from "./lib/markdown.mjs";
import { buildJson } from "./lib/merge.mjs";
import { fileBlob, fileUrl, filesWaiting, sendFiles, unsent } from "./files.js";

// Every change is saved on this device first. GitHub is a second copy, brought together by syncOnce().
let files = {};
let settings = { theme: "auto", style: "paper", sound: true };
let version = 0;
let db = null;
const listeners = new Set();
const channel = "BroadcastChannel" in globalThis ? new BroadcastChannel("planner-2027") : null;
export const storage = { ok: true };

const emit = () => { version++; listeners.forEach((l) => l()); };
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const useStore = () => useSyncExternalStore(subscribe, () => version);

const openDb = () => new Promise((ok, no) => {
  const r = indexedDB.open("planner-2027", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("files"); r.result.createObjectStore("meta"); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const readAll = () => new Promise((ok, no) => {
  const out = {};
  const tx = db.transaction(["files", "meta"]);
  tx.objectStore("files").openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { out[c.key] = c.value; c.continue(); } };
  const s = tx.objectStore("meta").get("settings");
  tx.oncomplete = () => ok({ files: out, settings: s.result });
  tx.onerror = () => no(tx.error);
});
function persist(paths, withSettings = false) {
  if (!db) return;
  try {
    const tx = db.transaction(["files", "meta"], "readwrite");
    for (const p of paths) files[p] ? tx.objectStore("files").put(files[p], p) : tx.objectStore("files").delete(p);
    if (withSettings) tx.objectStore("meta").put(settings, "settings");
    tx.oncomplete = () => channel?.postMessage("changed");
    tx.onerror = tx.onabort = () => { storage.ok = false; emit(); };
  } catch { storage.ok = false; emit(); }
}

export async function load() {
  try {
    db = await openDb();
    const s = await readAll();
    files = s.files;
    settings = { ...settings, ...s.settings };
    navigator.storage?.persist?.().catch(() => {});
  } catch { storage.ok = false; }
  channel?.addEventListener("message", async () => { const s = await readAll(); files = s.files; settings = { ...settings, ...s.settings }; emit(); });
  own.start();
  shared.start();
  addEventListener("online", syncAll);
  addEventListener("focus", syncAll);
  document.addEventListener("visibilitychange", syncAll); // also pushes when the phone app is put away
  setInterval(() => document.visibilityState === "visible" && syncAll(), 60000);
  emit();
}

export const read = (path) => files[path]?.text ?? null;
export const list = (prefix) => Object.keys(files).filter((p) => p.startsWith(prefix) && files[p].text !== null).sort();
export const isEmpty = () => !Object.values(files).some((f) => f.text !== null);
export function write(path, text) {
  const rec = files[path] ?? { base: null, baseSha: null };
  if ((rec.text ?? null) === text) return;
  files = { ...files, [path]: { ...rec, text } };
  if (text === null && rec.base === null) delete files[path];
  persist([path]);
  emit();
  (TOGETHER.test(path) ? shared : own).later();
}

// Parsed views, cached until the text changes.
const cache = new Map();
function parsed(path, fn, fallback) {
  const text = read(path);
  const hit = cache.get(path);
  if (hit && hit.text === text) return hit.value;
  let value;
  try { value = text === null ? fallback : fn(text); } catch { value = fallback; }
  cache.set(path, { text, value });
  return value;
}
const EMPTY = { goals: { goals: [] }, habits: { habits: [], log: {} }, money: { cards: [], pots: [] }, gym: { days: {} }, renewals: { items: [] }, wishes: { items: [] }, clients: { items: [] }, documents: { items: [] }, files: { folders: [], files: [] }, reminders: { devices: [] }, inbox: { items: [] }, drive: {}, together: { people: [], goals: [], wishes: [] } };
export const tasks = () => parsed("tasks.md", parseTasks, [{ id: "head", line: "# Tasks" }]);
export const json = (name) => parsed(`${name}.json`, (t) => ({ ...EMPTY[name], ...JSON.parse(t) }), EMPTY[name]);
export const sections = (path) => parsed(path, parseSections, []);
export const setTasks = (fn) => write("tasks.md", buildTasks(fn(tasks())));
export const setJson = (name, fn) => {
  if (read(`${name}.json`) !== null) try { JSON.parse(read(`${name}.json`)); } catch { return; } // never overwrite a file we can't read
  write(`${name}.json`, buildJson(fn(structuredClone(json(name)))));
};
export const setSections = (path, l) => write(path, l.some((s) => s.body.trim()) ? buildSections(l) : null);

export const getSettings = () => settings;
export function setSettings(patch) { settings = { ...settings, ...patch }; persist([], true); emit(); }

const STOP = new Set(["token", "access", "missing", "public", "wide"]); // needs a person, so don't keep retrying

/** One repository kept in step with the files it owns. `config` reads its settings, `save` changes them. */
function channelTo({ managed, config, save, lock, extra }) {
  let sync = { state: "off", message: "", at: null };
  let timer = 0;
  let running = false;
  let again = false;
  let fails = 0;
  const mine = () => Object.entries(files).filter(([p]) => managed.test(p));
  const self = {
    get: () => sync,
    pending: () => mine().filter(([, f]) => f.text !== f.base).length + (extra?.waiting() ?? 0),
    start() { if (config()?.repo) { sync = { state: "waiting", message: "", at: config().lastSync ?? null }; self.now(); } },
    later(ms = 3000) { if (config()?.repo && !STOP.has(sync.code)) { clearTimeout(timer); timer = setTimeout(self.now, ms); } },
    async now(force) {
      const c = config();
      if (!c?.repo || !c.token || (STOP.has(sync.code) && force !== true)) return;
      if (running) { again = true; return; }
      running = true;
      clearTimeout(timer);
      sync = { ...sync, state: "syncing" };
      emit();
      try {
        const run = async () => {
          const snapshot = files;
          const r = await syncOnce(c, snapshot, { device: c.device || "planner", managed });
          if (config()?.repo !== c.repo) return; // disconnected while this ran
          const before = files;
          files = applySync(files, snapshot, r.files);
          persist([...new Set([...Object.keys(before), ...Object.keys(files)])].filter((p) => before[p] !== files[p]));
          await extra?.send(c);
        };
        await (navigator.locks ? navigator.locks.request(lock, run) : run()); // one tab at a time
        fails = 0;
        const at = Date.now();
        if (config()?.repo) { save({ lastSync: at }); sync = { state: "synced", message: "", at }; }
      } catch (e) {
        fails++;
        sync = { state: e.code === "offline" ? "offline" : "error", code: e.code, message: e.message, at: sync.at };
        self.later(Math.min(300000, 5000 * 2 ** fails));
      }
      running = false;
      emit();
      if (again || (sync.state === "synced" && self.pending())) { again = false; self.later(1500); }
    },
    async connect(patch) {
      save(patch);
      sync = { state: "waiting", message: "", at: null };
      await self.now(true);
      return sync;
    },
    disconnect() {
      // Forget what GitHub had, so reconnecting merges instead of deleting.
      const paths = mine().map(([p]) => p);
      const next = { ...files };
      for (const p of paths) next[p].text === null ? delete next[p] : (next[p] = { text: next[p].text, base: null, baseSha: null });
      files = next;
      sync = { state: "off", message: "", at: null };
      persist(paths);
      save(null);
      extra?.reset();
    },
  };
  return self;
}
const own = channelTo({ managed: MANAGED, lock: "planner-sync", extra: { waiting: filesWaiting, send: sendFiles, reset: () => unsent().catch(() => {}) }, config: () => settings, save: (p) => setSettings(p ?? { repo: null, token: null, lastSync: null }) });
const shared = channelTo({ managed: TOGETHER, lock: "together-sync", config: () => settings.together && { device: settings.me?.name, ...settings.together }, save: (p) => setSettings({ together: p && { ...settings.together, ...p } }) });
const syncAll = () => { own.now(); shared.now(); };
export const getSync = own.get;
export const pending = own.pending;
export const syncNow = own.now;
/** Call after adding or removing a file: shows it as waiting, then sends it. */
export const filesChanged = (ms = 500) => { emit(); own.later(ms); };
export const urlFor = (path) => fileUrl(path, settings);
export const blobFor = (path) => fileBlob(path, settings);
export const disconnect = own.disconnect;
export const getShared = shared.get;
export const sharedPending = shared.pending;
export const syncShared = shared.now;
export const leaveShared = shared.disconnect;

const repoName = (r) => r.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$|\/+$/g, "");
export const connect = ({ repo, token, device }) => own.connect({ repo: repoName(repo), token: token.trim(), device });

/** Refuses a token that opens anything besides what you share, because the invite passes it on. */
export async function checkToken(repo, token) {
  const more = await reachesFurther({ repo, token, own: settings.repo });
  if (more.length) throw new Error(`This token can also open ${more[0]}${more.length > 1 ? ` and ${more.length - 1} more` : ""}. Make one that only includes ${repo}, so your invite can’t open anything else.`);
}
export async function connectShared({ repo, token }) {
  repo = repoName(repo);
  token = token.trim();
  if (settings.repo && settings.repo.toLowerCase() === repo.toLowerCase()) throw new Error("That’s the repository with your own planner. What you share needs a separate one.");
  await checkToken(repo, token);
  const s = await shared.connect({ repo, token });
  if (s.state !== "synced") { const m = s.message; shared.disconnect(); throw new Error(m || "That didn’t work. Try again."); }
}
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function readInvite(text) {
  try {
    const raw = atob(text.trim().replace(/^.*#\/join\//s, "").replace(/-/g, "+").replace(/_/g, "/"));
    const v = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    if (/^[\w.-]+\/[\w.-]+$/.test(v.r) && typeof v.t === "string" && v.t) return { repo: v.r, token: v.t, from: String(v.f ?? "").slice(0, 40) };
  } catch { /* not an invite */ }
  return null;
}
export async function makeInvite() {
  const { repo, token } = settings.together;
  await checkToken(repo, token); // again, in case your own planner was connected later
  return `${location.origin}${location.pathname.replace(/[^/]*$/, "")}#/join/${b64(JSON.stringify({ r: repo, t: token, f: settings.me?.name ?? "" }))}`;
}
export async function join(invite, name) {
  const me = settings.me ?? { id: Math.random().toString(36).slice(2, 8) };
  setSettings({ me: { ...me, name } });
  const s = await shared.connect({ repo: invite.repo, token: invite.token });
  if (s.state !== "synced") { const m = s.message; shared.disconnect(); throw new Error(m || "That didn’t work. Ask for a new invite."); }
  meet();
}
/** Put yourself on the list of people, once. */
export function meet(name) {
  if (name) setSettings({ me: { id: settings.me?.id ?? Math.random().toString(36).slice(2, 8), name } });
  const { me } = settings;
  if (me && json("together").people.find((p) => p.id === me.id)?.name !== me.name)
    setJson("together", (d) => { const p = d.people.find((x) => x.id === me.id); p ? (p.name = me.name) : d.people.push(me); return d; });
}

export const exportFile = () => JSON.stringify({ planner: 1, files: Object.fromEntries(Object.entries(files).filter(([p, f]) => f.text !== null && p !== "reminders.json").map(([p, f]) => [p, f.text])) }, null, 1); // reminders.json only works for the devices in it
export function importFile(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("That isn’t a planner file. Choose one ending in .planner.json."); }
  const entries = Object.entries(data?.files ?? {}).filter(([p, t]) => (MANAGED.test(p) || TOGETHER.test(p)) && !p.includes("..") && typeof t === "string");
  if (!data?.planner || !entries.length) throw new Error("That isn’t a planner file. Choose one ending in .planner.json.");
  for (const [p, t] of entries) if (p.endsWith(".json")) JSON.parse(t);
  entries.forEach(([p, t]) => write(p, t));
  return entries.length;
}
