// Network first, so a new version shows up straight away; the saved copy is for offline use.
// GitHub requests are never cached: they carry your data and your token.
const CACHE = "planner-dev";
const FILES = [/* files */];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("planner-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const saved = async () => (await caches.match(e.request, { ignoreVary: true })) ?? (e.request.mode === "navigate" ? caches.match("./") : undefined);
  // Built files have their contents in their name, so a saved one is always right.
  if (url.pathname.includes("/assets/")) { e.respondWith(saved().then((r) => r ?? fetch(e.request))); return; }
  e.respondWith(
    fetch(e.request).then(async (r) => {
      if (!r.ok) return (await saved()) ?? r; // the site is down or paused: open the saved copy
      if (e.request.mode !== "navigate") { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
      return r;
    }).catch(async () => (await saved()) ?? Response.error()),
  );
});
// Reminders arrive from the workflow in the private planner repository, encrypted for this device.
self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* show the plain message */ }
  e.waitUntil(self.registration.showNotification(m.title ?? "Something is due", { body: m.body ?? "Open your planner to see what.", tag: m.tag, icon: "./icon-192.png" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow("./"))));
});
