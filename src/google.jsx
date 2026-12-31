import { useState } from "react";
import { json, setJson } from "./store.js";
import { HOME, home, readAnswer, readClient, signInUrl } from "./lib/drive.mjs";
import { slip } from "./bits.jsx";

// The client ID only names this planner to Google. It isn't a secret, and syncs so one set-up covers every device.
export const canDrive = location.protocol.startsWith("http");
export const driveOn = () => canDrive && !!json("drive").client;
const back = () => new URL("drive", location.origin + location.pathname.replace(/[^/]*$/, "")).href;
let pass = null; // Google's hour-long permission: kept in memory, never saved
export const token = () => (pass && pass.until > Date.now() ? pass.token : null);
export const forget = () => { pass = null; };

let asked = null; // the sign-in under way: { state, channel, url, ok, no }
/** Open Google's sign-in. It has to follow a tap, or the browser blocks the window. */
export function openSignIn() {
  if (!asked) return;
  window.open(asked.url, "planner-google", "width=520,height=680");
}
export const stopSignIn = () => { asked?.channel.close(); asked?.no(new Error("stopped")); asked = null; };
export function signIn() {
  if (asked) stopSignIn();
  return new Promise((ok, no) => {
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const channel = new BroadcastChannel("planner-2027-google");
    asked = { state, channel, ok, no, url: signInUrl({ client: json("drive").client, back: back(), state }) };
    channel.onmessage = ({ data }) => {
      try { const p = readAnswer(data, state); if (!p) return; pass = p; ok(p.token); } catch (e) { no(e); }
      channel.close();
      asked = null;
    };
    openSignIn();
  });
}

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

export function DriveSetup() {
  const { client } = json("drive");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!canDrive) return null;
  const save = (e) => { e.preventDefault(); try { const c = readClient(text); setJson("drive", (d) => ({ ...d, client: c })); setText(""); setError(""); } catch (err) { setError(err.message); } };
  const check = async () => {
    setBusy(true); setError("");
    try { await home(token() ?? await signIn()); slip("Google Drive is ready"); } catch (e) { if (e.code === "again") forget(); if (e.message !== "stopped") setError(e.message); }
    setBusy(false);
  };
  const off = () => { forget(); setJson("drive", ({ client: _, ...d }) => d); slip("Google Drive unlinked. Your files stay in Drive", () => setJson("drive", (d) => ({ ...d, client }))); };
  const copy = () => navigator.clipboard.writeText(back()).then(() => slip("Address copied"), () => slip("Couldn’t copy. Select the address instead"));
  return (
    <section id="google-drive">
      <h2>Google Drive</h2>
      {client ? <>
        <p>Notes can save files to a folder called {HOME} in your Drive. The planner can only see the files it adds.</p>
        <div className="btns"><button type="button" className="btn main" disabled={busy} onClick={check}>{busy ? "Waiting for Google" : "Check it works"}</button>{busy ? <button type="button" className="btn" onClick={stopSignIn}>Cancel</button> : <button type="button" className="btn" onClick={off}>Unlink</button>}</div>
      </> : <>
        <p>Set this up once, on a laptop if you can, and every device you sync can save files from notes to your Drive. It’s free.</p>
        <ol className="steps">
          <li><Out href="https://console.cloud.google.com/projectcreate">Create a Google Cloud project</Out>. Call it Planner.</li>
          <li>With that project chosen, open the <Out href="https://console.cloud.google.com/apis/library/drive.googleapis.com">Google Drive API</Out> and choose Enable.</li>
          <li>Open <Out href="https://console.cloud.google.com/auth/overview">Google Auth Platform</Out> and choose Get started. Name the app Planner, choose your email, and set Audience to External.</li>
          <li>Open <Out href="https://console.cloud.google.com/auth/audience">Audience</Out> and choose Publish app.</li>
          <li><Out href="https://console.cloud.google.com/auth/clients/create">Create a client</Out> of the type Web application. Under Authorised redirect URIs, add this address: <code className="copy">{back()}</code> <button type="button" className="link" onClick={copy}>Copy address</button></li>
          <li>Copy the client ID it gives you and paste it here. Leave the client secret where it is.</li>
        </ol>
        <form className="form" onSubmit={save}>
          <label>Client ID<input value={text} onChange={(e) => setText(e.target.value)} placeholder="….apps.googleusercontent.com" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck="false" required /></label>
          <button type="submit" className="btn main">Link Google Drive</button>
        </form>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
