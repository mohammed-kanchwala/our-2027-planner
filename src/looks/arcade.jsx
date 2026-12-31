import css from "./arcade.css?inline";
import { centre, curtain, put, rnd } from "./fx.jsx";

/** Pixel art is drawn from text, one letter a pixel. Runs of a colour become one rectangle. */
const INK = { k: "#1a1c45", g: "#4fbf4b", d: "#2f8f3a", w: "#ffffff", y: "#ffd23f", o: "#e08a1e", r: "#e2463f", p: "#ff9fb2", b: "#4b8df0", s: "#c9d6ef", n: "#8a5230" };
export function Pix({ map, ...rest }) {
  const rows = map.trim().split("\n").map((r) => r.trim());
  const out = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length;) { let e = x + 1; while (r[e] === r[x]) e++; if (r[x] !== ".") out.push(<rect key={`${x}-${y}`} x={x} y={y} width={e - x} height="1" fill={INK[r[x]] ?? "currentColor"} />); x = e; } });
  return <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true" {...rest}>{out}</svg>;
}
const FROG = `
..kkk..kkk..
.kwwkkkkwwk.
.kwkkggkwkk.
.kgggggggkk.
kgggggggggdk
kgkggggggkdk
kgpkkkkkkpdk
.kgggggggdk.
..kggggddk..
.kgggkkgggk.
.kkkk..kkkk.`;
const COIN = `
..kkkk..
.kyyyok.
kyywyyok
kywyyyok
kywyyyok
kyyyyyok
.kyyyok.
..kkkk..`;
const MARKS = {
  run: "...##..|...##..|.####..|#.##.#.|..###..|.##.#..|##..##.", moon: "..###..|.##....|##.....|##.....|##...#.|.#####.|..###..", book: ".......|##...##|###.###|#.###.#|#..#..#|#..#..#|#######",
  pen: ".....##|....###|...###.|..###..|.###...|###....|##.....", pound: "..###..|.##..#.|.##....|####...|.##....|.##..#.|######.", drop: "...#...|..###..|..###..|.#####.|#######|#.#####|.#####.",
  leaf: "....###|..#####|.####.#|.###.##|###.##.|##.###.|#......", star: "...#...|...#...|#######|.#####.|..###..|.##.##.|##...##",
};
const Frog = (p) => <Pix map={FROG} {...p} />;
const Coin = (p) => <Pix map={COIN} {...p} />;
const Glyph = ({ name }) => <Pix className="glyph" map={(MARKS[name] ?? MARKS.star).replace(/\|/g, "\n")} />;

function Stage({ so, page }) {
  const n = Math.min(so.total, 12);
  const at = so.total ? Math.round((so.done / so.total) * n) : 0;
  const x = (i) => 8 + (i / (n + 1)) * 82;
  return (
    <>
      <div className="clouds"><i /><i /><i /></div>
      <div className="hills" />
      <p className="hud"><span><Coin width="22" /> {so.ever} {so.ever === 1 ? "coin" : "coins"}</span><span>{so.total ? (so.full ? "Level clear!" : `${so.done} of ${so.total} today`) : "Free play today"}</span></p>
      <div className="track-row">
        {Array.from({ length: n }, (_, i) => <span key={i} className={`coin ${i < at ? "got" : ""}`} style={{ left: `${x(i + 1)}%`, animationDelay: `${i * -0.13}s` }}><Coin /></span>)}
        <span className="frog" key={at} style={{ left: `${so.full ? 90 : x(at)}%`, "--from": `${x(Math.max(0, at - 1)) - x(at)}vw` }}><Frog /></span>
        <span className={`flag ${so.full ? "up" : ""}`}><i /></span>
      </div>
      <div className="grass" />
    </>
  );
}
const TickArt = ({ on }) => <Pix className="ptick" map={on ? `
kkkkkkkkkk
kggggggggk
kggggggwgk
kgggggwwgk
kgwgggwwgk
kgwwgwwggk
kggwwwwggk
kgggwwgggk
kddddddddk
kkkkkkkkkk` : `
kkkkkkkkkk
kwwwwwwwwk
kwwwwwwwwk
kwwwwwwwwk
kwwwwwwwwk
kwwwwwwwwk
kwwwwwwwwk
kwwwwwwwwk
kssssssssk
kkkkkkkkkk`} />;
const StampArt = ({ h, small }) => <span className="block">{(!small || true) && <Glyph name={h.mark} />}</span>;

const coin = `<svg width="28" height="28" viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="M2 0h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z" fill="#1a1c45"/><path d="M2 1h4v1h1v4h-1v1h-4v-1h-1v-4h1z" fill="#ffd23f"/><path d="M3 2h1v4h-1z" fill="#fff"/></svg>`;
function cheer(kind, el) {
  if (kind[0] === "u") return;
  const [x, y] = centre(el);
  put(coin, x - 14, y - 20, [{ transform: "translateY(0) scaleX(1)" }, { transform: "translateY(-46px) scaleX(-1)" }, { transform: "translateY(-70px) scaleX(1)", opacity: 1 }, { transform: "translateY(-54px) scaleX(-1)", opacity: 0 }], { duration: 620, easing: "steps(9)" });
  put(`<b class="plus">${kind === "stamp" ? "+1 coin" : kind === "heart" ? "Extra life!" : "+1"}</b>`, x + 18, y - 26, [{ transform: "translateY(0)" }, { transform: "translateY(-34px)", opacity: 1 }, { transform: "translateY(-38px)", opacity: 0 }], { duration: 800, easing: "steps(8)" });
  for (let i = 0; i < 6; i++) put(`<b class="bit" style="background:${["#ffd23f", "#e2463f", "#4fbf4b"][i % 3]}"></b>`, x, y, [{ transform: "translate(0,0)" }, { transform: `translate(${rnd(-50, 50)}px,${rnd(-50, -10)}px)` }, { transform: `translate(${rnd(-60, 60)}px,40px)`, opacity: 0 }], { duration: 480, easing: "steps(7)" });
}
const turn = (_, back, change) => curtain("<i></i>".repeat(12), `blocks ${back ? "back" : ""}`, () => [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], () => [{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], change, [130, 170]);
const Art = () => <svg viewBox="0 0 120 80" aria-hidden="true" shapeRendering="crispEdges"><rect width="120" height="80" fill="#8fd0ff" /><path d="M10 14h18v5h6v5H4v-5h6zM84 10h16v4h6v5H78v-5h6z" fill="#fff" /><path d="M0 52h16v-8h16v-6h18v8h16v6h54v28H0z" fill="#7bd06b" /><rect y="60" width="120" height="5" fill="#4fbf4b" /><rect y="65" width="120" height="15" fill="#a8653a" /><svg x="24" y="36" width="26" height="24"><Frog /></svg><svg x="62" y="30" width="13" height="13"><Coin /></svg><svg x="84" y="30" width="13" height="13"><Coin /></svg><path d="M106 26h3v34h-3zM94 28h12v9H94z" fill="#e2463f" /></svg>;
export default { id: "arcade", name: "Arcade", blurb: "Hop for coins, clear the day", colour: "#8fd0ff", night: "#0b0e30", css, page: "arcade", Stage, TickArt, StampArt, cheer, turn, Art, Hero: Frog };
