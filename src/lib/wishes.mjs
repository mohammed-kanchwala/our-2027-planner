/* The wish list: { id, title, added, need?, price?, type?, note?, offers?: [{ id, shop, price, link?, on }], got?: { on, price } } */
export const NEEDS = [["need", "I need it"], ["want", "I’d like it"]];
export const OURS = [["need", "We need it"], ["want", "We’d like it"]];
export const GROUPS = [["need", "Need"], ["want", "Would like"], ["", "Still deciding"]];

/** Your own list and the shared one, as one. An item in both counts once, as shared. */
export const together = (own, ours = []) => { const ids = new Set(ours.map((w) => w.id)); return [...ours.map((w) => ({ ...w, shared: true })), ...own.filter((w) => !ids.has(w.id))]; };

/** The cheapest price found, or null. The earlier find wins a tie. */
export const best = (w) => (w.offers ?? []).filter((o) => o.price > 0).reduce((a, o) => (!a || o.price < a.price ? o : a), null);
/** What it would cost today: the best price found, or your own guess until there is one. */
export const cost = (w) => best(w)?.price ?? w.price ?? null;
export const waiting = (items, need) => items.filter((w) => !w.got && (w.need ?? "") === need).sort((a, b) => (a.added ?? "").localeCompare(b.added ?? ""));
export const bought = (items) => items.filter((w) => w.got).sort((a, b) => b.got.on.localeCompare(a.got.on));
/** Only web links open from the list. Anything else could run code. */
export function webLink(s) {
  const t = (s ?? "").trim();
  if (!t) return "";
  try { const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : `https://${t}`); return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href : ""; } catch { return ""; }
}
/** The shop's name from its address, for when only a link was pasted. */
export const shopOf = (link) => { try { return new URL(link).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** How many months of a type's whole limit a price takes, when it is more than one. */
export const monthsOf = (price, limit) => (limit > 0 && price > limit ? Math.ceil(price / limit) : 0);
