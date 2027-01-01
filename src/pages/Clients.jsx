import { useState } from "react";
import { blobFor, json, read, setJson } from "../store.js";
import { newId } from "../lib/markdown.mjs";
import { fmt, isoDay } from "../lib/dates.mjs";
import { GROUPS, asked, cleared, dial, draftOf, due, gaps, inStage, mail, pictureOf, register, stageOf, step, steps, whole } from "../lib/clients.mjs";
import { Icon, Line, Tick, Writing, slip } from "../bits.jsx";
import { Fact, useReveal } from "../facts.jsx";
import { Picture } from "../attached.jsx";

const data = () => json("clients");
const edit = (id, fn) => setJson("clients", (d) => { const c = d.items.find((x) => x.id === id); if (c) fn(c); return d; });
const put = (id, k) => (v) => edit(id, (c) => { if (v) c[k] = v; else delete c[k]; });
const top = (k) => (v) => setJson("clients", (d) => { if (v) d[k] = v; else delete d[k]; return d; });
const day = (iso) => fmt(iso, { day: "numeric", month: "short" });
const copy = (text, what) => navigator.clipboard.writeText(text).then(() => slip(`${what} copied`), () => slip("Couldn’t copy. Select the words instead."));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Row({ c, arg, go, today }) {
  const s = stageOf(c);
  const late = s === "wait" && c.next && c.next <= today;
  return (
    <li><button type="button" className="runs wish" aria-current={c.id === arg ? "true" : undefined} onClick={() => go("clients", c.id)}>
      <span className="pen">{c.title}</span><b className={late ? "late" : ""}>{s === "wait" && c.next ? (late ? (c.chased ? "Time to stop" : "Chase now") : `${c.chased ? "Until" : "Chase"} ${day(c.next)}`) : s === "ring" && c.next ? (c.next <= today ? "Try again" : `Again ${day(c.next)}`) : s === "no" && c.stop ? "Don’t contact" : ""}</b>
      <small>{[c.what, c.where].filter(Boolean).join(", ")}</small><small>{pictureOf(c) ? "Picture ready" : draftOf(c) ? "Email drafted" : ""}</small>
    </button></li>
  );
}

/** What has to be settled before anyone is contacted. */
function Before({ list, open }) {
  const set = (id) => (on) => setJson("clients", (d) => { const b = d.before.find((x) => x.id === id); if (b) b.on = on ? isoDay() : null; return d; });
  return <section><h2>Before you contact anyone<small>{list.filter((b) => b.on).length} of {list.length}</small></h2>
    <ul className="list">{list.map((b) => <li key={b.id} className={`task ${b.on ? "done" : ""}`}><Tick on={!!b.on} label={b.title} onChange={set(b.id)} /><div className="body"><span className="pen">{b.title}</span></div></li>)}</ul>
    {!open && <p className="small">Finding and drawing are fine now. Ringing and emailing wait for these.</p>}</section>;
}

export function ClientsLeft({ arg, go, today }) {
  const [old, setOld] = useState(false);
  const d = data();
  const open = cleared(d);
  const before = d.before ?? [];
  const no = inStage(d.items, "no");
  const won = inStage(d.items, "won").length;
  const add = (title) => { const id = newId(); setJson("clients", (x) => { x.items.push({ id, title }); return x; }); go("clients", id); };
  const list = (l) => <ul className="run-list">{l.map((c) => <Row key={c.id} c={c} arg={arg} go={go} today={today} />)}</ul>;
  return (
    <>
      <h1>Clients</h1>
      {d.items.length > 0 && <p className="small">{count(d.items.length, "business", "businesses")}, {asked(d.items)} asked, {count(won, "client", "clients")}</p>}
      <div className="new-task"><Icon name="plus" /><Line data-new clearOnSave label="New business" placeholder="Add a business to ask" onSave={add} /></div>
      {before.length > 0 && !open && <Before list={before} />}
      {!d.items.length && <p className="empty">Add a business you could help. Then ring, send, chase once, and see who says yes.</p>}
      {GROUPS.map(([k, name]) => { const l = inStage(d.items, k); return l.length > 0 && <section key={k}><h2>{name}<small>{l.length}</small></h2>{list(l)}</section>; })}
      {no.length > 0 && <button type="button" className="text-btn" aria-expanded={old} onClick={() => setOld(!old)}>{old ? "Hide the ones you’ve left" : `Show the ones you’ve left (${no.length})`}</button>}
      {old && list(no)}
      {before.length > 0 && open && <Before list={before} open />}
      {arg && <button type="button" className="text-btn" onClick={() => go("clients")}><Icon name="pen" />Words you reuse</button>}
    </>
  );
}

export function ClientsRight({ arg, go, today }) {
  const c = data().items.find((x) => x.id === arg);
  return c ? <Client key={c.id} c={c} go={go} today={today} /> : <Words go={go} />;
}

function Words({ go }) {
  const d = data();
  const guide = d.guide && read(`notes/${d.guide}.md`) !== null;
  return (
    <>
      <h2>Words you reuse</h2>
      {guide && <button type="button" className="text-btn" onClick={() => go("notes", d.guide)}><Icon name="right" />How it all works</button>}
      <Writing label="At the end of every message" rows={3} value={d.ending ?? ""} onChange={top("ending")} placeholder="Your name and address, where you found theirs, and how to say no" />
      <Writing label="If there’s no reply after a week" rows={3} value={d.chase ?? ""} onChange={top("chase")} placeholder="One short, friendly nudge" />
    </>
  );
}

const HEAD = {
  ring: () => ["Ring or visit", "Check the number on TPS and CTPS before you ring. A visit needs no check."],
  email: () => ["Email first", "Read it through, then send it from your business address. Three a week at most."],
  send: (c) => [pictureOf(c) ? "Send the picture" : "Send the email", "They said yes, so they’re expecting it."],
  wait: (c, today) => (c.chased ? (c.next > today ? [`Leave it until ${day(c.next)}`, "You’ve chased once. If nothing comes, stop there."] : ["Time to stop", "You’ve chased once. Leave it there, and ask someone new."]) : c.next > today ? [`Chase on ${day(c.next)}`, "Give them a week, then ask once more."] : ["Chase today", "Ask once more, then leave it."]),
  talk: () => ["Talking", "Agree one page in writing: the job, the price and the date."],
  won: () => ["A client", "Ask for a testimonial when the work is live."],
  no: (c) => (c.stop ? ["Don’t contact", `They said no on ${day(c.stop)}.`] : ["Left for now", "You can come back to this one later."]),
};

/** Words to say or send, with what's missing named. */
function Script({ label, text, children }) {
  const miss = gaps(text);
  return <div className="script"><h3 className="part">{label}</h3><blockquote>{text}</blockquote>{miss.length > 0 && <p className="error">Fill in {miss.join(" and ")} first.</p>}<div className="btns">{children}</div></div>;
}

/** The phone's own share sheet, so the picture goes straight into an email. Elsewhere it's saved. */
async function take(path, title) {
  try {
    const blob = await blobFor(path);
    if (!blob) return slip("The picture hasn’t arrived here yet. Sync, then try again.");
    const name = `${title.replace(/[^\p{L}\p{N} &-]/gu, "").trim() || "Website"} idea.${path.split(".").pop()}`;
    const file = new File([blob], name, { type: blob.type });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (e) { if (e.name !== "AbortError") slip(e.message); }
}

function Client({ c, go, today }) {
  useReveal(c.id);
  const [more, setMore] = useState(false);
  const d = data();
  const s = stageOf(c);
  const open = cleared(d);
  const held = !open && s !== "no" && s !== "won";
  const [head, line] = held ? ["Not yet", `${count(d.before.filter((b) => !b.on).length, "thing", "things")} to settle before you contact anyone. They’re at the top of the Clients page.`] : HEAD[s](c, today);
  const pic = pictureOf(c);
  const message = whole(c.message, d.ending);
  const draft = draftOf(c);
  const chase = whole(c.chase ?? d.chase, d.ending);
  const tel = dial(c.phone);
  const act = (x) => { const was = structuredClone(c); edit(c.id, (y) => step(y, x.id, today, newId())); slip(x.say, () => edit(c.id, (y) => { for (const k of Object.keys(y)) delete y[k]; Object.assign(y, was); })); };
  const bin = () => { setJson("clients", (x) => ({ ...x, items: x.items.filter((y) => y.id !== c.id) })); go("clients"); slip(`${c.title} deleted`, () => { setJson("clients", (x) => { if (!x.items.some((y) => y.id === c.id)) x.items.push(c); return x; }); go("clients", c.id); }); };
  const sending = (text, what) => <>{mail(c, text) && !gaps(text).length && <a className="btn" href={mail(c, text)}>Write the email</a>}<button type="button" className="btn" onClick={() => copy(text, what)}>Copy the words</button></>;
  return (
    <>
      <Line className="note-title" value={c.title} label="Business" onSave={(t) => edit(c.id, (x) => { x.title = t; })} />
      <div className="note-bar"><button type="button" className="text-btn to-list" onClick={() => go("clients")}><Icon name="left" />All clients</button></div>
      <p className={`far stage-${s}`}><b>{head}</b><span>{line}</span></p>
      {c.why && <p className="why">{c.why}</p>}
      {pic && <div className="idea"><Picture path={pic} name={`Website idea for ${c.title}`} /></div>}
      {!held && <>
        {s === "ring" && c.ask && <Script label="What to say" text={c.ask}>{tel && <a className="btn main" href={tel}>Ring {c.phone}</a>}</Script>}
        {s === "ring" && !c.ask && tel && <div className="btns"><a className="btn main" href={tel}>Ring {c.phone}</a></div>}
        {(s === "email" || s === "send") && draft && <><p>The words are in your business Gmail, under Drafts.</p><div className="btns"><a className="btn main" href={draft} target="_blank" rel="noreferrer">Open the draft</a></div></>}
        {(s === "send" || s === "email") && !draft && (c.message ? <Script label={c.subject ? `Subject: ${c.subject}` : "The message"} text={message}>{sending(message, "Message")}{pic && <button type="button" className="btn" onClick={() => take(pic, c.title)}>Get the picture</button>}</Script> : <p>Write the message below first{pic ? "" : ", and draw the picture"}.</p>)}
        {s === "wait" && !c.chased && c.next <= today && (c.chase ?? d.chase) && <Script label="One more try" text={chase}>{sending(chase, "Message")}</Script>}
        {steps(c).length > 0 && <><h3 className="part next">What happened?</h3><div className="btns happened">{steps(c).map((x) => <button type="button" className="btn" key={x.id} onClick={() => act(x)}>{x.label}</button>)}</div></>}
      </>}
      {c.log?.length > 0 && <><h2>So far</h2><ul className="so-far">{[...c.log].reverse().map((l) => <li key={l.id}><span>{l.text}</span><small>{day(l.on)}</small></li>)}</ul></>}
      <Writing label="Notes" rows={2} value={c.note ?? ""} onChange={put(c.id, "note")} placeholder="Who you spoke to, and what they said" />
      <button type="button" className="text-btn" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="pen" />{more ? "Hide the details" : "Details and wording"}</button>
      {more && <>
        <div className="facts">
          <Fact label="Trade" value={c.what} onSave={put(c.id, "what")} />
          <Fact label="Where" value={c.where} onSave={put(c.id, "where")} />
          <Fact label="Phone" type="tel" value={c.phone} onSave={put(c.id, "phone")} />
          <Fact label="Email" type="email" value={c.email} onSave={put(c.id, "email")} />
          <Fact label="Company no." value={c.company} onSave={put(c.id, "company")} />
          <Fact label="Subject" value={c.subject} onSave={put(c.id, "subject")} />
        </div>
        <Writing label="What to say" rows={2} value={c.ask ?? ""} onChange={put(c.id, "ask")} placeholder="Two sentences, and a question they can say yes to" />
        <Writing label="Message" rows={4} value={c.message ?? ""} onChange={put(c.id, "message")} placeholder="Goes with the picture" />
        {register(c.company) && <p><a href={register(c.company)} target="_blank" rel="noreferrer">See if they’re still trading</a></p>}
        <button type="button" className="text-btn" onClick={bin}><Icon name="bin" />Delete business</button>
      </>}
    </>
  );
}

/** On Today, when somebody is waiting for a picture or a reply is overdue. */
export function ClientsToday({ go, today }) {
  const [c, ...more] = due(data(), today);
  if (!c) return null;
  const send = stageOf(c) === "send";
  return <button type="button" className="sticky" onClick={() => go("clients", c.id)}><strong>{send ? "Send it" : c.chased ? "Let it go" : "Chase"}</strong><span>{c.title}. {send ? "They said yes." : c.chased ? "No reply after one chase." : "A week has gone by with no reply."}{more.length > 0 && ` ${more.length} more to do.`}</span></button>;
}
