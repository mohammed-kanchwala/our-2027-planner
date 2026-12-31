import { useState } from "react";
import { connect, disconnect, exportFile, getSettings, getSync, importFile, pending, setSettings, syncNow } from "../store.js";
import { slip } from "../bits.jsx";
import { Styles } from "../picker.jsx";
import { install, useInstall } from "../install.js";
import { Reminders } from "../reminders.jsx";

const time = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export function syncText(s) {
  if (s.state === "off") return "Saved on this device only";
  if (s.state === "syncing" || s.state === "waiting") return "Syncing";
  if (s.state === "offline") return "Offline. Saved on this device";
  if (s.state === "error") return "Sync needs attention";
  return pending() ? "Saved here, sync due" : `Synced ${time(s.at)}`;
}
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

function Install({ synced }) {
  const how = useInstall();
  if (how === "app" || how === "other") return null;
  return (
    <>
      <h2>Use it as an app</h2>
      {how === "done" && <p role="status">Installed. Open it from your home screen or your list of apps.</p>}
      {how === "ready" && <><p>It gets its own icon and opens without the browser around it. What you’ve written stays.</p><button type="button" className="btn main gap" onClick={install}>Install the planner</button></>}
      {how === "android" && <>
        <p>Your browser hasn’t offered to install the planner yet. Use the planner for a minute, then open it again, and an Install button may appear here.</p>
        <p className="gap">You can also open the browser’s menu and look for Install app, Install and create shortcut, or Add to Home screen.</p>
        <p className="gap">If none of those are there, your phone’s home screen may be blocking new icons:</p>
        <ol className="steps">
          <li>Hold an empty part of the home screen, open its settings and turn off Lock Home screen layout, if it’s there.</li>
          <li>In the phone’s settings, search for Default apps, open Home app and choose your home screen again.</li>
          <li>Restart the phone and open the planner again.</li>
        </ol>
      </>}
      {how === "apple" && <>
        <ol className="steps"><li>Open the planner in Safari and tap Share.</li><li>Choose Add to Home Screen, then Add.</li></ol>
        <p>The app starts empty, because it keeps its own copy. {synced ? "Connect it to GitHub again there, and everything comes back." : "Save a backup below first, then open that file in the app."}</p>
      </>}
    </>
  );
}

export function SyncLeft() {
  const set = getSettings();
  const s = getSync();
  const phone = matchMedia("(pointer: coarse)").matches;
  const [f, setF] = useState({ repo: set.repo ?? "", token: "", device: set.device ?? (phone ? "phone" : "laptop") });
  const [busy, setBusy] = useState(false);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (set.repo) return (
    <>
      <h1>GitHub sync</h1>
      <p>This {set.device || "device"} syncs with <Out href={`https://github.com/${set.repo}`}>{set.repo}</Out> a few seconds after each change, and whenever you open the planner.</p>
      {s.state === "error" || s.state === "offline" ? <p className="error" role="alert">{s.message}</p> : <p role="status">{syncText(s)}.</p>}
      <button type="button" className="btn main" onClick={() => syncNow(true)}>Sync now</button>
      <Reminders />
      <Install synced />
      <h2>Replace the token</h2>
      <form className="form" onSubmit={(e) => { e.preventDefault(); connect({ repo: set.repo, token: f.token, device: set.device }).then(() => setF({ ...f, token: "" })); }}>
        <label>New token<input type="password" autoComplete="off" value={f.token} onChange={on("token")} required /></label>
        <button type="submit" className="btn">Save token</button>
      </form>
      <h2>Stop syncing</h2>
      <p>Your planner stays on this device and on GitHub. The token is removed from this device.</p>
      <button type="button" className="btn" onClick={disconnect}>Disconnect</button>
    </>
  );
  return (
    <>
      <h1>GitHub sync</h1>
      <p>Your notes, tasks, goals, habits, journal, money, renewals, wish list and document links sync to a private repository only you can open.</p>
      <ol className="steps">
        <li><Out href="https://github.com/new?name=planner-2027-data&visibility=private">Create a private repository</Out>. The name is up to you.</li>
        <li><Out href="https://github.com/settings/personal-access-tokens/new?name=2027+planner&contents=write&expires_in=365">Create a fine-grained token</Out>. Under Repository access, choose only that repository. Under Permissions, set Contents to Read and write.</li>
        <li>Paste both here. Do the same on each device, with a token of its own.</li>
      </ol>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const r = await connect(f); setBusy(false); if (r.state === "synced") slip("Connected and synced"); }}>
        <label>Repository<input value={f.repo} onChange={on("repo")} placeholder="your-name/planner-2027-data" autoCapitalize="off" autoCorrect="off" spellCheck="false" pattern="(https://github\.com/)?[\w.\-]+/[\w.\-]+/?" title="your-name/repository" required /></label>
        <label>Token<input type="password" autoComplete="off" value={f.token} onChange={on("token")} placeholder="github_pat_…" required /></label>
        <label>Name for this device<input value={f.device} onChange={on("device")} maxLength={30} /></label>
        <button type="submit" className="btn main" disabled={busy}>{busy ? "Connecting" : "Connect"}</button>
      </form>
      <p className="small">The token is stored in this browser. Don’t connect on a shared computer.</p>
      <Install />
    </>
  );
}

export function SyncRight() {
  const set = getSettings();
  const [error, setError] = useState("");
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportFile()], { type: "application/json" }));
    a.download = `backup-${new Date().toISOString().slice(0, 10)}.planner.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const pick = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    const before = exportFile();
    try { const n = importFile(await f.text()); setError(""); slip(`Opened ${n} ${n === 1 ? "file" : "files"}`, () => importFile(before)); } catch (err) { setError(err.message); }
  };
  return (
    <>
      <h2>Style</h2>
      <Styles />
      {set.style === "synth" && <label className="check"><input type="checkbox" checked={set.sound} onChange={(e) => setSettings({ sound: e.target.checked })} />Play sounds</label>}
      {set.style === "paper" && <><h2>Paper</h2>
      <div className="chips" role="group" aria-label="Paper">{[["auto", "Match device"], ["light", "Day"], ["dark", "Night"]].map(([k, n]) => <button type="button" key={k} className="chip" aria-pressed={set.theme === k} onClick={() => setSettings({ theme: k })}>{n}</button>)}</div></>}
      <h2>Planner files</h2>
      <p>Opening a file replaces the pages it contains and leaves the rest alone.</p>
      <div className="btns"><button type="button" className="btn" onClick={save}>Save a backup</button><label className="btn">Open a planner file<input type="file" accept=".json,application/json" onChange={pick} /></label></div>
      <p className="small">Files attached to notes aren’t in the backup. They stay on this device, and on GitHub once synced.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <h2>Keyboard</h2>
      <table className="plain"><tbody>
        <tr><td>1 to 9</td><td>Turn to a section</td></tr><tr><td>n</td><td>Write something new</td></tr><tr><td>Left and right</td><td>Turn to the day before or after</td></tr>
      </tbody></table>
    </>
  );
}
