import { useEffect, useRef, useState } from "react";
import { filesChanged, getSync, list, read, urlFor, write } from "./store.js";
import { GRACE, drop, keep, shrink } from "./files.js";
import { attached, attachLink, attachPath, detach, insert, isImage, opensAs } from "./lib/attach.mjs";
import { newId } from "./lib/markdown.mjs";
import { isoDay } from "./lib/dates.mjs";
import { Icon, slip } from "./bits.jsx";

const file = (n) => `notes/${n}.md`;

/** Save files on this device, then link them from the note at `at`, or at the end. */
export async function attach(note, chosen, at) {
  const links = [];
  const no = [];
  for (const f of chosen) {
    try {
      const { name, blob } = await shrink(f);
      const path = attachPath(name, isoDay(), newId());
      await keep(path, blob);
      links.push(attachLink(note, path, name));
    } catch (e) { no.push(e.message === "too big" ? `${f.name} is over 10 MB. Keep it in Google Drive and paste its link here.` : e.message); }
  }
  if (links.length) { const now = read(file(note)) ?? ""; write(file(note), insert(now, links, Math.min(at ?? now.length, now.length))); filesChanged(); }
  if (no.length) slip(no[0]);
  else if (links.length) slip(links.length > 1 ? `${links.length} files added` : "File added");
  return links.length;
}
/** The files only this note uses. */
export const onlyHere = (note, text) => {
  const others = list("notes/").filter((p) => p !== file(note)).map((p) => read(p)).join("\n");
  return attached(text).map((a) => a.path).filter((p) => !others.includes(p));
};
/** Remove files, and send that on once Undo has gone. Returns the undo. */
export function dropAll(paths) {
  if (!paths.length) return () => {};
  const back = drop(paths).then((undo) => { filesChanged(GRACE + 1000); return undo; }).catch(() => () => {});
  return () => back.then((undo) => undo()).then(() => filesChanged());
}

async function openFile(path, name) {
  let url = null;
  try { url = await urlFor(path); } catch (e) { return slip(e.message); }
  if (!url) return slip("That file hasn’t arrived here yet. Sync the device you added it on, then try again.");
  // Phones have no PDF viewer inside the browser, so the file goes to Downloads and opens from there.
  if (opensAs(path) && !/Android/i.test(navigator.userAgent) && window.open(url, "_blank")) return;
  const a = document.createElement("a");
  a.href = url; a.download = /\.[a-z0-9]{1,8}$/i.test(name) ? name : path.split("/").pop();
  a.click();
}
export const FileLink = ({ path, name, children }) => <button type="button" className="link file" onClick={() => openFile(path, name)}><Icon name="clip" />{children}</button>;

export function Picture({ path, name }) {
  const [url, set] = useState(undefined);
  const [big, setBig] = useState(false);
  const box = useRef(null);
  const { at } = getSync();
  useEffect(() => { let on = true; if (!url) urlFor(path).then((u) => on && set(u), () => on && set(null)); return () => { on = false; }; }, [path, at]);
  useEffect(() => { if (big) box.current?.showModal(); }, [big]);
  if (!url) return <span className="photo-wait" role={url === null ? undefined : "status"}>{url === null ? `${name}: this photo hasn’t arrived here yet.` : "Loading photo"}</span>;
  return (
    <>
      <button type="button" className="photo" aria-label={`Open ${name}`} onClick={() => setBig(true)}><img src={url} alt={name} /></button>
      {big && <dialog ref={box} className="viewer" aria-label={name} onClose={() => setBig(false)} onClick={() => box.current.close()}><img src={url} alt={name} /><button type="button" aria-label="Close"><Icon name="x" /></button></dialog>}
    </>
  );
}

export function Attach({ note, at, onAdded }) {
  const pick = useRef(null);
  const [busy, set] = useState(false);
  const add = async (e) => { const l = [...e.target.files]; e.target.value = ""; if (!l.length) return; set(true); if (await attach(note, l, at())) onAdded(); set(false); };
  return <><button type="button" className="text-btn" disabled={busy} onClick={() => pick.current.click()}><Icon name="clip" />{busy ? "Adding" : "Attach"}</button><input ref={pick} type="file" multiple hidden aria-label="Choose files" onChange={add} /></>;
}

/** While editing: what's attached, each with a way to remove it. */
export function Attached({ note, text }) {
  const all = attached(text);
  if (!all.length) return null;
  const remove = ({ path, name }) => {
    const undo = dropAll(onlyHere(note, text).filter((p) => p === path));
    write(file(note), detach(text, path));
    slip(`${name} removed`, () => { undo(); write(file(note), text); });
  };
  return <ul className="attached" aria-label="Files in this note">{all.map((a) => <li key={a.path}><Icon name={isImage(a.path) ? "photo" : "clip"} /><span>{a.name}</span><button type="button" className="text-btn" aria-label={`Remove ${a.name}`} onClick={() => remove(a)}>Remove</button></li>)}</ul>;
}
