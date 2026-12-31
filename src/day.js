import { json, tasks } from "./store.js";
import { isTask } from "./lib/markdown.mjs";
import { asked } from "./lib/habits.mjs";
/** What today asks for and how much of it is done. The scenes in each style are drawn from this. */
export function daySoFar(day) {
  const h = json("habits");
  const all = tasks().filter(isTask);
  const items = [
    ...h.habits.filter((x) => !x.archived && asked(x, h.log, day)).map((x) => ({ id: x.id, kind: "habit", name: x.name, mark: x.mark, area: x.area, done: !!h.log[day]?.[x.id] })),
    ...all.filter((t) => t.due === day || (t.done && t.on === day)).map((t) => ({ id: t.id, kind: "task", name: t.title, area: t.area, mark: "star", done: t.done })),
  ];
  const done = items.filter((i) => i.done).length;
  const ever = Object.values(h.log).reduce((n, d) => n + Object.keys(d).length, 0) + all.filter((t) => t.done).length;
  return { items, done, total: items.length, full: items.length > 0 && done === items.length, ever };
}
