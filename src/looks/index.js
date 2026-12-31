import paperCss from "../planner.css?inline";
import base from "./base.css?inline";
import shared from "./shared.css?inline";
import arcade from "./arcade.jsx";
import comic from "./comic.jsx";
import fruit from "./fruit.jsx";
import synth from "./synth.jsx";
import aquarium from "./aquarium.jsx";
import { PaperArt } from "./paper.jsx";

const paper = { id: "paper", name: "Paper binder", blurb: "Pages turn, pens tick, stamps thump", colour: "#1d4538", night: "#10261e", Art: PaperArt, css: paperCss, page: "" };
export const LOOKS = [paper, arcade, comic, fruit, synth, aquarium];
let now = paper;
export const look = () => now;
/* Day or night: follows the device unless one was chosen in Settings. */
const device = matchMedia("(prefers-color-scheme: dark)");
export const onDeviceTheme = (fn) => { device.addEventListener("change", fn); return () => device.removeEventListener("change", fn); };
const paint = (dark) => { document.documentElement.dataset.theme = dark ? "dark" : "light"; };
let dark = false;
addEventListener("beforeprint", () => paint(false)); // light ink would vanish on white paper
addEventListener("afterprint", () => paint(dark));
export function useLook(id, theme) {
  now = LOOKS.find((l) => l.id === id) ?? paper;
  let tag = document.getElementById("look");
  if (!tag) { tag = document.createElement("style"); tag.id = "look"; document.head.append(tag); }
  if (tag.dataset.id !== now.id) {
    tag.dataset.id = now.id;
    tag.textContent = now.id === "paper" ? now.css + shared : base + shared + now.css;
    document.documentElement.dataset.style = now.id;
  }
  dark = theme === "dark" || (theme !== "light" && device.matches);
  paint(dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? now.night : now.colour);
  return now;
}
