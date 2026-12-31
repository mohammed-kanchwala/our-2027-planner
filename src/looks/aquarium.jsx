import css from "./aquarium.css?inline";
import { centre, curtain, put, rnd } from "./fx.jsx";
const BODY = {
  run: { b: "M10 20C16 6 38 4 52 20 38 36 16 34 10 20z", t: "M12 20L0 9v22z", f: "M28 9q6-9 14 2z" },
  moon: { b: "M12 20C14 2 44 2 50 20 44 38 14 38 12 20z", t: "M14 20C6 12 4 10 0 12c4 6 4 10 0 16 4 2 6 0 14-8z", f: "M24 5q8-8 16 1z" },
  book: { b: "M12 20C20 12 40 10 56 20 40 30 20 28 12 20z", t: "M14 20L2 10l4 10-4 10z", f: "M26 13q8-9 14 0z" },
  pen: { b: "M8 20c8-6 34-8 50 0-16 8-42 6-50 0z", t: "M10 20L0 13l3 7-3 7z", f: "M30 14q5-6 10 1z" },
  pound: { b: "M14 20C14 4 46 4 48 20 46 36 14 36 14 20z", t: "M16 20L4 12v16z", f: "M22 7l4-6 4 4 4-5 4 7z" },
};
const shape = (m) => BODY[m] ?? BODY[{ drop: "moon", leaf: "book", star: "run" }[m]] ?? BODY.run;
/** Drawn in the habit's own colour; pale and heavy-eyed until it's been fed. */
export function Fish({ mark, fed, ...rest }) {
  const s = shape(mark);
  return <svg viewBox="0 0 62 40" aria-hidden="true" className={`fish ${fed ? "fed" : ""}`} {...rest}><path className="tail" d={s.t} /><path className="fin" d={s.f} /><path className="bod" d={s.b} /><path className="stripe" d="M26 9q5 11 0 22M34 9q5 11 0 22" /><circle cx="44" cy="17" r="4.200" fill="#fff" /><circle cx="45.200" cy="17.500" r="2.300" fill="#07324a" />{!fed && <path d="M39.600 17a4.400 4.400 0 0 1 8.800 0z" className="lid" />}<path className="mouth" d={fed ? "M46 24q3 2.500 5-1" : "M46 25q2-2 5-1"} /></svg>;
}
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function Stage({ so }) {
  const fish = so.items.filter((i) => i.kind === "habit").slice(0, 9);
  const tasks = so.items.filter((i) => i.kind === "task");
  return (
    <>
      <div className="light" />
      <p className="sign">{!so.total ? "Calm water today" : so.full ? "Everyone’s fed and happy" : `${so.done} of ${so.total} done today`}</p>
      {fish.map((f, i) => { const k = hash(f.id); return <span key={f.id} className={`swim ${f.area} ${f.done ? "fed" : ""}`} style={{ "--i": i, "--top": `${f.done ? 18 + (k % 34) : 52 + (k % 18)}%`, "--time": `${f.done ? 15 + (k % 9) : 34 + (k % 16)}s`, "--late": `${-((i * 7 + (k % 5)) % 30)}s`, "--size": `${58 + (k % 26)}px` }}><Fish mark={f.mark} fed={f.done} /></span>; })}
      <div className="floor">{tasks.slice(0, 9).map((t, i) => <span key={t.id} className={`shell ${t.done ? "open" : ""}`} style={{ left: `${8 + i * 10.500}%` }}><svg viewBox="0 0 40 30" aria-hidden="true"><circle className="pearl" cx="20" cy="17" r="6" /><path className="top" d="M2 18C2 6 12 2 20 2s18 4 18 16z" /><path className="ribs" d="M11 17L14 5M20 17V3M29 17L26 5" /><path className="low" d="M2 18h36c-2 8-10 11-18 11S4 26 2 18z" /></svg></span>)}
        <svg className="weed" viewBox="0 0 60 90" aria-hidden="true"><path d="M14 90C4 66 24 54 12 28M30 90c12-26-8-40 4-74M46 90c8-18-4-28 4-48" /></svg><svg className="weed two" viewBox="0 0 60 90" aria-hidden="true"><path d="M14 90C4 66 24 54 12 28M30 90c12-26-8-40 4-74M46 90c8-18-4-28 4-48" /></svg></div>
    </>
  );
}
const TickArt = () => <svg viewBox="0 0 40 40" className="bubble" aria-hidden="true"><circle className="b" cx="20" cy="20" r="15" /><path className="shine" d="M11 17a10 10 0 0 1 6-7" /><path className="v" d="M12 21l6 6 11-13" pathLength="1" /></svg>;
const StampArt = ({ h, on }) => <Fish mark={h.mark} fed={on} />;
function cheer(kind, el) {
  if (kind[0] === "u") return;
  const [x, y] = centre(el);
  if (kind === "stamp") for (let i = 0; i < 5; i++) put('<b class="flake"></b>', x + rnd(-24, 30), y - 60, [{ transform: "translateY(0) rotate(0)" }, { transform: `translate(${rnd(-8, 8)}px,${rnd(34, 58)}px) rotate(200deg)`, opacity: 1 }, { transform: "translate(10px,60px) scale(.1)", opacity: 0 }], { duration: 480, delay: i * 45, easing: "ease-in" });
  for (let i = 0; i < 11; i++) { const s = rnd(8, 26); const dx = rnd(-46, 46); put(`<b class="blob" style="width:${s}px;height:${s}px"></b>`, x - s / 2, y - s / 2, [{ transform: "translate(0,0) scale(.3)", opacity: 1 }, { transform: `translate(${dx}px,${-y * 0.45}px) scale(1)`, opacity: 0.95 }, { transform: `translate(${dx * 0.4}px,${-y * 0.95}px) scale(1.15)`, opacity: 0 }], { duration: rnd(900, 1900), delay: rnd(0, 180), easing: "cubic-bezier(.3,.1,.5,1)" }); }
}
const turn = (_, back, change) => curtain(`<svg viewBox="0 0 400 40" preserveAspectRatio="none"><path d="M0 40V20q50-28 100 0t100 0 100 0 100 0v20z"/></svg><b>${Array.from({ length: 14 }, () => `<i style="left:${rnd(0, 96)}%;top:${rnd(5, 90)}%;width:${rnd(14, 54)}px"></i>`).join("")}</b>`, `wave-in ${back ? "back" : ""}`, () => [{ transform: `translateY(${back ? -115 : 115}vh)` }, { transform: "translateY(0)" }], () => [{ transform: "translateY(0)" }, { transform: `translateY(${back ? 115 : -115}vh)` }], change, [190, 260]);
const Hero = () => <svg viewBox="0 0 62 40" aria-hidden="true"><Fish mark="run" fed className="fish fed money" /></svg>;
const Art = () => <svg viewBox="0 0 120 80" aria-hidden="true"><defs><linearGradient id="aq" x2="0" y2="1"><stop stopColor="#a8efe9" /><stop offset="1" stopColor="#0f7397" /></linearGradient></defs><rect width="120" height="80" fill="url(#aq)" /><path d="M0 66q30-8 60 0t60 0v14H0z" fill="#f6dca4" /><g fill="none" stroke="#1d8a63" strokeWidth="4" strokeLinecap="round"><path d="M102 70c-6-12 6-16 0-30M110 72c6-10-4-16 2-24" /></g><path d="M22 34C28 20 50 18 64 34 50 50 28 48 22 34z" fill="#ff8a3d" /><path d="M24 34L10 23v22z" fill="#ff6a4d" /><circle cx="54" cy="31" r="4" fill="#fff" /><circle cx="55" cy="31.500" r="2.200" fill="#07324a" /><path d="M38 23q5 11 0 22" stroke="#fff" strokeWidth="4" fill="none" /><g fill="#ffffffaa"><circle cx="78" cy="26" r="4" /><circle cx="86" cy="14" r="6" /><circle cx="74" cy="10" r="3" /></g></svg>;
export default { id: "aquarium", name: "Aquarium", blurb: "Feed the fish, dive between pages", colour: "#7fdcdc", night: "#1a5570", css, page: "aquarium", Stage, TickArt, StampArt, cheer, turn, Art, Hero };
