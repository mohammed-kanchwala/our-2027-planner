import { useEffect, useState } from "react";
import { getSettings, json, setJson, setSettings, syncNow } from "./store.js";
import { howToInstall } from "./install.js";
import { newId } from "./lib/markdown.mjs";
import { slip } from "./bits.jsx";

// Each device makes its own key pair and saves it with its address in reminders.json, in the private repository.
// The key can only send notifications to that one device. The workflow in reminders/ does the sending.
const works = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const mine = () => json("reminders").devices.find((d) => d.id === getSettings().reminder);
const address = (sub) => { const { endpoint, keys } = sub.toJSON(); return { endpoint, keys }; };

async function subscribe(pub) {
  const reg = await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(pub) });
}
async function turnOn() {
  if ((await Notification.requestPermission()) !== "granted") return;
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = b64(await crypto.subtle.exportKey("raw", pair.publicKey));
  const key = (await crypto.subtle.exportKey("jwk", pair.privateKey)).d;
  const sub = address(await subscribe(pub));
  const id = newId();
  const old = getSettings().reminder;
  setJson("reminders", (d) => { d.devices = [...d.devices.filter((x) => x.id !== old), { id, name: getSettings().device || "device", added: new Date().toISOString(), pub, key, sub }]; return d; });
  setSettings({ reminder: id });
  await syncNow(true);
}
async function turnOff() {
  const id = getSettings().reminder;
  setJson("reminders", (d) => ({ ...d, devices: d.devices.filter((x) => x.id !== id) }));
  setSettings({ reminder: null });
  const reg = await navigator.serviceWorker.getRegistration();
  await (await reg?.pushManager.getSubscription())?.unsubscribe();
  await syncNow(true);
}
/** Browsers sometimes give a device a new address. Save it, or reminders would stop without a word. */
export async function refresh() {
  const me = mine();
  if (!me || !works() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = address((await reg.pushManager.getSubscription()) ?? (await subscribe(me.pub)));
    if (sub.endpoint !== me.sub.endpoint) setJson("reminders", (d) => { const x = d.devices.find((y) => y.id === me.id); if (x) x.sub = sub; return d; });
  } catch { /* try again next time it opens */ }
}

export function Reminders() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [allowed, setAllowed] = useState(works() ? Notification.permission : "");
  const on = !!mine() && allowed === "granted";
  const { device = "device" } = getSettings();
  useEffect(() => { const look = () => works() && setAllowed(Notification.permission); addEventListener("focus", look); return () => removeEventListener("focus", look); }, []);
  const run = async (fn, done) => {
    setBusy(true); setError("");
    try { await fn(); if (done && Notification.permission === "granted") slip(done); } catch { setError("That didn’t work. Check that you’re online and that your browser allows notifications, then try again."); }
    setAllowed(Notification.permission);
    setBusy(false);
  };
  return (
    <>
      <h2>Reminders</h2>
      <p>Each morning, get a notification with what’s due today and tomorrow. It arrives even when the planner is closed.</p>
      {!works() ? <p className="gap">{howToInstall() === "apple" ? "On an iPhone or iPad, add the planner to your home screen and open it from there first." : "This browser can’t show reminders. Try Chrome."}</p>
        : allowed === "denied" ? <p className="error" role="alert">Notifications are blocked. Allow them for the planner in your browser or phone settings, then come back here.</p>
        : on ? <><p className="gap" role="status"><b>On for this {device}.</b> When you first turn them on, a test notification arrives within a few minutes.</p><button type="button" className="btn gap" disabled={busy} onClick={() => run(turnOff)}>Turn off reminders</button></>
        : <button type="button" className="btn main gap" disabled={busy} onClick={() => run(turnOn, "Reminders are on")}>{busy ? "Turning on" : "Turn on reminders"}</button>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
