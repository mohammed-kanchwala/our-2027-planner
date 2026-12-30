import { useSyncExternalStore } from "react";

// Browsers that can install the planner say so once, soon after it opens. That offer is kept here for the Install button in Settings.
let offer = null, done = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e; emit(); });
addEventListener("appinstalled", () => { offer = null; done = true; emit(); });

const isApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ua = navigator.userAgent;
// iPads call themselves Macs, but Macs have no touch screen.
const isApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

/** "app": open as an app. "done": just installed. "ready": can be installed with a tap. Otherwise the kind of device, for its own steps. */
export const howToInstall = () => isApp() ? "app" : !location.protocol.startsWith("http") ? "other" : done ? "done" : offer ? "ready" : isApple ? "apple" : /Android/.test(ua) ? "android" : "other";
export const useInstall = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), howToInstall);
/** Each offer works once. If it's turned down, the browser makes a new one later. */
export async function install() {
  const e = offer; if (!e) return;
  offer = null;
  try { await e.prompt(); await e.userChoice; } finally { emit(); }
}
