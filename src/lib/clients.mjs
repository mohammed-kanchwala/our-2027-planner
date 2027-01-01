/* Clients: businesses to offer work to, one at a time, from the first ring to a yes.
 *   before: [{ id, title, on }]  what must be settled before contacting anyone. `on` is the day it was
 *   items:  [{ id, title, what?, where?, phone?, email?, company?, picture?, why?, ask?, subject?, message?, note?,
 *              first?, draft?, chase?, stage?, next?, chased?, stop?, log?: [{ id, on, text }] }]
 *           first: "email" starts with an email instead of a ring. `draft` links to it in Gmail, where its words are kept.
 *   ending, chase, guide: words added to every message, the one follow-up, and the note that explains it all */
import { addDays } from "./dates.mjs";

export const GROUPS = [["send", "Ready to send"], ["wait", "Waiting for a reply"], ["talk", "Talking"], ["ring", "To ring"], ["email", "To email"], ["won", "Clients"]];
const KNOWN = new Set([...GROUPS.map(([k]) => k), "no"]);
export const stageOf = (c) => (KNOWN.has(c.stage) ? c.stage : c.first === "email" ? "email" : "ring");
export const inStage = (items, stage) => items.filter((c) => stageOf(c) === stage).sort((a, b) => (stage === "wait" || stage === "ring" ? (a.next ?? "").localeCompare(b.next ?? "") : 0));
/** Nobody is contacted until everything in `before` is settled. */
export const cleared = (d) => (d.before ?? []).every((b) => b.on);
export const asked = (items) => items.filter((c) => c.log?.length).length;

/** What can happen next: { id, label, say, main? }. `say` goes in the history. */
const STEPS = {
  ring: [{ id: "yes", label: "Yes, send it", say: "Said yes, send it", main: true }, { id: "out", label: "No answer", say: "No answer" }, { id: "stop", label: "Not interested", say: "Not interested" }],
  email: [{ id: "sent", label: "I’ve sent it", say: "Sent", main: true }, { id: "stop", label: "Don’t contact", say: "Not contacting" }],
  send: [{ id: "sent", label: "I’ve sent it", say: "Sent", main: true }, { id: "stop", label: "Not interested", say: "Not interested" }],
  wait: [{ id: "talk", label: "They replied", say: "Replied", main: true }, { id: "chased", label: "I’ve chased", say: "Chased" }, { id: "quiet", label: "No reply, leave it", say: "No reply" }, { id: "stop", label: "Not interested", say: "Not interested" }],
  talk: [{ id: "won", label: "They’re a client", say: "Became a client", main: true }, { id: "later", label: "Not this time", say: "Not this time" }],
  won: [], no: [{ id: "back", label: "Put it back on the list", say: "Back on the list" }],
};
export const steps = (c) => STEPS[stageOf(c)].filter((s) => !(s.id === "chased" && c.chased) && !(s.id === "back" && c.stop));

/** Take one step. Changes `c`. */
export function step(c, id, today, logId) {
  const s = steps(c).find((x) => x.id === id);
  if (!s) return c;
  delete c.next;
  if (id === "yes") c.stage = "send";
  if (id === "out") c.next = addDays(today, 2);
  if (id === "sent") { c.stage = "wait"; c.next = addDays(today, 7); delete c.chased; }
  if (id === "chased") { c.chased = today; c.next = addDays(today, 7); }
  if (id === "talk") c.stage = "talk";
  if (id === "won") c.stage = "won";
  if (id === "stop") { c.stage = "no"; c.stop = today; }
  if (id === "quiet" || id === "later") c.stage = "no";
  if (id === "back") { c.stage = c.first === "email" ? "email" : "ring"; delete c.chased; }
  (c.log ??= []).push({ id: logId, on: today, text: s.say });
  return c;
}
/** Worth doing today: something they said yes to, then replies to chase. */
export const due = (d, today) => (cleared(d) ? [...inStage(d.items, "send"), ...inStage(d.items, "wait").filter((c) => c.next && c.next <= today)] : []);

/** A message with the ending every one of them needs. */
export const whole = (text, ending) => [text, ending].map((s) => (s ?? "").trim()).filter(Boolean).join("\n\n");
/** What's still to fill in, such as [business address]. */
export const gaps = (text) => [...new Set((text ?? "").match(/\[[^\]\n]+\]/g) ?? [])];
export const dial = (s) => { const n = (s ?? "").replace(/[^\d+]/g, ""); return /^\+?\d{6,15}$/.test(n) ? `tel:${n}` : ""; };
export const mail = (c, body) => (/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(c.email ?? "") ? `mailto:${c.email}?subject=${encodeURIComponent(c.subject ?? "")}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}` : "");
export const register = (no) => (/^[A-Z0-9]{8}$/i.test(no ?? "") ? `https://find-and-update.company-information.service.gov.uk/company/${no.toUpperCase()}` : "");
/** Only a link into Gmail. */
export const draftOf = (c) => (/^https:\/\/mail\.google\.com\/\S+$/.test(c.draft ?? "") ? c.draft : "");
/** Only pictures kept under files/ are fetched. */
export const pictureOf = (c) => (/^files\/[\w./ -]+\.(png|jpe?g|webp)$/i.test(c.picture ?? "") && !c.picture.includes("..") ? c.picture : "");
