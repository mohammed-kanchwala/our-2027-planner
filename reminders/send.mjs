// Runs in GitHub Actions, inside the private planner repository.
import { existsSync, readFileSync } from "node:fs";
import { sendNotification } from "web-push";
import { localDay, messages } from "./due.mjs";

const root = process.env.GITHUB_WORKSPACE ?? "../..";
const file = `${root}/reminders.json`;
let devices = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).devices ?? [] : [];
let list;
if (process.env.GITHUB_EVENT_NAME === "push") { // reminders.json changed: greet a device that was just added
  devices = devices.filter((d) => Date.now() - Date.parse(d.added) < 36e5);
  list = [{ title: "Reminders are on", body: "Each morning, you’ll see what’s due today and tomorrow.", tag: "welcome" }];
} else list = messages(readFileSync(`${root}/tasks.md`, "utf8"), localDay());

let failed = 0;
for (const d of devices) for (const m of list) {
  try {
    await sendNotification(d.sub, JSON.stringify(m), { TTL: 43200, urgency: "high", vapidDetails: { subject: "https://our-2027-planner.mk-planner.workers.dev", publicKey: d.pub, privateKey: d.key } });
  } catch (e) {
    const gone = e.statusCode === 404 || e.statusCode === 410;
    console.log(`${d.name}: ${gone ? "this device no longer accepts reminders" : `failed (${e.statusCode ?? e.message})`}`);
    if (!gone) failed++;
  }
}
console.log(`${list.length} message(s), ${devices.length} device(s), ${failed} failed`);
if (failed) process.exitCode = 1;
