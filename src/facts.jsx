import { useEffect, useState } from "react";
import { reduced } from "./bits.jsx";
import { daysInMonth, fmt, pad } from "./lib/dates.mjs";
import { isWhen } from "./lib/renewals.mjs";

const MONTHS = Array.from({ length: 12 }, (_, i) => fmt(`2027-${pad(i + 1)}-01`, { month: "long" }));

/** A labelled line that can also be emptied. Saves on Enter or when you leave it; Escape cancels. */
export function Fact({ label, value = "", onSave, ...rest }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const save = (t) => { if (t.trim() !== value) onSave(t.trim()); };
  return <label><span>{label}</span><input className="pen" enterKeyHint="done" {...rest} value={v} onChange={(e) => setV(e.target.value)} onBlur={(e) => save(e.target.value)}
    onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); if (e.key === "Escape") setV(value); }} /></label>;
}

/** Month and year, with the day only if it's known. Saves once it makes a real date. */
export function When({ value = "", onSave, label }) {
  const parts = (s) => ({ m: s.slice(5, 7), y: s.slice(0, 4), d: s.slice(8) });
  const [p, setP] = useState(() => parts(value));
  useEffect(() => setP(parts(value)), [value]);
  const put = (next) => {
    const n = { ...p, ...next };
    if (n.d && n.m && /^\d{4}$/.test(n.y)) n.d = pad(Math.min(+n.d, daysInMonth(`${n.y}-${n.m}`)));
    setP(n);
    const s = `${n.y}-${n.m}${n.d ? `-${n.d}` : ""}`;
    if (!n.m && !n.y) { if (value) onSave(""); } else if (n.y >= "2000" && isWhen(s) && s !== value) onSave(s);
  };
  return (
    <div className="when" role="group" aria-label={label}>
      <select aria-label="Month" value={p.m} onChange={(e) => put({ m: e.target.value })}><option value="">Month</option>{MONTHS.map((m, i) => <option key={m} value={pad(i + 1)}>{m}</option>)}</select>
      <input aria-label="Year" inputMode="numeric" maxLength={4} placeholder="Year" value={p.y} onChange={(e) => put({ y: e.target.value.replace(/\D/g, "") })} />
      <select aria-label="Day, if you know it" value={p.d} onChange={(e) => put({ d: e.target.value })}><option value="">Any day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={pad(i + 1)}>{i + 1}</option>)}</select>
    </div>
  );
}

/** On the phone the second page is further down, so bring what was opened into view, even from another section. */
export function useReveal(id) {
  useEffect(() => {
    if (!matchMedia("(max-width: 899px)").matches) return;
    const t = setTimeout(() => document.querySelector(".page.right")?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" }), 60);
    return () => clearTimeout(t);
  }, [id]);
}
export const Numbers = ({ on }) => (on ? <p className="error" role="alert">That looks like a document or card number. Leave numbers out: they’re on the scan in Google Drive.</p> : null);
