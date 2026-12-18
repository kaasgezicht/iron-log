/* SPORTON service worker: offline support.
   Bump VERSION whenever you change any file so clients pick up the new cache. */
const VERSION = "sporton-v29";
const META = "ironlog-meta";   // reminder state written by the page (js/remind.js); kept across updates (internal name kept from the old "Iron Log" name)
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/badge-96.png",
  "./css/app.css",
  "./css/quicklog.css",
  "./js/pixel.js",
  "./js/juice.js",
  "./js/native.js",
  "./js/app.js",
  "./js/flows/common.js",
  "./js/session.js",
  "./js/streak.js",
  "./js/remind.js",
  "./js/coach.js",
  "./js/goals.js",
  "./js/motivation.js",
  "./js/flows/weighted.js",
  "./js/flows/bodyweight.js",
  "./js/flows/timed.js",
  "./js/chatter.js",
  "./js/weekgrid.js",
  "./js/quicklog.js",
  "./js/home.js",
  "./js/setlog.js",
  "./js/muscles.js",
  "./js/plan.js",
  "./js/pain.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== META).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // Network first (always fresh when online), cache as offline fallback.
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req.mode === "navigate" ? "./index.html" : req, copy)); }
        return res;
      })
      .catch(() => caches.match(req.mode === "navigate" ? "./index.html" : req, {ignoreSearch: true}))
  );
});

/* ---------- reminders (Periodic Background Sync, Chrome Android, installed app) ----------
   Weekly streak: a nudge when this week's goal needs every day that's left
   (the streak is at stake), or after 3+ days without training. Only between
   07:00 and 21:00, at most once every 2 days. */
const KEY = "./__reminder.json", SHOWN = "./__reminder-shown.json", TAG = "ironlog-reminder";
const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const days = (a, b) => Math.round((new Date(a+"T12:00:00") - new Date(b+"T12:00:00")) / 864e5);

async function remind(){
  const c = await caches.open(META);
  const r = await c.match(KEY); if (!r) return;
  const d = await r.json();
  if (!d.on) return;
  const now = new Date(), today = iso(now), h = now.getHours();
  if (h < (d.from ?? 7) || h >= (d.to ?? 21)) return;
  const ref = d.last || d.since; if (!ref) return;
  const since = days(today, ref);
  // weekly streak at stake? (d.weekMon: Monday of the week d.week was counted in)
  const mon = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay()+6)%7)));
  const week = d.weekMon === mon ? (d.week||0) : 0, goal = d.goal || 2;
  const left = 7 - days(today, mon), need = goal - week;
  const due = d.alive >= 1 && need > 0 && need === left && since >= 1;
  if (!due && since < 3) return;
  const shown = await c.match(SHOWN);
  if (shown) { const s = await shown.json(); if (s.day && days(today, s.day) < 2) return; }
  // don't nudge while the app is open on screen
  const wins = await self.clients.matchAll({type: "window", includeUncontrolled: true});
  if (wins.some(w => w.visibilityState === "visible")) return;
  let title, body;
  const who = d.coach || "Pip";
  if (due) { title = "Your " + d.alive + "-week streak needs you today 🔥"; body = "Just 5 reps keeps it going. " + who + " is ready when you are."; }
  else if (d.last) { title = who + " misses you 💪"; body = "It's been " + since + " days. 5 easy reps count as a training day. No pressure, just show up."; }
  else { title = "Time for a tiny workout? 💪"; body = "5 reps is all it takes to count a training day."; }
  await self.registration.showNotification(title, {body, icon: "icons/icon-192.png", badge: "icons/badge-96.png", tag: TAG, data: {url: "./"}});
  await c.put(SHOWN, new Response(JSON.stringify({day: today})));
}

self.addEventListener("periodicsync", e => {
  if (e.tag === TAG) e.waitUntil(remind().catch(() => {}));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    const w = wins.find(c => new URL(c.url).pathname.startsWith(new URL(self.registration.scope).pathname));
    if (w) return w.focus();
    return self.clients.openWindow(e.notification.data?.url || "./");
  })());
});
