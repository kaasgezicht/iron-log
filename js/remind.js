"use strict";
/* =======================================================
   REMINDERS
   GitHub Pages has no server, so reminders use Chrome's
   Periodic Background Sync: about twice a day (the browser
   decides exactly when) the service worker wakes up, reads
   a small state file this page keeps in Cache Storage, and
   shows a notification if:
     · it's between 07:00 and 21:00,
     · your last training day was 2+ days ago,
     · no reminder was shown in the last 2 days.
   Needs the installed app in Chrome (Android). The service
   worker side lives in sw.js.
   ======================================================= */
const Reminders = (() => {
  const META = "ironlog-meta", KEY = "./__reminder.json", TAG = "ironlog-reminder";
  const S = () => state.settings;
  const supported = () => Native.on || ("Notification" in window && "serviceWorker" in navigator);
  const AT = () => S().remindAt || "18:00";     // Android app: when the day's nudge comes

  async function reg(){ return navigator.serviceWorker.ready; }

  /* what the service worker needs to decide, written on every change */
  async function sync(){
    if(Native.on){ await Native.notify.schedule(S().remind ? plan() : []); return; }
    if(!("caches" in window)) return;
    try{
      const s = Streak.compute();
      const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay()+6)%7));
      const weekMon = mon.getFullYear()+"-"+String(mon.getMonth()+1).padStart(2,"0")+"-"+String(mon.getDate()).padStart(2,"0");
      // alive: weeks in a row before this one (this week only adds once its goal is met)
      const data = {on: !!S().remind, last: s.last, streak: s.current, alive: s.current - (s.status==="done" ? 1 : 0), week: s.week, goal: s.goal, weekMon, best: s.best, since: S().remindSince || null, from: 7, to: 21, coach: Coach.name()};
      const c = await caches.open(META);
      await c.put(KEY, new Response(JSON.stringify(data), {headers:{"Content-Type":"application/json"}}));
    }catch(e){}
  }

  async function canPeriodic(){
    try{
      const r = await reg();
      if(!("periodicSync" in r)) return "no";
      const st = await navigator.permissions.query({name:"periodic-background-sync"});
      return st.state==="granted" ? "yes" : "denied";
    }catch(e){ return "no"; }
  }

  /* Android app: the coming week's nudges, worked out now, assuming no more
     training (every logged set re-plans). Same rules as the service worker:
     the weekly streak is at stake (this week's goal needs every day left),
     or 3+ days without training; at most one nudge every 2 days. */
  function plan(now){
    now = now || new Date();
    const s = Streak.compute(), out = [];
    const ref = s.last || S().remindSince; if(!ref) return out;
    const [hh, mm] = AT().split(":").map(Number);
    const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    const days = (a, b) => Math.round((new Date(a+"T12:00:00") - new Date(b+"T12:00:00"))/864e5);
    const monOf = d => iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay()+6)%7)));
    const thisMon = monOf(now), goal = s.goal || 2;
    let lastShown = null;
    for(let i=0;i<8;i++){
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate()+i, hh, mm||0, 0);
      if(at <= now) continue;
      const day = iso(at), since = days(day, ref), mon = monOf(at), same = mon === thisMon;
      // streak alive going into that day: this week → weeks before it; next week → only if this one is done
      const alive = same ? s.current - (s.status==="done" ? 1 : 0) : (s.status==="done" ? s.current : 0);
      const need = goal - (same ? s.week : 0), left = 7 - days(day, mon);
      const due = alive >= 1 && need > 0 && need === left && since >= 1;
      if(!due && since < 3) continue;
      // a streak at stake always gets its nudge; the gentle "misses you" waits 2 days between
      if(!due && lastShown && days(day, lastShown) < 2) continue;
      const m = message({last:s.last, streak:alive, status:due ? "due" : "", coach:Coach.name(), since});
      out.push({at, title:m.title, body:m.body});
      lastShown = day;
    }
    return out;
  }

  /* returns a status line for the settings sheet */
  async function status(){
    if(Native.on){
      const at = AT();
      if(!S().remind) return {ok:false, text:"Off. When on: a nudge at "+at+" when your streak needs you, or after 3 days without training."};
      if(await Native.notify.permission() !== "granted") return {ok:false, text:"Notifications are off for SPORTON. Tap the switch again to allow them."};
      const n = plan().length;
      return {ok:true, text:"On. At "+at+" when your streak needs you, or after 3 days without training."+(n ? "" : " Nothing due this week.")};
    }
    if(!supported()) return {ok:false, text:"This browser can't show notifications."};
    if(!S().remind) return {ok:false, text:"Off. When on: a nudge after 2 days without training, 07:00 to 21:00 only."};
    if(Notification.permission==="denied") return {ok:false, text:"Notifications are blocked for this site. Allow them in your browser settings."};
    if(Notification.permission!=="granted") return {ok:false, text:"Tap the switch again to allow notifications."};
    const p = await canPeriodic();
    if(p==="yes") return {ok:true, text:"On. After 2 days without training you'll get a nudge (07:00 to 21:00)."};
    if(p==="denied") return {ok:false, text:"Install SPORTON (Chrome menu → Install app) and open it from your home screen so it can remind you in the background."};
    return {ok:false, text:"Background reminders need Chrome on Android with the app installed."};
  }

  async function enable(){
    if(Native.on){
      let p = await Native.notify.permission();
      if(p !== "granted") p = await Native.notify.request();
      if(p !== "granted") return false;
      S().remind = true; if(!S().remindSince) S().remindSince = todayISO(); save(true);
      await sync(); return true;
    }
    if(!supported()) return false;
    let perm = Notification.permission;
    if(perm==="default") perm = await Notification.requestPermission();
    if(perm!=="granted") return false;
    S().remind = true; if(!S().remindSince) S().remindSince = todayISO(); save(true);
    try{
      const r = await reg();
      if("periodicSync" in r && await canPeriodic()==="yes")
        await r.periodicSync.register(TAG, {minInterval: 12*3600e3});
    }catch(e){ console.warn("periodic sync", e); }
    await sync();
    return true;
  }
  async function disable(){
    S().remind = false; save(true);
    if(Native.on){ await sync(); return; }
    try{ const r = await reg(); if("periodicSync" in r) await r.periodicSync.unregister(TAG); }catch(e){}
    await sync();
  }

  /* re-register on every start: Chrome may drop it after updates or an uninstall/reinstall */
  async function refresh(){
    await sync();
    if(Native.on) return;
    if(!S().remind || !supported() || Notification.permission!=="granted") return;
    try{ const r = await reg(); if("periodicSync" in r && await canPeriodic()==="yes"){
      const tags = await r.periodicSync.getTags(); if(!tags.includes(TAG)) await r.periodicSync.register(TAG, {minInterval: 12*3600e3}); } }catch(e){}
  }

  /* the same wording the service worker uses, so the test looks like the real thing */
  function message(d){
    const since = d.since != null ? d.since : d.last ? Math.round((new Date(todayISO()+"T12:00:00") - new Date(d.last+"T12:00:00"))/864e5) : null;
    const who = d.coach || "Pip";
    if(d.status==="due") return {title:"Your "+d.streak+"-week streak needs you today 🔥", body:"Just 5 reps keeps it going. "+who+" is ready when you are."};
    if(d.last) return {title:who+" misses you 💪", body:"It's been "+since+" days. 5 easy reps count as a training day. No pressure, just show up."};
    return {title:"Time for a tiny workout? 💪", body:"5 reps is all it takes to count a training day."};
  }
  async function test(){
    const s = Streak.compute(), m = message({last:s.last, streak:s.current, status:s.status, coach:Coach.name()});
    if(Native.on) return Native.notify.test(m);
    if(Notification.permission!=="granted") return false;
    const r = await reg();
    await r.showNotification(m.title, {body:m.body, icon:"icons/icon-192.png", badge:"icons/badge-96.png", tag:TAG, data:{url:"./"}});
    return true;
  }

  return {sync, status, enable, disable, refresh, test, message, supported, plan, AT};
})();
