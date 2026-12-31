import { useEffect, useRef } from "react";
import { getSettings, setSettings } from "./store.js";
import { LOOKS } from "./looks/index.js";
import { Icon, slip } from "./bits.jsx";

export const styleLink = (l) => (location.protocol.startsWith("http") ? `${location.origin}${location.pathname.replace(/[^/]*$/, "")}${l.page}` : null);
async function send(l) {
  const url = styleLink(l);
  if (matchMedia("(pointer: coarse)").matches && navigator.share) { navigator.share({ title: `2027 planner: ${l.name}`, url }).catch(() => {}); return; }
  try { await navigator.clipboard.writeText(url); slip("Link copied. It opens an empty planner in this style"); } catch { slip(url); }
}
export function Styles() {
  const now = getSettings().style;
  return (
    <ul className="looks">{LOOKS.map((l) => (
      <li key={l.id} className={now === l.id ? "on" : ""}>
        <button type="button" className="look" aria-pressed={now === l.id} onClick={() => setSettings({ style: l.id })}><l.Art /><strong>{l.name}</strong><small>{l.blurb}</small></button>
        {styleLink(l) && <button type="button" className="link small" aria-label={`Share the ${l.name} style`} onClick={() => send(l)}>Share this style</button>}
      </li>))}</ul>
  );
}
export const DayNight = () => (
  <div className="chips" role="group" aria-label="Day or night">{[["auto", "Match device"], ["light", "Day"], ["dark", "Night"]].map(([k, n]) => <button type="button" key={k} className="chip" aria-pressed={getSettings().theme === k} onClick={() => setSettings({ theme: k })}>{n}</button>)}</div>
);
export function Picker({ open, onClose }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="picker" aria-label="Choose a style" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {open && <div><header><h2>Choose a style</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" /></button></header><DayNight /><Styles /></div>}
    </dialog>
  );
}
