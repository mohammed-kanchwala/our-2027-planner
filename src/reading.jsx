import { Fragment } from "react";
import { getSettings, list, read } from "./store.js";
import { blocks, gist, inline, resolve, split } from "./lib/notes.mjs";
import { FileLink, Picture } from "./attached.jsx";
import { isImage } from "./lib/attach.mjs";
import { Tick } from "./bits.jsx";

export const file = (t) => `notes/${t}.md`;
export const free = (t) => { let n = t; for (let i = 2; read(file(n)) !== null; i++) n = `${t} ${i}`; return n; };
export const names = () => list("notes/").map((p) => p.slice(6, -3)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

function Words({ text, name, go }) {
  const draw = (k, i) => {
    if (typeof k === "string") return k.split("\n").map((s, j) => <Fragment key={`${i}-${j}`}>{j > 0 && <br />}{s}</Fragment>);
    if (k.type === "code") return <code key={i}>{k.text}</code>;
    const kids = k.kids.map(draw);
    if (k.type !== "link") return <k.type key={i}>{kids}</k.type>;
    if (/^(https?:|mailto:|tel:)/i.test(k.href)) return <a key={i} href={k.href} target="_blank" rel="noreferrer">{kids}</a>;
    const path = /^[a-z][a-z\d+.-]*:|^[/#]/i.test(k.href) ? null : resolve(name, k.href);
    if (path?.startsWith("notes/") && path.endsWith(".md")) {
      const want = path.slice(6, -3);
      const to = read(path) !== null ? want : names().find((n) => split(n).title === split(want).title); // it may have moved since
      if (to) return <button type="button" className="link" key={i} onClick={() => go("notes", to)}>{kids}</button>;
    } else if (path?.startsWith("files/")) {
      const name = gist(k.kids.map((x) => (typeof x === "string" ? x : x.text ?? "")).join("")) || path.split("/").pop();
      return k.image && isImage(path) ? <Picture key={`${i}-${path}`} path={path} name={name} /> : <FileLink key={i} path={path} name={path.startsWith("files/notes/") ? name : path.split("/").pop()}>{kids}</FileLink>;
    } else if (path && getSettings().repo) return <a key={i} href={`https://github.com/${getSettings().repo}/blob/HEAD/${path.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noreferrer">{kids}</a>;
    return <Fragment key={i}>{kids}</Fragment>;
  };
  return inline(text).map(draw);
}

/** A note as you'd read it: headings, lists you can tick, tables and links. */
export function Read({ text, name, go, onCheck }) {
  const w = (t) => <Words text={t} name={name} go={go} />;
  return (
    <div className="read">
      {blocks(text).map((b, i) => {
        if (b.type === "head") return b.level < 3 ? <h2 key={i}>{w(b.text)}</h2> : <h3 key={i}>{w(b.text)}</h3>;
        if (b.type === "rule") return <hr key={i} />;
        if (b.type === "code") return <pre key={i} tabIndex={0}>{b.text}</pre>;
        if (b.type === "quote") return <blockquote key={i}>{w(b.text)}</blockquote>;
        if (b.type === "table") return <div className="scroll" key={i} tabIndex={0}><table>{b.head.some(Boolean) && <thead><tr>{b.head.map((c, j) => <th key={j}>{w(c)}</th>)}</tr></thead>}<tbody>{b.rows.filter((r) => r.some(Boolean)).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{w(c.replace(/<br\s*\/?>/gi, "\n"))}</td>)}</tr>)}</tbody></table></div>;
        if (b.type === "list") return <ul key={i}>{b.items.map((t) => <li key={t.line} className={t.check === null ? "" : `box ${t.check ? "done" : ""}`} style={{ "--d": t.depth }}>{t.check === null ? <i aria-hidden={!t.mark}>{t.mark || "•"}</i> : <Tick on={t.check} label={t.text} onChange={(v) => onCheck(t.line, v)} />}<div>{w(t.text)}</div></li>)}</ul>;
        return <p key={i}>{w(b.text)}</p>;
      })}
    </div>
  );
}
