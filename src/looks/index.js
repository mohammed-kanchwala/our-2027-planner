import paperCss from "../planner.css?inline";
import base from "./base.css?inline";
import shared from "./shared.css?inline";
import arcade from "./arcade.jsx";
import comic from "./comic.jsx";
import fruit from "./fruit.jsx";
import synth from "./synth.jsx";
import aquarium from "./aquarium.jsx";
import { PaperArt } from "./paper.jsx";

const paper = { id: "paper", name: "Paper binder", blurb: "Pages turn, pens tick, stamps thump", colour: "#1d4538", Art: PaperArt, css: paperCss, page: "" };
export const LOOKS = [paper, arcade, comic, fruit, synth, aquarium];
let now = paper;
export const look = () => now;
export function useLook(id) {
  now = LOOKS.find((l) => l.id === id) ?? paper;
  let tag = document.getElementById("look");
  if (!tag) { tag = document.createElement("style"); tag.id = "look"; document.head.append(tag); }
  if (tag.dataset.id !== now.id) {
    tag.dataset.id = now.id;
    tag.textContent = now.id === "paper" ? now.css + shared : base + shared + now.css;
    document.documentElement.dataset.style = now.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", now.colour);
  }
  return now;
}
