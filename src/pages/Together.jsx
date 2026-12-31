import { useState } from "react";
import { connectShared, getSettings, getShared, json, leaveShared, makeInvite, meet, setJson, sharedPending, syncShared } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { addDays, fmt, isoDay, monday } from "../lib/dates.mjs";
import { Icon, Line, Ring, Tick, Writing, buzz, slip } from "../bits.jsx";
import { look } from "../looks/index.js";
import { JoinForm } from "../join.jsx";

const edit = (id, fn) => setJson("together", (d) => { const g = d.goals.find((x) => x.id === id); if (g) fn(g); return d; });
export const mine = () => getSettings().me;
const KINDS = { count: "Add up to a number", weekly: "Both, every week", steps: "Steps to finish" };
const IDEAS = [
  { title: "Save for a trip together", kind: "count", target: 1500, unit: "£" },
  { title: "Both move three times a week", kind: "weekly", times: 3 },
  { title: "Cook 24 new dinners", kind: "count", target: 24, unit: "dinners" },
  { title: "Plan a weekend away", kind: "steps", steps: ["Pick three places", "Agree the dates", "Book it"] },
];
const amount = (g, n) => (g.unit === "£" ? `£${n.toLocaleString("en-GB")}` : `${n.toLocaleString("en-GB")}${g.unit ? ` ${g.unit}` : ""}`);
const sum = (g, by) => (g.log ?? []).filter((l) => !by || l.by === by).reduce((n, l) => n + (l.n ?? 0), 0);
const inWeek = (g, by, from) => (g.log ?? []).filter((l) => l.by === by && l.on >= from && l.on <= addDays(from, 6)).length;
export function share(g, people, today) {
  if (g.kind === "steps") return g.steps?.length ? g.steps.filter((s) => s.on).length / g.steps.length : 0;
  if (g.kind === "count") return g.target ? Math.min(1, sum(g) / g.target) : 0;
  const from = monday(today);
  const each = people.map((p) => Math.min(1, inWeek(g, p.id, from) / (g.times || 1)));
  return each.length ? each.reduce((a, b) => a + b, 0) / each.length : 0;
}
const said = (g, people, today) => g.kind === "steps" ? `${(g.steps ?? []).filter((s) => s.on).length} of ${g.steps?.length ?? 0} steps`
  : g.kind === "count" ? `${amount(g, sum(g))} of ${amount(g, g.target ?? 0)}` : `${people.filter((p) => inWeek(g, p.id, monday(today)) >= g.times).length} of ${people.length} there this week`;

function create(idea) {
  meet();
  const id = newId();
  setJson("together", (d) => { d.goals.push({ id, why: "", ...idea, ...(idea.kind === "steps" ? { steps: (idea.steps ?? []).map((text) => ({ id: newId(), text })) } : { log: [] }) }); return d; });
  return id;
}

export function TogetherLeft({ arg, go, today }) {
  const d = json("together");
  const me = mine();
  const s = getShared();
  const [kind, setKind] = useState("count");
  if (!me) return (
    <>
      <h1>Together</h1>
      <p>Goals and a wish list you share with someone. You each keep your own planner, and only what’s on this page is shared.</p>
      <form className="form" onSubmit={(e) => { e.preventDefault(); const n = new FormData(e.currentTarget).get("name").trim(); if (n) meet(n); }}>
        <label>Your name<input name="name" maxLength={30} autoComplete="given-name" required /></label>
        <button type="submit" className="btn main">Start sharing goals</button>
      </form>
      <h2>Been sent an invite?</h2>
      <JoinForm onDone={() => go("together")} />
    </>
  );
  return (
    <>
      <h1>Together</h1>
      <p className="people">{d.people.map((p, i) => <span key={p.id} className={`who w${i % 4}`}>{p.name}</span>)}
        <button type="button" className="link small" onClick={() => go("together", "invite")}>{getSettings().together ? (d.people.length > 1 ? "Sharing" : "Invite someone") : "Set up sharing"}</button></p>
      {s.state === "error" && <p className="error" role="alert">{s.message}</p>}
      <h2>Our goals</h2>
      <ul className="goal-list">
        {d.goals.map((g) => (
          <li key={g.id}><button type="button" aria-current={arg === g.id ? "true" : undefined} onClick={() => go("together", arg === g.id ? "" : g.id)}>
            <span className="pen">{g.title}</span><span className="bar both" role="img" aria-label={said(g, d.people, today)}><i style={{ width: `${share(g, d.people, today) * 100}%` }} /></span><small className="said">{said(g, d.people, today)}</small></button></li>))}
      </ul>
      {getSettings().together && <button type="button" className="text-btn" onClick={() => go("wishes")}><Icon name="star" />Our wish list</button>}
      {!d.goals.length && <p className="empty">Nothing yet. Add your own, or start from an idea.</p>}
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New joint goal" placeholder="Name a goal for us both" onSave={(title) => go("together", create({ title, kind, ...(kind === "count" ? { target: 100, unit: "" } : kind === "weekly" ? { times: 3 } : {}) }))} /></div>
      <div className="chips" role="group" aria-label="Kind of goal">{Object.entries(KINDS).map(([k, n]) => <button type="button" key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
      {IDEAS.some((i) => !d.goals.some((g) => g.title === i.title)) && <><h2>Ideas</h2>
        <div className="chips">{IDEAS.filter((i) => !d.goals.some((g) => g.title === i.title)).map((i) => <button type="button" className="chip" key={i.title} onClick={() => go("together", create(i))}>{i.title}</button>)}</div></>}
    </>
  );
}

const Heart = ({ on, label, onClick }) => <button type="button" className={`heart ${on ? "on" : ""}`} aria-pressed={on} aria-label={label} onClick={(e) => { if (!on) { buzz([8, 20, 8]); look().cheer?.("heart", e.currentTarget); } onClick(); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20C5 15 3 11 3 8a4.600 4.600 0 0 1 9-1.500A4.600 4.600 0 0 1 21 8c0 3-2 7-9 12z" /></svg></button>;

function Lately() {
  const d = json("together");
  const me = mine();
  const name = (id) => d.people.find((p) => p.id === id)?.name ?? "Someone";
  const all = d.goals.flatMap((g) => [
    ...(g.log ?? []).map((l) => ({ g, l, on: l.on, by: l.by, text: g.kind === "count" ? `added ${amount(g, l.n)}` : "ticked a day" })),
    ...(g.steps ?? []).filter((s) => s.on).map((s) => ({ g, l: s, on: s.on, by: s.by, text: `finished “${s.text}”` })),
  ]).sort((a, b) => b.on.localeCompare(a.on)).slice(0, 12);
  const heart = (x) => edit(x.g.id, (g) => { const l = [...(g.log ?? []), ...(g.steps ?? [])].find((y) => y.id === x.l.id); const h = (l.hearts ??= {}); h[me.id] = h[me.id] ? 0 : 1; });
  if (!all.length) return <p className="empty">When either of you makes progress, it shows here and you can send a heart back.</p>;
  return <ul className="lately">{all.map((x) => {
    const loved = Object.entries(x.l.hearts ?? {}).filter(([, v]) => v).map(([p]) => p);
    return <li key={x.g.id + x.l.id}><p><strong>{x.by === me?.id ? "You" : name(x.by)}</strong> {x.text}<small>{x.g.title}, {fmt(x.on)}{x.by === me?.id && loved.length ? `. ${loved.map(name).join(" and ")} loved this` : ""}</small></p>
      {x.by !== me?.id && <Heart on={loved.includes(me.id)} label={`Send ${name(x.by)} a heart`} onClick={() => heart(x)} />}</li>; })}</ul>;
}

function Sharing({ go }) {
  const set = getSettings();
  const s = getShared();
  const [f, setF] = useState({ repo: "", token: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const run = async (fn) => { setBusy(true); setError(""); try { await fn(); } catch (e) { setError(e.message); } setBusy(false); };
  const copy = () => navigator.clipboard.writeText(link).then(() => slip("Invite copied"), () => setError("Couldn’t copy. Select the link above and copy it."));
  if (set.together) return (
    <>
      <h2>Invite someone</h2>
      <p>They open the link, type their name, and your joint goals and shared wish list appear in a planner of their own. They don’t need a GitHub account.</p>
      {!link ? <button type="button" className="btn main" disabled={busy} onClick={() => run(async () => setLink(await makeInvite()))}>{busy ? "Checking" : "Create invite"}</button>
        : <><input className="invite" readOnly aria-label="Invite link" value={link} onFocus={(e) => e.target.select()} />
          <div className="btns">{navigator.share && <button type="button" className="btn main" onClick={() => navigator.share({ title: "Our 2027 goals", url: link }).catch(() => {})}>Send invite</button>}<button type="button" className="btn" onClick={copy}>Copy invite</button></div></>}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="small">Send it privately. Anyone with the link can see and change your joint goals and shared wish list, but nothing else. To cancel it, delete the token on GitHub.</p>
      <h2>Sharing</h2>
      <p role="status">{s.state === "error" || s.state === "offline" ? s.message : s.state === "synced" && !sharedPending() ? "Up to date." : "Syncing."}</p>
      <div className="btns"><button type="button" className="btn" onClick={() => syncShared(true)}>Sync now</button><button type="button" className="btn" onClick={() => { leaveShared(); go("together"); }}>Stop sharing on this device</button></div>
    </>
  );
  return (
    <>
      <h2>Set up sharing</h2>
      <p>One of you does this once. What you share gets a private repository of its own, so your journal, notes and money stay out of it.</p>
      <ol className="steps">
        <li><a href="https://github.com/new?name=our-2027-goals&visibility=private" target="_blank" rel="noreferrer">Create a private repository</a> just for this.</li>
        <li><a href="https://github.com/settings/personal-access-tokens/new?name=Our+2027+goals&contents=write&expires_in=365" target="_blank" rel="noreferrer">Create a fine-grained token</a>. Choose “Only select repositories” and pick that one. Set Contents to Read and write.</li>
        <li>Paste both here, then send an invite.</li>
      </ol>
      <form className="form" onSubmit={(e) => { e.preventDefault(); run(async () => { await connectShared(f); meet(); slip("Sharing is on"); }); }}>
        <label>Shared repository<input value={f.repo} onChange={(e) => setF({ ...f, repo: e.target.value })} placeholder="your-name/our-2027-goals" autoCapitalize="off" autoCorrect="off" spellCheck="false" pattern="(https://github\.com/)?[\w.\-]+/[\w.\-]+/?" title="your-name/repository" required /></label>
        <label>Shared token<input type="password" autoComplete="off" value={f.token} onChange={(e) => setF({ ...f, token: e.target.value })} placeholder="github_pat_…" required /></label>
        <button type="submit" className="btn main" disabled={busy}>{busy ? "Checking" : "Turn on sharing"}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

function Joint({ g, go, today }) {
  const d = json("together");
  const me = mine();
  const [from, setFrom] = useState(monday(today));
  const idx = (id) => Math.max(0, d.people.findIndex((p) => p.id === id)) % 4;
  const name = (id) => (id === me.id ? "You" : d.people.find((p) => p.id === id)?.name ?? "Someone");
  const full = share(g, d.people, today) === 1;
  const numeric = (v) => { const n = parseFloat(v.replace(/[£,\s]/g, "")); return Number.isFinite(n) ? n : null; };
  const weeks = g.kind === "weekly" ? [...new Set((g.log ?? []).map((l) => monday(l.on)))].filter((w) => d.people.length && d.people.every((p) => inWeek(g, p.id, w) >= g.times)).length : 0;
  return (
    <>
      <div className="goal-title"><Line wrap value={g.title} label="Joint goal" onSave={(title) => edit(g.id, (x) => { x.title = title; })} /><Ring on={full} /></div>
      <Writing label="Why it matters to us" rows={1} value={g.why ?? ""} onChange={(v) => edit(g.id, (x) => { x.why = v; })} placeholder="What will this feel like in December?" />
      {g.kind === "count" && <>
        <h2>{amount(g, sum(g))}<small>of {amount(g, g.target ?? 0)}</small></h2>
        <div className="split" role="img" aria-label={d.people.map((p) => `${name(p.id)} ${amount(g, sum(g, p.id))}`).join(", ")}>{d.people.map((p) => <i key={p.id} className={`w${idx(p.id)}`} style={{ width: `${Math.min(100, (Math.max(0, sum(g, p.id)) / Math.max(g.target || 1, sum(g))) * 100)}%` }} />)}</div>
        <p className="people">{d.people.map((p) => <span key={p.id} className={`who w${idx(p.id)}`}>{name(p.id)}: {amount(g, sum(g, p.id))}</span>)}</p>
        <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave inputMode="decimal" label="Add progress" placeholder={g.unit === "£" ? "Add an amount" : "Add a number"} onSave={(v) => { const n = numeric(v); if (!n) return; const id = newId(); edit(g.id, (x) => x.log.push({ id, by: me.id, on: isoDay(), n })); const el = document.activeElement; if (el) look().cheer?.("tick", el); slip(`Added ${amount(g, n)}`, () => edit(g.id, (x) => { x.log = x.log.filter((l) => l.id !== id); })); }} /></div>
        <div className="two"><label className="field"><span className="head">Target</span><Line inputMode="decimal" label="Target" value={String(g.target ?? "")} onSave={(v) => { const n = numeric(v); if (n > 0) edit(g.id, (x) => { x.target = n; }); }} /></label>
          <label className="field"><span className="head">Counted in</span><Line label="Unit" placeholder="£, km, dinners" value={g.unit ?? ""} onSave={(v) => edit(g.id, (x) => { x.unit = v; })} /></label></div>
      </>}
      {g.kind === "weekly" && <>
        <div className="week-head after"><button type="button" aria-label="Previous week" onClick={() => setFrom(addDays(from, -7))}><Icon name="left" /></button><h2>{fmt(from)} to {fmt(addDays(from, 6))}</h2><button type="button" aria-label="Next week" onClick={() => setFrom(addDays(from, 7))}><Icon name="right" /></button></div>
        {d.people.map((p) => { const n = inWeek(g, p.id, from); return (
          <div key={p.id} className="pair"><p className="people"><span className={`who w${idx(p.id)}`}>{name(p.id)}</span><small>{n >= g.times ? "There" : `${n} of ${g.times}`}</small></p>
            <div className="seven">{Array.from({ length: 7 }, (_, i) => { const iso = addDays(from, i); const id = `${p.id}-${iso}`; const on = (g.log ?? []).some((l) => l.id === id); return (
              <div key={iso} className={iso === today ? "now" : ""}><small>{"MTWTFSS"[i]}</small>
                <button type="button" className={`daybox w${idx(p.id)} ${on ? "on" : ""}`} disabled={p.id !== me.id || iso > today} aria-pressed={on} aria-label={`${name(p.id)}, ${fmt(iso, { weekday: "long", day: "numeric", month: "long" })}`}
                  onClick={(e) => { if (!on) { buzz(10); look().cheer?.("tick", e.currentTarget); } edit(g.id, (x) => { x.log = on ? x.log.filter((l) => l.id !== id) : [...(x.log ?? []), { id, by: me.id, on: iso }]; }); }} /></div>); })}</div></div>); })}
        <p>{weeks ? `${d.people.length > 1 ? (d.people.length > 2 ? "You’ve all" : "You’ve both") : "You’ve"} made it in ${weeks} ${weeks === 1 ? "week" : "weeks"} so far.` : `Reach ${g.times} each in a week to start your count.`}</p>
        <h2>Times a week, each</h2>
        <div className="chips">{[1, 2, 3, 4, 5, 6, 7].map((n) => <button type="button" className="chip" key={n} aria-pressed={g.times === n} onClick={() => edit(g.id, (x) => { x.times = n; })}>{n}</button>)}</div>
      </>}
      {g.kind === "steps" && <>
        <h2>Steps<small>{said(g, d.people, today)}</small></h2>
        <ul className="list">{(g.steps ?? []).map((s) => (
          <li key={s.id} className={`task ${s.on ? "done" : ""}`}><Tick on={!!s.on} label={s.text} onChange={(v) => edit(g.id, (x) => { const y = x.steps.find((z) => z.id === s.id); y.on = v ? isoDay() : null; y.by = v ? me.id : null; })} />
            <div className="body"><div className="struck"><Line wrap value={s.text} label="Step" onSave={(text) => edit(g.id, (x) => { x.steps.find((z) => z.id === s.id).text = text; })} /></div>
              <div className="detail-row">{s.on ? <span className="small">{name(s.by)}, {fmt(s.on)}</span>
                : <button type="button" className="link small" onClick={() => edit(g.id, (x) => { const y = x.steps.find((z) => z.id === s.id); const ids = ["", ...d.people.map((p) => p.id)]; y.who = ids[(ids.indexOf(y.who ?? "") + 1) % ids.length]; })}>{s.who ? `For ${s.who === me.id ? "you" : name(s.who)}` : "For either of us"}</button>}
                <button type="button" className="icon-btn" aria-label={`Delete ${s.text}`} onClick={() => { const i = g.steps.indexOf(s); edit(g.id, (x) => { x.steps = x.steps.filter((z) => z.id !== s.id); }); slip("Step deleted", () => edit(g.id, (x) => x.steps.splice(i, 0, s))); }}><Icon name="x" /></button></div></div></li>))}</ul>
        <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New step" placeholder="Add a step" onSave={(text) => edit(g.id, (x) => (x.steps ??= []).push({ id: newId(), text }))} /></div>
      </>}
      <button type="button" className="text-btn" onClick={() => { go("together"); setJson("together", (x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id) })); slip("Joint goal deleted", () => setJson("together", (x) => { if (!x.goals.some((y) => y.id === g.id)) x.goals.push(g); return x; })); }}><Icon name="bin" />Delete goal for everyone</button>
    </>
  );
}

export function TogetherRight({ arg, go, today }) {
  const d = json("together");
  if (!mine()) return <p className="empty">Save up together, keep each other moving, or work through a plan. You’ll both see every bit of progress.</p>;
  const g = d.goals.find((x) => x.id === arg);
  if (g) return <Joint key={g.id} g={g} go={go} today={today} />;
  if (arg === "invite") return <Sharing go={go} />;
  return <><h2>Lately</h2><Lately />{!getSettings().together && <><h2>Only on this device so far</h2><p>Set up sharing to work on these with someone else.</p><button type="button" className="btn main" onClick={() => go("together", "invite")}>Set up sharing</button></>}</>;
}
