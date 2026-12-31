import css from "./synth.css?inline";
import { useEffect, useRef, useState } from "react";
import { getSettings, json, setSettings } from "../store.js";
import { addDays, monday } from "../lib/dates.mjs";
import { due } from "../lib/habits.mjs";
import { centre, curtain, put } from "./fx.jsx";

let ac = null;
const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880]; // no two of these clash
/** Only ever plays because you pressed something, and never when the switch is off. */
export function note(n, { type = "triangle", at = 0, long = 0.22, loud = 0.12 } = {}) {
  if (!getSettings().sound) return;
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") ac.resume();
    const t = ac.currentTime + at;
    const [o, g] = [ac.createOscillator(), ac.createGain()];
    o.type = type; o.frequency.value = SCALE[((n % SCALE.length) + SCALE.length) % SCALE.length];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + long + 0.02);
  } catch { /* no audio here */ }
}
const voice = (id) => [...(id ?? "")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 3) % 8;

function Stage({ so, today }) {
  const { habits, log } = json("habits");
  const live = habits.filter((h) => !h.archived);
  const from = monday(today);
  const [step, setStep] = useState(-1);
  const timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  const play = () => {
    clearInterval(timer.current);
    if (step >= 0) { setStep(-1); return; }
    let i = 0;
    const tick = () => {
      if (i >= 14) { clearInterval(timer.current); setStep(-1); return; }
      const d = i % 7;
      setStep(d);
      const hit = live.filter((h) => log[addDays(from, d)]?.[h.id]);
      hit.forEach((h) => note(live.indexOf(h) * 2, { type: "square", loud: 0.05, long: 0.28 }));
      if (!hit.length) note(0, { type: "sine", loud: 0.03, long: 0.05 });
      i++;
    };
    tick();
    timer.current = setInterval(tick, 260);
  };
  const { sound } = getSettings();
  return (
    <div className="deck">
      <div className="lcd">
        <p className="big">{String(so.done).padStart(2, "0")}<i>/</i>{String(so.total).padStart(2, "0")}</p>
        <div className="grid7" aria-hidden="true">{(live.length ? live.slice(0, 6) : [{ id: "x" }]).map((h) => <div key={h.id}>{Array.from({ length: 7 }, (_, d) => <i key={d} className={`${log[addDays(from, d)]?.[h.id] ? "on" : ""} ${due(h, addDays(from, d)) ? "" : "rest"} ${step === d ? "head" : ""}`} />)}</div>)}</div>
        <p className="msg">{!so.total ? "Nothing queued today" : so.full ? "All played. Nice set" : `${so.total - so.done} left to play today`}</p>
      </div>
      <div className="knobs" aria-hidden="true">{[so.total ? so.done / so.total : 0, Math.min(1, so.ever / 100)].map((v, i) => <span key={i} className={`knob k${i}`} style={{ "--a": `${-135 + v * 270}deg` }}><i /></span>)}</div>
      <div className="deck-btns">
        <button type="button" className="play" aria-pressed={step >= 0} onClick={play}><svg viewBox="0 0 24 24" aria-hidden="true">{step >= 0 ? <path d="M6 6h12v12H6z" /> : <path d="M7 4l13 8-13 8z" />}</svg>{step >= 0 ? "Stop" : "Play my week"}</button>
        <button type="button" className="sound" role="switch" aria-checked={!!sound} onClick={() => { setSettings({ sound: !sound }); if (!sound) setTimeout(() => note(5), 0); }}><span><i /></span>Sound</button>
      </div>
      <div className="speaker" aria-hidden="true" />
    </div>
  );
}
const TickArt = () => <span className="toggle"><i /></span>;
const GLYPH = { run: "M5 17l5-3 2 3 1 5M12 10l4 3h4M12 10l-4 1-2 3M12 10l-2 5M14.500 5.500a1.500 1.500 0 1 0 .01 0", moon: "M19 14.500A8 8 0 1 1 10 5a6.500 6.500 0 0 0 9 9.500z", book: "M12 7v13M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2z", pen: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", pound: "M17 7.500A4 4 0 0 0 9.500 9.500C9.500 13 11 15 7 20h11M7 13.500h7", drop: "M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z", leaf: "M5 20C5 10 10 5 20 4c0 11-5 15-12 14M5 20c2-5 5-8 9-10", star: "M12 4l2.500 5.300 5.500.700-4 4 1 5.700L12 17l-5 2.700 1-5.700-4-4 5.500-.700z" };
const StampArt = ({ h }) => <span className="pad"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={GLYPH[h.mark] ?? GLYPH.star} /></svg></span>;
function cheer(kind, el, h) {
  if (kind === "untick" || kind === "unstamp") { note(0, { long: 0.09, loud: 0.07 }); return; }
  const n = kind === "stamp" ? voice(h?.id) : 4;
  if (kind === "heart") [4, 6, 8].forEach((x, i) => note(x, { at: i * 0.07 }));
  else if (kind === "stamp") { note(n, { type: "square", loud: 0.06 }); note(n + 2, { type: "square", loud: 0.05, at: 0.08 }); note(n + 4, { type: "triangle", loud: 0.12, at: 0.16, long: 0.4 }); }
  else { note(4, { loud: 0.12 }); note(7, { at: 0.09, long: 0.3 }); }
  const [x, y] = centre(el);
  for (let i = 0; i < 3; i++) put('<b class="wave"></b>', x - 40, y - 40, [{ transform: "scale(.4)", opacity: 0.9 }, { transform: "scale(1.700)", opacity: 0 }], { duration: 520, delay: i * 90, easing: "ease-out" });
}
const turn = (_, back, change, i) => { note(i, { long: 0.3 }); curtain("<i></i><i></i>", "slats", (k) => [{ transform: `translateX(${k ? 101 : -101}%)` }, { transform: "translateX(0)" }], (k) => [{ transform: "translateX(0)" }, { transform: `translateX(${k ? 101 : -101}%)` }], change, [120, 170]); };
const Hero = () => <svg viewBox="0 0 180 90" aria-hidden="true"><rect x="2" y="2" width="176" height="86" rx="14" fill="#f4f1fb" stroke="#241f33" strokeWidth="4" /><rect x="14" y="14" width="70" height="28" rx="4" fill="#c8e05a" /><path d="M20 32l8-10 8 10 8-10 8 10 8-10 8 10" stroke="#26330a" strokeWidth="3" fill="none" /><circle cx="110" cy="28" r="12" fill="#ff5b4d" /><circle cx="144" cy="28" r="12" fill="#3f5bea" /><path d="M110 28v-9M144 28l7-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" />{Array.from({ length: 8 }, (_, i) => <rect key={i} x={14 + i * 19.200} y="52" width="17" height="30" rx="3" fill={i === 2 ? "#ffb224" : "#fff"} stroke="#241f33" strokeWidth="2.500" />)}</svg>;
const Art = () => <svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#a392ea" /><svg x="12" y="16" width="96" height="48" viewBox="0 0 180 90"><Hero /></svg></svg>;
export default { id: "synth", name: "Toy synth", blurb: "Your habits make a tune", colour: "#a392ea", night: "#251f38", css, page: "toy-synth", Stage, TickArt, StampArt, cheer, turn, Art, Hero };
