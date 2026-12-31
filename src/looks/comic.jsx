import css from "./comic.css?inline";
import { centre, curtain, pick, put, rnd } from "./fx.jsx";
const burst = (n, r1, r2, cx = 50, cy = 50) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? r2 : r1 * (i % 4 ? 0.86 : 1); return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(" ");

/** The hero is a tick with a cape: what the page is for, in costume. */
function Hero({ fly }) {
  return (
    <svg viewBox="0 0 160 140" aria-hidden="true" className={`tickman ${fly ? "fly" : ""}`}>
      <path className="cape" d="M74 62C40 58 20 74 6 110c16-8 24-4 32 6 8-10 18-10 26 0 6-12 16-16 28-10z" fill="#e4262b" stroke="#14110f" strokeWidth="5" strokeLinejoin="round" />
      <path d="M44 66l22-14 18 26 40-62 24 14-60 92z" fill="#ffd400" stroke="#14110f" strokeWidth="6" strokeLinejoin="round" />
      <path d="M58 82c10-10 32-10 44 2-4 12-14 14-21 6-8 8-20 5-23-8z" fill="#14110f" /><ellipse cx="70" cy="84" rx="5" ry="4" fill="#fff" /><ellipse cx="90" cy="85" rx="5" ry="4" fill="#fff" /><path d="M76 100q8 6 15-1" fill="none" stroke="#14110f" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
const line = (so) => {
  const left = so.total - so.done;
  if (!so.total) return "A quiet day. Suspiciously quiet.";
  if (!left) return "All done! The city sleeps easy tonight.";
  if (!so.done) return `${left} to face today. Stand back!`;
  return left === 1 ? "One left. Finish it!" : `${so.done} down, ${left} to go!`;
};
function Stage({ so }) {
  return (
    <div className="splash">
      <svg className="rays" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <path key={i} d="M50 60L-60 -8L-60 12z" transform={`rotate(${i * 20} 50 60)`} />)}</svg>
      <div className="city" aria-hidden="true" />
      <div className="act"><Hero fly={so.full} /><p className="speech" key={line(so)}>{line(so)}</p></div>
    </div>
  );
}
const TickArt = () => <svg viewBox="0 0 40 40" className="ctick" aria-hidden="true"><path className="pbox" d="M5 7l30-2 1 29-30 2z" /><path className="pstroke" d="M9 19l9 10L38 1" pathLength="1" /></svg>;
const GLYPH = { run: "M5 17l5-3 2 3 1 5M12 10l4 3h4M12 10l-4 1-2 3M12 10l-2 5M14.500 5.500a1.500 1.500 0 1 0 .01 0", moon: "M19 14.500A8 8 0 1 1 10 5a6.500 6.500 0 0 0 9 9.500z", book: "M12 7v13M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2z", pen: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", pound: "M17 7.500A4 4 0 0 0 9.500 9.500C9.500 13 11 15 7 20h11M7 13.500h7", drop: "M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4z", leaf: "M5 20C5 10 10 5 20 4c0 11-5 15-12 14M5 20c2-5 5-8 9-10", star: "M12 4l2.500 5.300 5.500.700-4 4 1 5.700L12 17l-5 2.700 1-5.700-4-4 5.500-.700z" };
const StampArt = ({ h, on }) => <svg viewBox="0 0 100 100" className="badge" aria-hidden="true">{on ? <polygon points={burst(12, 50, 36)} /> : <circle cx="50" cy="50" r="36" />}<g transform="translate(26 26) scale(2)"><path className="g" d={GLYPH[h.mark] ?? GLYPH.star} /></g></svg>;
const WORDS = { tick: ["POW!", "ZAP!", "DONE!", "WHAM!"], stamp: ["BOOM!", "BAM!", "KAPOW!", "YES!"], heart: ["AWW!"] };
function cheer(kind, el) {
  if (kind[0] === "u") return;
  const [x, y] = centre(el);
  const w = pick(WORDS[kind] ?? WORDS.tick);
  const t = rnd(-16, 12).toFixed(0);
  const left = Math.min(innerWidth - 190, Math.max(8, x - 60));
  put(`<svg width="180" height="130" viewBox="0 0 180 130"><polygon points="${burst(14, 88, 58, 90, 65)}" fill="#e4262b" stroke="#14110f" stroke-width="5" stroke-linejoin="round" transform="translate(0 16) scale(1 .76)"/><polygon points="${burst(12, 70, 50, 90, 65)}" fill="#ffd400" stroke="#14110f" stroke-width="3" transform="translate(0 16) scale(1 .76)"/><text x="90" y="80" text-anchor="middle" class="word">${w}</text></svg>`, left, Math.max(4, y - 96),
    [{ transform: `rotate(${t}deg) scale(.1)`, offset: 0 }, { transform: `rotate(${t}deg) scale(1.18)`, offset: 0.16 }, { transform: `rotate(${t}deg) scale(1)`, offset: 0.26 }, { transform: `rotate(${t}deg) scale(1.02)`, opacity: 1, offset: 0.78 }, { transform: `rotate(${t}deg) scale(1.3)`, opacity: 0, offset: 1 }], { duration: 850 });
}
const turn = (_, back, change) => curtain("<i></i>".repeat(5), "speed", (i) => [{ transform: `translateX(${back ? -130 : 130}%) skewX(-14deg)` }, { transform: "translateX(0) skewX(-14deg)" }], () => [{ transform: "translateX(0) skewX(-14deg)" }, { transform: `translateX(${back ? 130 : -130}%) skewX(-14deg)` }], change, [150, 190]);
const Art = () => <svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#18a2dc" /><path d="M0 0h44L36 80H0z" fill="#ffd400" />{Array.from({ length: 30 }, (_, i) => <circle key={i} cx={4 + (i % 6) * 7} cy={46 + Math.floor(i / 6) * 7} r={1 + Math.floor(i / 6) * 0.5} fill="#e4262b" />)}<path d="M44 0L36 80" stroke="#14110f" strokeWidth="4" /><svg x="42" y="8" width="74" height="66" viewBox="0 0 160 140"><Hero /></svg><polygon points={burst(9, 18, 11, 20, 24)} fill="#fff" stroke="#14110f" strokeWidth="2" /><rect x="1.500" y="1.500" width="117" height="77" fill="none" stroke="#14110f" strokeWidth="3" /></svg>;
export default { id: "comic", name: "Comic book", blurb: "POW! Every tick lands a punch", colour: "#ffd400", night: "#1b2a63", css, page: "comic", Stage, TickArt, StampArt, cheer, turn, Art, Hero };
