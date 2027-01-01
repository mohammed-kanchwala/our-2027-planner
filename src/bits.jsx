import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { look } from "./looks/index.js";

export const AREAS = { career: "Career and learning", health: "Health and fitness", money: "Money and travel", family: "Home and family", faith: "Spiritual" };
export const Area = ({ id }) => (AREAS[id] ? <span className={`area ${id}`}>{AREAS[id]}</span> : null);
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

const MARKS = {
  run: "M5 17l5-3 2 3 1 5M12 10l4 3h4M12 10l-4 1-2 3M12 10l-2 5M14.500 5.500a1.500 1.500 0 1 0 .01 0",
  moon: "M19 14.500A8 8 0 1 1 10 5a6.500 6.500 0 0 0 9 9.500z",
  book: "M12 7v13M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2z",
  pen: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4",
  pound: "M17 7.500A4 4 0 0 0 9.500 9.500C9.500 13 11 15 7 20h11M7 13.500h7",
  drop: "M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z",
  leaf: "M5 20C5 10 10 5 20 4c0 11-5 15-12 14M5 20c2-5 5-8 9-10",
  star: "M12 4l2.500 5.300 5.500.700-4 4 1 5.700L12 17l-5 2.700 1-5.700-4-4 5.500-.700z",
};
export const markNames = Object.keys(MARKS);
export const Mark = ({ name }) => <svg className="mark" viewBox="0 0 24 24" aria-hidden="true"><path d={MARKS[name] ?? MARKS.star} /></svg>;

const ICONS = {
  star: "M12 4l2.500 5.300 5.500.700-4 4 1 5.700L12 17l-5 2.700 1-5.700-4-4 5.500-.700z",
  drive: "M7 18a4 4 0 0 1-.500-7.970A6 6 0 0 1 18 9.500a4.250 4.250 0 0 1 0 8.500M12 20v-8M9 14.500l3-3 3 3",
  photo: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500a1 1 0 1 0 0-.01",
  page: "M6 3h9l4 4v14H6zM9 11h7M9 15h7", today: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4", tasks: "M4 7l2 2 3-4M12 7h8M4 16l2 2 3-4M12 16h8",
  goals: "M6 21V4M6 5h12l-3 4 3 4H6", pen: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", habits: "M8 4h8v4l-2 4h-4L8 8zM5 16h14v4H5zM10 12v4M14 12v4", clip: "M19 11l-7.500 7.500a4.500 4.500 0 0 1-6.400-6.400l8-8a3 3 0 0 1 4.300 4.300l-8 8a1.500 1.500 0 0 1-2.200-2.200L14 7.500", more: "M5 7h14M5 12h14M5 17h14",
  together: "M8 11a3.500 3.500 0 1 0 0-.01M2.500 20c0-4 2.500-6 5.500-6s5.500 2 5.500 6M16 11a3 3 0 1 0 0-.01M15.500 14c3.500-.500 6 1.500 6 5", left: "M14 6l-6 6 6 6", right: "M10 6l6 6-6 6", x: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", bin: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
};
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;

/** A tick box in the margin. The tick is drawn like a pen stroke that overshoots the box. */
export function Tick({ on, label, onChange }) {
  const Art = look().TickArt;
  return (
    <button type="button" className="tick" role="checkbox" aria-checked={on} aria-label={label} onClick={(e) => { buzz(on ? 4 : 10); look().cheer?.(on ? "untick" : "tick", e.currentTarget); onChange(!on); }}>
      {Art ? <Art on={on} /> : <svg viewBox="0 0 30 30" aria-hidden="true"><path className="box" d="M5 8.500c5-.600 11-.500 17 0 .400 5 .300 10-.200 16-5 .500-11 .400-16.600 0C4.700 19 4.600 13 5 8.500z" /><path className="stroke" d="M8 16c2 2 4 4.500 5 7C16 15 21 8 29 3" pathLength="1" /></svg>}
    </button>
  );
}

const pencil = document.createElement("canvas").getContext("2d"); // measures text, so a strike is as long as the words

/** Text that edits in place, in pen. Saves on Enter or when you leave the line; Escape cancels. */
export function Line({ value, onSave, label, placeholder, className = "", clearOnSave, autoFocus, wrap, ...rest }) {
  const [v, setV] = useState(value ?? "");
  const cancel = useRef(false);
  const ref = useRef(null);
  // Long titles wrap onto as many ruled lines as they need.
  const fit = () => { const t = ref.current; if (!wrap || !t) return; t.style.height = "32px"; const n = Math.max(1, Math.round(t.scrollHeight / 32)); t.style.height = `${n * 32}px`; t.parentElement.classList.toggle("multi", n > 1); pencil.font = getComputedStyle(t).font; t.parentElement.style.setProperty("--w", `${pencil.measureText(t.value).width + 8}px`); };
  useLayoutEffect(fit, [v]);
  useEffect(() => { if (!wrap) return; document.fonts?.ready.then(fit); addEventListener("resize", fit); return () => removeEventListener("resize", fit); }, []);
  const Tag = wrap ? "textarea" : "input";
  useEffect(() => setV(value ?? ""), [value]);
  const save = () => {
    if (cancel.current) { cancel.current = false; return; }
    const t = v.trim();
    if (clearOnSave) { if (t) { onSave(t); setV(""); } } else if (t && t !== value) onSave(t);
    else if (!t && value) setV(value);
  };
  return (
    <Tag ref={ref} rows={wrap ? 1 : undefined} {...rest} className={`pen line ${className}`} value={v} aria-label={label} placeholder={placeholder} autoFocus={autoFocus} enterKeyHint="done"
      onChange={(e) => setV(e.target.value.replace(/\n/g, " "))} onBlur={() => !clearOnSave && save()}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); clearOnSave ? save() : e.currentTarget.blur(); }
        if (e.key === "Escape") { cancel.current = !clearOnSave; setV(value ?? ""); e.currentTarget.blur(); }
      }} />
  );
}

/** A writing area that grows by whole ruled lines. */
export function Writing({ value, onChange, label, placeholder, rows = 3, bare }) {
  const ref = useRef(null);
  const id = useId();
  const fit = () => { const t = ref.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.max(rows, Math.round(t.scrollHeight / 32)) * 32}px`; } };
  useLayoutEffect(fit, [value, rows]);
  useEffect(() => { document.fonts?.ready.then(fit); addEventListener("resize", fit); return () => removeEventListener("resize", fit); }, []);
  const area = <textarea id={id} ref={ref} className="pen writing" rows={rows} value={value} aria-label={bare ? label : undefined} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
  return bare ? area : <div className="field"><label className="head" htmlFor={id}>{label}</label>{area}</div>;
}

/** An ink ring drawn round something you finished. */
export const Ring = ({ on }) => <svg className={`ring ${on ? "on" : ""}`} viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M150 14C100-2 20 8 9 55c-9 42 60 58 112 52 48-5 76-30 70-60C185 18 130 6 78 16" /></svg>;

let say = () => {};
export const slip = (text, undo, label = "Undo") => say({ text, undo, label, id: Date.now() + Math.random() });
export function Slip() {
  const [s, set] = useState(null);
  say = set;
  useEffect(() => { if (!s) return; const t = setTimeout(() => set(null), 7000); return () => clearTimeout(t); }, [s]);
  return <div className="slip-wrap" role="status">{s && <div className="slip" key={s.id}><span>{s.text}</span>{s.undo && <button type="button" onClick={() => { s.undo(); set(null); }}>{s.label}</button>}</div>}</div>;
}
