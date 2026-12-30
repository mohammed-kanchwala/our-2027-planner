import { slip } from "./bits.jsx";

/* An installed app can stay open for days, so it looks for a new version whenever you come back to it. */
const mine = import.meta.url.split("/").pop().split("?")[0];
let picking = false; // choosing a file also hides the page: reloading then would lose the choice
let last = 0;
const newer = async () => {
  if (!navigator.onLine || Date.now() - last < 20000) return false;
  last = Date.now();
  try {
    const r = await fetch("./", { cache: "no-store" });
    const now = r.ok && /assets\/(index-[^"']+\.js)/.exec(await r.text())?.[1];
    return !!now && now !== mine;
  } catch { return false; }
};
const writing = () => picking || document.activeElement?.matches("input, textarea, select") || document.querySelector("dialog[open]");
const tell = () => slip("There’s a new version of the planner.", () => location.reload(), "Update");

export function keepUpdated() {
  for (const [e, v] of [["click", true], ["change", false], ["cancel", false]]) addEventListener(e, (x) => { if (x.target.matches?.('input[type="file"]')) picking = v; }, true);
  document.addEventListener("visibilitychange", async () => { if (document.visibilityState === "visible" && (await newer())) writing() ? tell() : location.reload(); });
  setInterval(async () => { if (document.visibilityState === "visible" && (await newer())) tell(); }, 600000);
}
