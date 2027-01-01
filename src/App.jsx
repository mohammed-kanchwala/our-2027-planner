import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useStore, isEmpty, getSettings, getSync, syncNow, storage, importFile, readInvite, write } from "./store.js";
import { look, onDeviceTheme, useLook } from "./looks/index.js";
import { Picker } from "./picker.jsx";
import { JoinForm } from "./join.jsx";
import { daySoFar } from "./day.js";
import { exampleFiles } from "./examples.mjs";
import { isoDay, addDays, isIso } from "./lib/dates.mjs";
import { Icon, Slip, reduced } from "./bits.jsx";
import { TodayLeft, TodayRight } from "./pages/Today.jsx";
import { TasksLeft, TasksRight } from "./pages/Tasks.jsx";
import { GoalsLeft, GoalsRight } from "./pages/Goals.jsx";
import { HabitsLeft, HabitsRight } from "./pages/Habits.jsx";
import { GymLeft, GymRight } from "./pages/Gym.jsx";
import { MoneyLeft, MoneyRight } from "./pages/Money.jsx";
import { JournalLeft, JournalRight } from "./pages/Journal.jsx";
import { NotesLeft, NotesRight } from "./pages/Notes.jsx";
import { ClientsLeft, ClientsRight } from "./pages/Clients.jsx";
import { RenewalsLeft, RenewalsRight } from "./pages/Renewals.jsx";
import { WishesLeft, WishesRight } from "./pages/Wishes.jsx";
import { DocumentsLeft, DocumentsRight } from "./pages/Documents.jsx";
import { TogetherLeft, TogetherRight } from "./pages/Together.jsx";
import { SyncLeft, SyncRight, syncText } from "./pages/Sync.jsx";

const PAGES = {
  today: ["Today", TodayLeft, TodayRight], tasks: ["Tasks", TasksLeft, TasksRight], goals: ["Goals", GoalsLeft, GoalsRight], together: ["Together", TogetherLeft, TogetherRight],
  habits: ["Habits", HabitsLeft, HabitsRight], gym: ["Gym", GymLeft, GymRight], money: ["Money", MoneyLeft, MoneyRight], journal: ["Journal", JournalLeft, JournalRight],
  notes: ["Notes", NotesLeft, NotesRight], clients: ["Clients", ClientsLeft, ClientsRight], renewals: ["Renewals", RenewalsLeft, RenewalsRight], documents: ["Documents", DocumentsLeft, DocumentsRight], wishes: ["Wish list", WishesLeft, WishesRight], sync: ["Settings", SyncLeft, SyncRight],
};
const ORDER = Object.keys(PAGES);
const parse = () => {
  const [page, ...arg] = location.hash.replace(/^#\/?/, "").split("/");
  let a = arg.join("/");
  try { a = decodeURIComponent(a); } catch { a = ""; }
  if (page === "join") return { page, arg: a };
  return PAGES[page] ? { page, arg: a } : { page: "today", arg: "" };
};
const hash = (page, arg) => `#/${page}${arg ? `/${encodeURIComponent(arg)}` : ""}`;

/** Lift the current page as a loose leaf and turn it, while the new spread waits underneath. */
function turn(book, back, change) {
  book.querySelectorAll(".leaf, .cover-old").forEach((n) => n.remove());
  if (reduced() || !book.animate) { change(); return; }
  const wide = matchMedia("(min-width: 900px)").matches;
  const copy = (sel) => {
    const src = book.querySelector(sel);
    const c = src.cloneNode(true);
    c.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    const [a, b] = [src, c].map((n) => n.querySelectorAll("input, textarea, select"));
    a.forEach((n, i) => { b[i].value = n.value; });
    return [c, src.scrollTop];
  };
  const wrap = (cls, [node, top]) => { const w = document.createElement("div"); w.className = cls; w.inert = true; w.ariaHidden = "true"; w.append(node); return [w, node, top]; };
  const parts = wide
    ? [wrap(`leaf ${back ? "from-left" : "from-right"}`, copy(back ? ".page.left" : ".page.right")), wrap(`cover-old ${back ? "right" : "left"}`, copy(back ? ".page.right" : ".page.left"))]
    : [wrap("leaf single", copy(".page.left"))];
  const y = scrollY;
  flushSync(change);
  if (!wide) { scrollTo(0, 0); parts[0][1].style.marginTop = `${-y}px`; }
  for (const [w, node, top] of parts) { book.append(w); node.scrollTop = top; }
  const [leaf, old] = parts.map((p) => p[0]);
  const blank = document.createElement("div");
  blank.className = "leaf-back";
  leaf.append(blank);
  const frames = wide ? [{ transform: "rotateY(0)" }, { transform: `rotateY(${back ? 180 : -180}deg)` }]
    : back ? [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(40px)", opacity: 0 }]
      : [{ transform: "rotateX(0)", opacity: 1 }, { transform: "rotateX(75deg)", opacity: 0 }];
  leaf.animate(frames, { duration: wide ? 560 : 320, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" }).finished.then(() => {
    old?.remove();
    return leaf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: wide ? 140 : 1, fill: "forwards" }).finished;
  }).then(() => leaf.remove(), () => {});
}

function Cover({ open, invite, leave }) {
  const [error, setError] = useState("");
  const [paste, setPaste] = useState(false);
  const start = () => { for (const [p, t] of Object.entries(exampleFiles())) write(p, t); open("today"); };
  const pick = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { importFile(await f.text()); open("today"); } catch (err) { setError(err.message); }
  };
  const inv = invite ? readInvite(invite) : null;
  const { Hero } = look();
  return (
    <main className="cover">
      <div className="board">
        {Hero && <div className="hero"><Hero /></div>}
        <h1>2027</h1>
        <div className="label">
          {invite ? (inv ? <>
            <p>{inv.from ? `${inv.from} wants` : "Someone wants"} to share goals for 2027 with you. You’ll get a planner of your own, and only joint goals and a shared wish list are shared.</p>
            <JoinForm code={invite} onDone={() => open("together")} />
            <p className="small">On an iPhone, add this page to your Home Screen first, then open it there and paste the invite.</p></>
            : <><p>This invite link isn’t complete. Ask for it again, and copy the whole link.</p><button type="button" className="btn main" onClick={leave}>Open the planner</button></>)
            : paste ? <><p>Paste the whole link you were sent.</p><JoinForm onDone={() => open("together")} /><button type="button" className="btn" onClick={() => setPaste(false)}>Back</button></>
              : <>
                <p>Your planner starts here. Everything is saved on this device, and in your own private GitHub repository once you connect it.</p>
                <button type="button" className="btn main" onClick={start}>Start with examples</button>
                <label className="btn">Open a planner file<input type="file" accept=".json,application/json" onChange={pick} /></label>
                <button type="button" className="btn" onClick={() => open("sync")}>Connect GitHub</button>
                <button type="button" className="btn" onClick={() => setPaste(true)}>Paste an invite</button>
              </>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </main>
  );
}

export default function App() {
  useStore();
  const [route, setRoute] = useState(parse);
  const [opened, setOpened] = useState(() => !isEmpty());
  const [more, setMore] = useState(false);
  const [styles, setStyles] = useState(false);
  const [, flip] = useState(0);
  useEffect(() => onDeviceTheme(() => flip((n) => n + 1)), []); // the device changed between day and night
  const lk = useLook(getSettings().style, getSettings().theme);
  const [today, setToday] = useState(isoDay);
  const book = useRef(null);
  const now = useRef(route);

  const show = (next) => {
    const was = now.current;
    if (was.page === next.page && was.arg === next.arg) return;
    now.current = next; // where we are heading, so quick taps never land on the wrong page
    const [i, j] = [ORDER.indexOf(was.page), ORDER.indexOf(next.page)];
    const back = i === j ? (next.arg || today) < (was.arg || today) : j < i;
    // Switching which goal or note is open doesn't turn the page; moving between days and sections does.
    if (book.current && (i !== j || next.page === "today")) (look().turn ?? turn)(book.current, back, () => setRoute(next), ORDER.indexOf(next.page));
    else {
      setRoute(next);
      // On the phone the second page is further down, so bring what was opened into view.
      if (next.arg && next.page !== "gym" && matchMedia("(max-width: 899px)").matches) requestAnimationFrame(() => book.current?.querySelector(".page.right")?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" }));
    }
  };
  const go = (page, arg = "") => { setMore(false); if (location.hash !== hash(page, arg)) location.hash = hash(page, arg); };

  useEffect(() => {
    const onHash = () => show(parse());
    const tick = () => setToday(isoDay());
    addEventListener("hashchange", onHash);
    document.addEventListener("visibilitychange", tick);
    const t = setInterval(tick, 30000);
    return () => { removeEventListener("hashchange", onHash); document.removeEventListener("visibilitychange", tick); clearInterval(t); };
  });
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !opened) return;
      const day = isIso(now.current.arg) ? now.current.arg : isoDay();
      if (e.key >= "1" && e.key <= "9") go(ORDER[e.key - 1]);
      else if (e.key === "n") { e.preventDefault(); document.querySelector("[data-new]")?.focus(); }
      else if (now.current.page === "today" && e.key === "ArrowLeft") go("today", addDays(day, -1));
      else if (now.current.page === "today" && e.key === "ArrowRight") go("today", addDays(day, 1));
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [opened]);
  useEffect(() => { document.title = opened ? `${PAGES[route.page]?.[0] ?? "Join"}, 2027 planner` : "2027 planner"; }, [route.page, opened]);

  // replaceState, so an invite's token doesn't stay in the address bar or the history
  const enter = (p) => { const r = { page: p, arg: "" }; history.replaceState(null, "", hash(p)); now.current = r; setRoute(r); setOpened(true); };
  if (!opened || route.page === "join") return <Cover key={route.page} open={enter} invite={route.page === "join" ? route.arg : ""} leave={() => { history.replaceState(null, "", "#/"); setRoute(parse()); now.current = parse(); }} />;
  const [, Left, Right] = PAGES[route.page];
  const props = { arg: route.arg, go, today };
  const s = getSync();
  const tab = (p, extra = {}) => (
    <button type="button" key={p} className={`tab t-${p}`} aria-current={route.page === p ? "page" : undefined} onClick={() => go(p)} {...extra}>
      {ICON_TABS.includes(p) && <Icon name={p} />}<span>{PAGES[p][0]}</span>
    </button>
  );
  return (
    <div className={`desk on-${route.page}`} style={{ "--depth": ORDER.indexOf(route.page) / (ORDER.length - 1) }}>
      {lk.Stage && <header className={`stage ${route.page === "today" ? "" : "compact"}`}><lk.Stage {...props} day={route.page === "today" && isIso(route.arg) ? route.arg : today} so={daySoFar(route.page === "today" && isIso(route.arg) ? route.arg : today)} page={route.page} /></header>}
      <main className="book" ref={book}>
        <section className="page left" key={`l-${route.page}`}><Left {...props} /></section>
        <div className="rings" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
        <section className="page right" key={`r-${route.page}`}><Right {...props} /></section>
      </main>
      <nav className="tabs" aria-label="Sections">
        {ORDER.map((p) => tab(p))}
        <button type="button" className="tab more" aria-expanded={more} aria-current={!ICON_TABS.includes(route.page) ? "page" : undefined} onClick={() => setMore(!more)}><Icon name="more" /><span>{ICON_TABS.includes(route.page) ? "More" : PAGES[route.page][0]}</span></button>
      </nav>
      {more && <div className="sheet" role="menu" onClick={(e) => e.target === e.currentTarget && setMore(false)}><div>{ORDER.filter((p) => !ICON_TABS.includes(p)).map((p) => <button type="button" role="menuitem" className={`t-${p}`} key={p} onClick={() => go(p)}>{PAGES[p][0]}</button>)}<button type="button" role="menuitem" className="t-style" onClick={() => { setMore(false); setStyles(true); }}>Change style</button></div></div>}
      <div className="foot"><button type="button" className={`status ${s.state}`} onClick={() => (s.state === "off" || s.state === "error" ? go("sync") : syncNow(true))}>
        {storage.ok ? (s.state === "off" && getSettings().together ? "Only what you share is synced" : syncText(s)) : "This browser can’t save. Export before you close."}
      </button>
      <button type="button" className="style-btn" onClick={() => setStyles(true)}>Change style</button></div>
      <Picker open={styles} onClose={() => setStyles(false)} />
      <Slip />
    </div>
  );
}
const ICON_TABS = ["today", "tasks", "goals", "habits"];
