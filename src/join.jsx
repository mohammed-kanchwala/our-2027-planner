import { useState } from "react";
import { getSettings, join, readInvite } from "./store.js";

/** Joining from an invite. On an iPhone, the Home Screen app can't see what Safari saved, so pasting works too. */
export function JoinForm({ code = "", onDone }) {
  const [text, setText] = useState(code);
  const [name, setName] = useState(getSettings().me?.name ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    const inv = readInvite(text);
    if (!inv) { setError("That invite isn’t complete. Copy the whole link and paste it again."); return; }
    setBusy(true); setError("");
    try { await join(inv, name.trim()); onDone(); } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form className="form" onSubmit={go}>
      {!code && <label>Invite link<input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck="false" required /></label>}
      <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="given-name" required pattern=".*\S.*" title="Your name" /></label>
      <button type="submit" className="btn main" disabled={busy}>{busy ? "Joining" : "Join"}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
