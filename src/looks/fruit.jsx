import css from "./fruit.css?inline";
import { centre, curtain, put, reduced, rnd } from "./fx.jsx";
const LEAF = <path d="M24 12c1-6 6-9 12-8-1 6-6 9-12 8z" fill="#2f9e4f" />;
const SHAPES = {
  run: <><circle cx="24" cy="27" r="17" fill="#ff8a1f" /><path d="M13 19a14 14 0 0 1 8-6" stroke="#ffc07a" strokeWidth="3" fill="none" strokeLinecap="round" />{LEAF}</>,
  moon: <><circle cx="17" cy="30" r="13" fill="#5b3fa8" /><circle cx="32" cy="30" r="13" fill="#6f52c4" /><path d="M17 17C20 8 26 6 30 6M32 17c0-5-1-8-2-11" stroke="#2f7a3e" strokeWidth="2.500" fill="none" /></>,
  book: <><path d="M24 9c5 0 6 6 7 11 2 6 7 8 7 15 0 7-6 10-14 10S10 42 10 35c0-7 5-9 7-15 1-5 2-11 7-11z" fill="#a9cf3a" /><path d="M24 10V4" stroke="#6b4526" strokeWidth="3" strokeLinecap="round" />{LEAF}</>,
  pen: <><path d="M8 14c2 16 14 26 31 22 3-1 3-5 0-6-12-1-20-7-23-18-1-3-8-2-8 2z" fill="#ffd93b" /><path d="M8 13l1-5 5 1 1 3z" fill="#7a5a1e" /></>,
  pound: <><ellipse cx="24" cy="31" rx="13" ry="15" fill="#f2b632" /><path d="M14 25l20 13M34 25L14 38M24 17v28" stroke="#c98715" strokeWidth="1.800" /><path d="M24 18C15 14 15 7 13 4c5 1 7 3 8 6 0-4 1-7 3-9 2 2 3 5 3 9 1-3 3-5 8-6-2 3-2 10-11 14z" fill="#2f9e4f" /></>,
  drop: <><path d="M4 16a20 20 0 0 0 40 0z" transform="translate(0 6)" fill="#2f9e4f" /><path d="M8 22a16 16 0 0 0 32 0z" fill="#ff5a6e" /><path d="M16 27v3M24 31v3M32 27v3" stroke="#3a1638" strokeWidth="2.500" strokeLinecap="round" /></>,
  leaf: <><ellipse cx="24" cy="28" rx="18" ry="15" fill="#7cc142" /><path d="M42 28l4 1-4 3z" fill="#7cc142" />{LEAF}</>,
  star: <><path d="M24 45C12 38 8 28 9 20c3-6 27-6 30 0 1 8-3 18-15 25z" fill="#ef3e4a" /><path d="M10 18c4-6 9-5 14-9 5 4 10 3 14 9-5 1-7-1-9 3-2-3-3-3-5-3s-3 0-5 3c-2-4-4-2-9-3z" fill="#2f9e4f" /><path d="M17 26v2M31 26v2M24 32v2" stroke="#ffe0a0" strokeWidth="2" strokeLinecap="round" /></>,
};
const FACE = { pen: [20, 28], book: [24, 34], drop: [24, 24], pound: [24, 31] };
/** Asleep until it's picked, then wide awake. */
export function Fruit({ mark, awake, plain, ...rest }) {
  const [x, y] = FACE[mark] ?? [24, 29];
  return <svg viewBox="0 0 48 48" aria-hidden="true" {...rest}>{SHAPES[mark] ?? SHAPES.star}{!plain && <g transform={`translate(${x} ${y})`} fill="none" stroke="#3a1638" strokeWidth="2" strokeLinecap="round">{awake ? <><circle cx="-5" cy="0" r="1.600" fill="#3a1638" stroke="none" /><circle cx="5" cy="0" r="1.600" fill="#3a1638" stroke="none" /><path d="M-3 3.500q3 3.500 6 0" /></> : <path d="M-7 0q2 2 4 0M3 0q2 2 4 0M-1 4h2" />}</g>}</svg>;
}
const ALL = Object.keys(SHAPES);
export const kindOf = (id) => ALL[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % ALL.length];
function Stage({ so }) {
  const got = so.items.filter((i) => i.done).slice(-14);
  return (
    <>
      <div className="awning"><i /></div>
      <div className="counter">
        <p className="board-sign">{!so.total ? "Nothing to pick today" : so.full ? "Sold out! All picked" : `${so.done} of ${so.total} picked today`}</p>
        <div className={`basket ${so.full ? "full" : ""}`} id="basket" key={so.done}>
          <div className="pile">{got.map((i, n) => <Fruit key={i.id} awake mark={i.kind === "habit" ? i.mark : kindOf(i.id)} style={{ left: `${6 + (n % 7) * 12.500}%`, bottom: `${Math.floor(n / 7) * 24 + (n % 2) * 6}px`, rotate: `${((n * 37) % 40) - 20}deg` }} />)}</div>
          <svg className="weave" viewBox="0 0 220 70" preserveAspectRatio="none" aria-hidden="true"><path d="M6 6h208l-20 60H26z" fill="#d99a4e" /><path d="M10 20h200M15 36h190M20 52h180" stroke="#b87530" strokeWidth="5" /><path d="M40 6l8 60M75 6l5 60M110 6v60M145 6l-5 60M180 6l-8 60" stroke="#edbd7d" strokeWidth="6" /><rect x="0" y="0" width="220" height="12" rx="6" fill="#b87530" /></svg>
        </div>
      </div>
    </>
  );
}
const TickArt = () => <svg viewBox="0 0 40 40" className="label-tick" aria-hidden="true"><ellipse className="hole" cx="20" cy="20" rx="16" ry="13" /><g className="sticker"><ellipse cx="20" cy="20" rx="18" ry="15" fill="#ef3e4a" /><ellipse cx="20" cy="20" rx="14.500" ry="11.500" fill="none" stroke="#fff" strokeWidth="1.500" /><path d="M13 20l5 5 9-10" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g></svg>;
const StampArt = ({ h, on }) => <Fruit mark={h.mark} awake={on} className="fruit" />;
const HTML = { run: "#ff8a1f", moon: "#6f52c4", book: "#a9cf3a", pen: "#ffd93b", pound: "#f2b632", drop: "#ff5a6e", leaf: "#7cc142", star: "#ef3e4a" };
function cheer(kind, el, h) {
  if (kind[0] === "u") return;
  const [x, y] = centre(el);
  const mark = h?.mark ?? "star";
  const art = kind === "stamp" ? el.querySelector("svg")?.outerHTML.replace(/class="fruit"/, "") : `<svg viewBox="0 0 48 48"><circle cx="24" cy="27" r="17" fill="${HTML[ALL[Math.floor(rnd(0, 8))]]}"/><path d="M24 12c1-6 6-9 12-8-1 6-6 9-12 8z" fill="#2f9e4f"/></svg>`;
  const basket = document.getElementById("basket");
  const b = basket?.getBoundingClientRect();
  const seen = b && b.bottom > 0;
  const [tx, ty] = seen ? [b.left + b.width / 2 - x, b.top + 10 - y] : [0, -160];
  put(`<b class="flying">${art}</b>`, x - 24, y - 24, [{ transform: "translate(0,0) scale(1)", easing: "cubic-bezier(.2,.7,.5,1)" }, { transform: `translate(${tx * 0.55}px,${Math.min(ty, 0) - 90}px) scale(1.25) rotate(160deg)`, easing: "cubic-bezier(.5,0,.8,.5)" }, { transform: `translate(${tx}px,${ty}px) scale(.8) rotate(330deg)`, opacity: seen ? 1 : 0 }], { duration: 620 })
    .then(() => { if (!reduced()) document.getElementById("basket")?.animate([{ transform: "scale(1)" }, { transform: "scale(1.08,.9)" }, { transform: "scale(.97,1.05)" }, { transform: "scale(1)" }], { duration: 320 }); });
  for (let i = 0; i < 6; i++) put(`<b class="juice" style="background:${HTML[mark]}"></b>`, x, y, [{ transform: "translate(0,0) scale(1)" }, { transform: `translate(${rnd(-46, 46)}px,${rnd(-46, 30)}px) scale(.2)`, opacity: 0.4 }], { duration: 420, easing: "ease-out" });
}
const turn = (_, back, change) => curtain("", "shutter", () => [{ transform: "translateY(-102%)" }, { transform: "translateY(0)" }], () => [{ transform: "translateY(0)" }, { transform: "translateY(-102%)" }], change, [190, 250]);
const Hero = () => <svg viewBox="0 0 170 60" aria-hidden="true">{["drop", "run", "star"].map((m, i) => <svg key={m} x={i * 56} y={i % 2 ? 0 : 6} width="54" height="54" viewBox="0 0 48 48"><Fruit mark={m} awake /></svg>)}</svg>;
const Art = () => <svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#d5f2dc" />{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 12} 0h12v18a6 6 0 0 1-12 0z`} fill={i % 2 ? "#fff" : "#ff5a6e"} />)}{["run", "star", "moon", "book"].map((m, i) => <svg key={m} x={12 + i * 24} y={i % 2 ? 32 : 36} width="26" height="26" viewBox="0 0 48 48"><Fruit mark={m} awake /></svg>)}<path d="M6 58h108l-6 22H12z" fill="#d99a4e" /><path d="M6 56h108v6H6z" fill="#b87530" /></svg>;
export default { id: "fruit", name: "Fruit stand", blurb: "Wake a fruit, fill the basket", colour: "#ff5a6e", night: "#54351a", css, page: "fruit-stand", Stage, TickArt, StampArt, cheer, turn, Art, Hero };
