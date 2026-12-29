import { buildTasks } from "./lib/markdown.mjs";
import { buildJson } from "./lib/merge.mjs";
import { addDays, isoDay } from "./lib/dates.mjs";
const step = (id, q, text) => ({ id, q, text, done: null });
export const goals = (money = []) => ({ life: [
  { id: "l-lang", eg: 1, title: "Speak a second language with ease", by: "By 2032", done: null },
  { id: "l-work", eg: 1, title: "Do work I chose, on my own terms", by: "Before I’m 45", done: null }], goals: [
  { id: "g-role", eg: 1, area: "career", title: "Move into a role I’m proud of", why: "Better work, and room to grow.", steps: [
    step("s1", 1, "Rewrite CV around three results"), step("s2", 1, "Shortlist ten roles"), step("s3", 2, "Do five practice interviews"), step("s4", 3, "Have an offer to weigh up"), step("s5", 4, "Write up the first 90 days")] },
  { id: "g-learn", eg: 1, life: "l-work", area: "career", title: "Learn one thing deeply", why: "One finished project beats ten open tabs.", steps: [
    step("s1", 1, "Pick the topic and one book or course"), step("s2", 2, "Finish it"), step("s3", 3, "Build something with it"), step("s4", 4, "Publish what I learned")] },
  { id: "g-fit", eg: 1, area: "health", title: "Run 10k without stopping", why: "Energy for everything else.", steps: [
    step("s1", 1, "Run 3k, three weeks in a row"), step("s2", 2, "Run 5k"), step("s3", 3, "Run 8k"), step("s4", 4, "Enter a 10k")] },
  { id: "g-trip", eg: 1, area: "money", title: "Take one big trip, paid for in advance", why: "Nothing left on a card when we land.", steps: [
    step("s1", 1, "Choose where and roughly when"), step("s2", 2, "Price it and set a monthly amount"), step("s3", 3, "Book flights from the travel pot"), step("s4", 4, "Go")] },
  ...money] });
export const habits = (from) => ({ log: {}, habits: [
  { id: "h-move", eg: 1, area: "health", name: "Move for 30 minutes", mark: "run", days: [1, 3, 5, 6], from },
  { id: "h-sleep", eg: 1, area: "health", name: "Lights out by 11", mark: "moon", days: [], from },
  { id: "h-read", eg: 1, area: "career", name: "Read 10 pages", mark: "book", days: [], from },
  { id: "h-learn", eg: 1, area: "career", name: "Learn for 25 minutes", mark: "pen", days: [1, 2, 3, 4, 5], from },
  { id: "h-spend", eg: 1, area: "money", name: "No unplanned spending", mark: "pound", days: [], from }] });
export const tasks = (today) => [
  { id: "head", line: "# Tasks" },
  { id: "t-cv", eg: "1", title: "Write down three results for my CV", done: false, due: addDays(today, 2), area: "career", goal: "g-role", step: "s1" },
  { id: "t-shoes", eg: "1", title: "Choose three run days for January", done: false, due: today, area: "health", goal: "g-fit" },
  { id: "t-trip", eg: "1", title: "List five places we’d love to go", done: false, area: "money", goal: "g-trip", step: "s1" }];
export function exampleFiles() {
  const t = isoDay();
  return { "goals.json": buildJson(goals()), "habits.json": buildJson(habits(t)), "tasks.md": buildTasks(tasks(t)) };
}
