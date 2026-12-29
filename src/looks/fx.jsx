import { flushSync } from "react-dom";
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Everything thrown on screen lives in one layer that never blocks a tap. */
export function layer() {
  let l = document.getElementById("fx");
  if (!l) { l = document.createElement("div"); l.id = "fx"; l.setAttribute("aria-hidden", "true"); document.body.append(l); }
  return l;
}
export function put(html, x, y, frames, opts) {
  if (reduced() || layer().childElementCount > 90) return Promise.resolve();
  const n = document.createElement("i");
  n.innerHTML = html;
  n.style.cssText = `left:${x}px;top:${y}px`;
  layer().append(n);
  const done = () => n.remove();
  const a = n.animate(frames, { fill: "both", easing: "linear", ...opts });
  return a.finished.then(done, done);
}
export const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (l) => l[Math.floor(Math.random() * l.length)];

let turnNo = 0;
/** Cover the page, change it, uncover it. Short enough that it never holds you up. */
export function curtain(html, cls, enter, leave, change, [a, b] = [170, 230]) {
  document.querySelectorAll(".curtain").forEach((n) => n.remove());
  const me = ++turnNo;
  const swap = () => { if (me === turnNo) { flushSync(change); scrollTo(0, 0); } };
  if (reduced()) { swap(); return; }
  const c = document.createElement("div");
  c.className = `curtain ${cls}`;
  c.setAttribute("aria-hidden", "true");
  c.innerHTML = html;
  document.body.append(c);
  const each = (frames, ms) => { const kids = c.children.length ? [...c.children] : [c]; kids.forEach((k, i) => k.animate(frames(i, kids.length), { duration: ms, delay: (i / kids.length) * ms * 0.5, fill: "both", easing: "ease-out" })); };
  each(enter, a);
  setTimeout(() => { swap(); if (c.isConnected) each(leave, b); }, a * 1.5);
  setTimeout(() => c.remove(), a * 1.5 + b * 1.6);
}
