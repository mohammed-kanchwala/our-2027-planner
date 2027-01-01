import { mergeFile } from "./merge.mjs";

export const MANAGED = /^(tasks\.md|goals\.json|habits\.json|money\.json|gym\.json|renewals\.json|documents\.json|files\.json|reminders\.json|inbox\.json|wishes\.json|clients\.json|drive\.json|bond\/\d{4}-\d{2}\.json|(daily|notes|reviews)\/.+\.md)$/;

/** Joint goals and the shared wish list live in a repository of their own. Neither sync can read the other's files. */
export const TOGETHER = /^together\.json$/;

export class SyncError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** The id git gives a file's contents (SHA-1). Plain JS, so it also works outside secure contexts. */
export function blobSha(text) {
  const body = new TextEncoder().encode(text);
  const head = new TextEncoder().encode(`blob ${body.length}\0`);
  const len = head.length + body.length;
  const buf = new Uint8Array(((len + 8) >> 6 << 6) + 64);
  buf.set(head); buf.set(body, head.length); buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(buf.length - 8, Math.floor(len / 2 ** 29)); dv.setUint32(buf.length - 4, (len << 3) >>> 0);
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Uint32Array(80);
  const rot = (x, n) => (x << n) | (x >>> (32 - n));
  for (let o = 0; o < buf.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 80; i++) w[i] = rot(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1]
        : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6];
      const t = (rot(a, 5) + f + e + k + w[i]) | 0;
      [e, d, c, b, a] = [d, c, rot(b, 30), a, t];
    }
    h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e].map((x) => x >>> 0);
  }
  return h.map((x) => x.toString(16).padStart(8, "0")).join("");
}

function client({ token, repo }, fetchFn) {
  return async (method, path, { body, raw, bytes, allow = [] } = {}) => {
    let res;
    try {
      res = await fetchFn(`https://api.github.com/repos/${repo}${path}`, {
        method,
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: raw || bytes ? "application/vnd.github.raw+json" : "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(body && { "Content-Type": "application/json" }),
        },
        body: body && JSON.stringify(body),
      });
    } catch { throw new SyncError("offline", "Can’t reach GitHub. Your changes are saved on this device."); }
    if (allow.includes(res.status)) return { status: res.status };
    if (res.status === 401) throw new SyncError("token", "GitHub didn’t accept the token. It may have expired. Paste in a new one.");
    if (res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0"))
      throw new SyncError("limit", "GitHub has asked us to slow down. Sync will try again shortly.");
    if (res.status === 403) throw new SyncError("access", "This token can’t write to the repository. Give it Contents: Read and write.");
    if (res.status === 404) throw new SyncError("missing", "GitHub can’t show this token that repository. Check that the name is exact, and that the token’s Repository access includes it.");
    if (!res.ok) throw new SyncError("github", `GitHub returned an error (${res.status}). Sync will try again.`);
    return bytes ? res.arrayBuffer() : raw ? res.text() : res.json();
  };
}

/**
 * One full sync. `files` maps path -> { text, base, baseSha }: text null means deleted here,
 * base is the version last agreed with GitHub. Returns new records; never mutates the input.
 */
export async function syncOnce(config, files, { fetchFn = (...a) => fetch(...a), device = "planner", managed = MANAGED } = {}) {
  files = Object.fromEntries(Object.entries(files).filter(([p]) => managed.test(p))); // nothing else can leave this device
  const api = client(config, fetchFn);
  const info = await api("GET", "");
  // Checked every time: if the repository is ever made public, stop sending journals and money to it.
  if (!info.private) throw new SyncError("public", "That repository is public, so anyone could read it. Make it private, then sync again.");
  if (info.permissions && !info.permissions.push) throw new SyncError("access", "This token can’t write to the repository. Give it Contents: Read and write.");
  const branch = info.default_branch || "main";

  for (let attempt = 0; attempt < 6; attempt++) {
    const ref = await api("GET", `/git/ref/heads/${branch}`, { allow: [404, 409] });
    if (ref.status) {
      await api("PUT", "/contents/README.md", { allow: [409, 422], body: { message: "Start planner", content: btoa(managed === TOGETHER ? "# Our 2027 goals\n\nJoint goals and a shared wish list. Written by the planner app.\n" : "# My 2027 planner\n\nNotes, tasks, goals, habits, money and renewals. Written by the planner app.\n") } });
      continue;
    }
    const head = ref.object.sha;
    const commit = await api("GET", `/git/commits/${head}`);
    const tree = await api("GET", `/git/trees/${commit.tree.sha}?recursive=1`);
    if (tree.truncated) throw new SyncError("github", "This repository is too large to sync. Use one that only holds your planner.");
    const remote = new Map(tree.tree.filter((e) => e.type === "blob" && managed.test(e.path)).map((e) => [e.path, e.sha]));

    const paths = [...new Set([...Object.keys(files), ...remote.keys()])];
    const next = {};
    const work = paths.map((path) => async () => {
      const rec = files[path] ?? { text: null, base: null, baseSha: null };
      const sha = remote.get(path) ?? null;
      if (sha === rec.baseSha) { next[path] = { ...rec }; return; }
      const theirs = sha ? await api("GET", `/git/blobs/${sha}`, { raw: true }) : null;
      next[path] = { text: mergeFile(path, rec.base, rec.text, theirs), base: theirs, baseSha: sha };
    });
    await Promise.all(Array.from({ length: 6 }, async () => { while (work.length) await work.shift()(); }));

    const dirty = paths.filter((p) => next[p].text !== next[p].base);
    if (dirty.length) {
      const made = await api("POST", "/git/trees", { body: { base_tree: commit.tree.sha, tree: dirty.map((path) => ({
        path, mode: "100644", type: "blob", ...(next[path].text === null ? { sha: null } : { content: next[path].text }) })) } });
      const names = [...new Set(dirty.map((p) => p.split(/[/.]/)[0]))].join(", ");
      const c = await api("POST", "/git/commits", { body: { message: `Update ${names} from ${device}`, tree: made.sha, parents: [head] } });
      const moved = await api("PATCH", `/git/refs/heads/${branch}`, { allow: [409, 422], body: { sha: c.sha, force: false } });
      if (moved.status) { await new Promise((r) => setTimeout(r, 150 * (attempt + 1) * Math.random())); continue; } // another device got there first: merge again
      for (const p of dirty) next[p] = { text: next[p].text, base: next[p].text, baseSha: next[p].text === null ? null : blobSha(next[p].text) };
    }
    for (const p of paths) if (next[p].text === null && next[p].base === null) next[p] = null;
    return { files: next, pushed: dirty.length };
  }
  throw new SyncError("busy", "Another device is syncing right now. This one will try again shortly.");
}

const inRepo = (path) => `/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
const real = (...a) => fetch(...a);
/** Another device can commit in the same second, so a refused change is tried again. */
async function insist(fn) {
  for (let i = 0; i < 5; i++) { if ((await fn())?.status !== 409) return; await new Promise((r) => setTimeout(r, 200 * (i + 1) * (0.5 + Math.random()))); }
  throw new SyncError("busy", "Another device is syncing right now. This one will try again shortly.");
}
/** Save one attached file. A path is never reused, so one that's already there was sent before. */
export async function sendFile(config, path, content, fetchFn = real) {
  const api = client(config, fetchFn);
  const info = await api("GET", "");
  if (!info.private) throw new SyncError("public", "That repository is public, so anyone could read it. Make it private, then sync again.");
  await insist(async () => {
    const r = await api("PUT", inRepo(path), { allow: [409, 422], body: { message: `Add a file from ${config.device || "planner"}`, content } });
    // 422 can mean "already there" or "refused". Only the first counts as sent.
    if (r.status === 422 && (await api("GET", inRepo(path), { allow: [404] })).status) throw new SyncError("github", "GitHub refused one of your files. It’s still saved on this device.");
    return r;
  });
}
export async function dropFile(config, path, fetchFn = real) {
  const api = client(config, fetchFn);
  await insist(async () => {
    const f = await api("GET", inRepo(path), { allow: [404] });
    return f.sha ? api("DELETE", inRepo(path), { allow: [404, 409], body: { message: `Remove a file from ${config.device || "planner"}`, sha: f.sha } }) : null;
  });
}
/** The bytes of a file, or null when the repository doesn't have it. */
export async function fetchFile(config, path, fetchFn = real) {
  const r = await client(config, fetchFn)("GET", inRepo(path), { bytes: true, allow: [404] });
  return r.status ? null : r;
}

/** Fold a finished sync into files that may have been edited while it ran. */
export function applySync(current, snapshot, result) {
  const out = { ...current };
  for (const [path, rec] of Object.entries(result)) {
    const now = current[path]?.text ?? null;
    const then = snapshot[path]?.text ?? null;
    const done = rec ?? { text: null, base: null, baseSha: null };
    const text = now === then ? done.text : mergeFile(path, then, now, done.text);
    if (text === null && done.base === null) delete out[path];
    else out[path] = { ...done, text };
  }
  return out;
}

/** Private repositories this token can open besides the shared one. An invite carries the token,
 *  so it must open what you share and nothing else. */
export async function reachesFurther({ token, repo, own }, fetchFn = (...a) => fetch(...a)) {
  const get = (path) => fetchFn(`https://api.github.com${path}`, { cache: "no-store", headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } });
  try {
    const names = new Set(own ? [own] : []);
    const all = await get("/user/repos?visibility=private&per_page=100");
    if (all.ok) for (const r of await all.json()) names.add(r.full_name);
    const others = [...names].filter((n) => n.toLowerCase() !== repo.toLowerCase());
    const hits = await Promise.all(others.slice(0, 20).map(async (n) => ((await get(`/repos/${n}`)).ok ? n : null)));
    return hits.filter(Boolean);
  } catch { throw new SyncError("offline", "Can’t reach GitHub to check the token. Try again when you’re online."); }
}
