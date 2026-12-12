"use strict";
/* =======================================================
   NATIVE (Android app)
   The same web app runs inside the SPORTON Android app
   (Capacitor, see app/). There, this module adds:
     · updates: new web versions download by themselves
       and are used the next time the app opens
     · reminders: real scheduled notifications (no
       browser background-sync guessing)
     · rest timer on the lock screen + an on-time alarm
     · a copy of your data outside the WebView, restored
       if the WebView storage is ever wiped
     · the home-screen widget picture
     · export straight to Documents/SPORTON + share sheet
   In a normal browser Native.on is false and every call
   is a no-op, so the rest of the app needs no checks.
   ======================================================= */
const Native = (() => {
  const C = window.Capacitor;
  const on = !!(C && typeof C.isNativePlatform === "function" && C.isNativePlatform());
  const noop = () => {};
  const off = {on:false, boot:noop, mirror:noop, widgetSoon:noop, saveFile:async()=>false,
    rest:{start:noop, stop:noop, onNext:null}, notify:{schedule:async()=>{}, cancel:async()=>{}, permission:async()=>"denied", request:async()=>"denied", test:async()=>false},
    status:async()=>null, openSettings:noop, checkUpdate:async()=>null, info:()=>null, prefs:noop};
  if(!on) return off;

  const reg = (window.capacitorExports && capacitorExports.registerPlugin) || C.registerPlugin;
  const P = name => reg(name);
  const Sporton = P("Sporton"), LN = P("LocalNotifications"), FS = P("Filesystem"), Share = P("Share"),
        App = P("App"), Upd = P("CapacitorUpdater");
  const Http = (window.capacitorExports && capacitorExports.CapacitorHttp) || P("CapacitorHttp");

  const REPO = "https://github.com/kaasgezicht/iron-log";
  const UPDATE_URL = REPO + "/releases/download/app-latest/update.json";
  const APK_URL = REPO + "/releases/download/app-latest/sporton.apk";
  const MIRROR = "sporton-state.json", MIRROR_PREV = "sporton-state-prev.json";
  const info = {web:0, native:0, version:"", update:null, apk:null, checked:0};
  // checked before app.js loads and saves a fresh, empty state over the wiped one
  const wiped = !localStorage.getItem("ironlog.v2") && !localStorage.getItem("ironlog.v1");
  let ready = false;     // no safe copy is written until we know there's nothing to restore

  /* ---------- data copy outside the WebView ---------- */
  let mirrorT = null;
  function mirror(){ clearTimeout(mirrorT); mirrorT = setTimeout(flushMirror, 1500); }
  async function flushMirror(){
    clearTimeout(mirrorT); mirrorT = null;
    if(!ready) return;
    const raw = localStorage.getItem(STORE); if(!raw) return;
    try{
      // once a day keep yesterday's copy too, in case something goes wrong today
      const day = todayISO();
      if(localStorage.getItem("sporton.mirrorDay") !== day){
        try{ await FS.copy({from:MIRROR, to:MIRROR_PREV, directory:"DATA", toDirectory:"DATA"}); }catch(e){}
        localStorage.setItem("sporton.mirrorDay", day);
      }
      await FS.writeFile({path:MIRROR, data:raw, directory:"DATA", encoding:"utf8"});
    }catch(e){ console.warn("mirror", e); }
  }
  /* WebView storage empty but the copy exists → put it back and restart */
  async function restoreIfWiped(){
    if(!wiped) return false;
    for(const path of [MIRROR, MIRROR_PREV]){
      try{
        const r = await FS.readFile({path, directory:"DATA", encoding:"utf8"});
        const d = JSON.parse(r.data);
        if(d && (Array.isArray(d.entries) && d.entries.length || Array.isArray(d.exercises) && d.exercises.length)){
          localStorage.setItem(STORE, r.data);
          sessionStorage.setItem("sporton.restored", "1");
          location.reload();
          return true;
        }
      }catch(e){}
    }
    return false;
  }

  /* ---------- rest timer on the lock screen ---------- */
  const rest = {
    onNext: null,
    start(endAt, o={}){
      Sporton.restStart({endAt:Math.round(endAt), title:o.title||"Rest", body:o.body||"", next:!!o.next}).catch(noop);
      rest.onNext = o.next || null;
    },
    stop(){ rest.onNext = null; Sporton.restStop().catch(noop); }
  };

  /* ---------- notifications (reminders) ---------- */
  const IDS = {from:100, to:139};
  const notify = {
    async permission(){ try{ return (await LN.checkPermissions()).display; }catch(e){ return "denied"; } },
    async request(){ try{ return (await LN.requestPermissions()).display; }catch(e){ return "denied"; } },
    async cancel(){
      try{
        const p = await LN.getPending();
        const mine = (p.notifications||[]).filter(n=>n.id>=IDS.from && n.id<=IDS.to).map(n=>({id:n.id}));
        if(mine.length) await LN.cancel({notifications:mine});
      }catch(e){}
    },
    /* list: [{at:Date, title, body}] — replaces whatever was planned before */
    async schedule(list){
      await notify.cancel();
      if(!list.length || await notify.permission() !== "granted") return;
      try{
        await LN.schedule({notifications: list.slice(0, IDS.to-IDS.from+1).map((n,i)=>({
          id:IDS.from+i, title:n.title, body:n.body, channelId:"reminders",
          schedule:{at:n.at, allowWhileIdle:true}, smallIcon:"ic_stat_sporton", iconColor:"#E8661A"}))});
      }catch(e){ console.warn("schedule", e); }
    },
    async test(m){
      if(await notify.permission() !== "granted") return false;
      await LN.schedule({notifications:[{id:IDS.to+1, title:m.title, body:m.body, channelId:"reminders",
        schedule:{at:new Date(Date.now()+1500), allowWhileIdle:true}, smallIcon:"ic_stat_sporton", iconColor:"#E8661A"}]});
      return true;
    }
  };

  /* ---------- export: Documents/SPORTON, then offer the share sheet ---------- */
  async function saveFile(text, name){
    let uri = null, where = "";
    try{
      const r = await FS.writeFile({path:"SPORTON/"+name, data:text, directory:"DOCUMENTS", encoding:"utf8", recursive:true});
      uri = r.uri; where = "Documents/SPORTON";
    }catch(e){
      // some phones refuse Documents: keep it in the app and go straight to sharing
      try{ uri = (await FS.writeFile({path:name, data:text, directory:"CACHE", encoding:"utf8"})).uri; }catch(e2){}
    }
    if(!uri){ toast("Could not save the file"); return false; }
    if(where) toast("Saved to "+where+"/"+name);
    setTimeout(async ()=>{
      if(!where || confirm("Saved to "+where+".\n\nAlso send it somewhere (Drive, e-mail, …)?")){
        try{ await Share.share({title:name, files:[uri]}); }catch(e){}
      }
    }, where ? 400 : 0);
    return true;
  }

  /* ---------- home-screen widget ---------- */
  let widgetT = null;
  function widgetSoon(){ clearTimeout(widgetT); widgetT = setTimeout(widget, 2500); }
  function widget(){
    clearTimeout(widgetT);
    try{
      const png = drawWidget().toDataURL("image/png");
      Sporton.widget({png}).catch(noop);
    }catch(e){ console.warn("widget", e); }
  }
  /* 4×2 widget: flame + streak, this week's seven days, next for balance */
  function drawWidget(){
    const W = 800, H = 360, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    const ink = "#F4E9D8", dim = "#9A93A8", line = "#2E2B38";
    const s = Streak.compute(), days = WeekGrid.trainedDays(), today = todayISO();
    const font = (px, w) => w+" "+px+"px 'Arial Narrow','Roboto Condensed',sans-serif-condensed,sans-serif";

    // flame (pixel art, scaled up crisp)
    const f = document.createElement("canvas"); Streak.flame(f, s.status==="broken" || s.status==="none" || s.status==="missed");
    g.drawImage(f, 28, 26, 8*7, 10*7);
    g.fillStyle = ink; g.font = font(54, "bold"); g.textBaseline = "alphabetic";
    g.fillText(s.current ? s.current+"-week streak" : "No streak yet", 104, 72);
    g.fillStyle = dim; g.font = font(30, "normal");
    const sub = s.status==="done" ? "This week's done!" :
      s.status==="due" ? "Train today to keep it" :
      s.status==="missed" ? "New streak starts Monday" :
      s.week+" of "+s.goal+" days this week";
    g.fillText(sub, 104, 108);

    // the week, Monday to Sunday
    const mon = new Date(today+"T12:00:00"); mon.setDate(mon.getDate() - ((mon.getDay()+6)%7));
    const L = ["M","T","W","T","F","S","S"], cell = 84, gap = 18, x0 = 28, y0 = 140;
    for(let i=0;i<7;i++){
      const d = new Date(mon); d.setDate(mon.getDate()+i);
      const iso = d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
      const x = x0 + i*(cell+gap);
      g.fillStyle = days[iso] || line;
      g.fillRect(x, y0, cell, cell);
      if(days[iso]){ g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(x, y0, cell, 8); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x, y0+cell-8, cell, 8); }
      if(iso === today){ g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(x+3, y0+3, cell-6, cell-6); }
      g.fillStyle = iso === today ? ink : dim; g.font = font(28, iso===today ? "bold" : "normal"); g.textAlign = "center";
      g.fillText(L[i], x + cell/2, y0 + cell + 34);
      g.textAlign = "left";
    }

    // next for balance
    let next = null; try{ next = Muscles.due(); }catch(e){}
    const ny = 330;
    g.font = font(30, "normal"); g.fillStyle = dim;
    if(next && next.ex){
      g.fillText("Next:", x0, ny);
      const w = g.measureText("Next: ").width;
      g.fillStyle = next.ex.color || ink; g.fillRect(x0 + w, ny - 22, 22, 22);
      g.fillStyle = ink; g.font = font(30, "bold");
      g.fillText(next.ex.name + (next.ago!=null ? " · "+next.ago+" days ago" : " · not done yet"), x0 + w + 32, ny);
    } else {
      g.fillText(s.last === today ? "Trained today. Nice!" : "Tap to log a set", x0, ny);
    }
    return cv;
  }

  /* ---------- updates ---------- */
  async function getJSON(url){
    const r = await Http.get({url, headers:{"Cache-Control":"no-cache"}, responseType:"json"});
    if(r.status !== 200) throw new Error("HTTP "+r.status);
    return typeof r.data === "string" ? JSON.parse(r.data) : r.data;
  }
  /* returns a short status text; manual = the user tapped "Check for updates" */
  async function checkUpdate(manual){
    info.checked = Date.now(); localStorage.setItem("sporton.updChecked", String(info.checked));
    let u;
    try{ u = await getJSON(UPDATE_URL + "?t=" + Date.now()); }
    catch(e){ return manual ? "Couldn't reach GitHub. Try again with internet." : null; }
    if(!u || !u.build) return manual ? "No update information found." : null;
    if(+u.native > info.native){
      info.apk = u.apk || APK_URL;
      return "A new version of the app itself is out. Download and install the new APK (your data stays).";
    }
    if(+u.build <= info.web) return manual ? "You're up to date (version "+info.web+")." : null;
    if(info.update === u.build) return "Version "+u.build+" is ready. Close and reopen SPORTON to use it.";
    try{
      const b = await Upd.download({url:u.url, version:String(u.build)});
      await Upd.next({id:b.id});
      info.update = u.build;
      if(!manual) toast("Update downloaded. It's used next time you open SPORTON.");
      return "Version "+u.build+" is ready. Close and reopen SPORTON to use it.";
    }catch(e){
      console.warn("update", e);
      return manual ? "Download failed. Try again later." : null;
    }
  }

  async function status(){
    try{ return await Sporton.status(); }catch(e){ return null; }
  }
  function openSettings(what){ Sporton.openSettings({what}).catch(noop); }

  /* ---------- settings sheet: app version, phone checks, updates ---------- */
  let prefsBound = false;
  async function prefs(){
    const $ = id => document.getElementById(id);
    $("p-native").hidden = false;
    $("p-remind-at-row").hidden = false;
    $("p-remind-at").value = Reminders.AT();
    $("p-app-ver").textContent = "App "+(info.version||"?")+" · web version "+(info.web||"built-in");
    if(!prefsBound){
      prefsBound = true;
      $("p-remind-at").onchange = e => { if(/^\d\d:\d\d$/.test(e.target.value)){ state.settings.remindAt = e.target.value; save(true); Reminders.sync(); prefs(); } };
      $("p-app-update").onclick = async () => {
        const b = $("p-app-update"), out = $("p-app-upd");
        b.disabled = true; out.textContent = "Checking…";
        out.textContent = await checkUpdate(true) || "";
        b.disabled = false; prefs();
      };
    }
    if(info.apk){
      $("p-app-upd").innerHTML = 'New app version: <a href="'+info.apk+'" target="_blank" rel="noopener">download the APK</a>, open it and tap Update. Your data stays.';
    }
    // what the phone allows: each line explains itself, with a button to fix it
    const st = await status(), box = $("p-app-checks");
    if(!st){ box.innerHTML = ""; return; }
    const notif = await notify.permission();
    const rows = [
      [notif==="granted", "Notifications", notif==="granted" ? "Allowed" : "Off: no rest alarm or reminders", "notifications"],
      [st.exact, "Alarms on the second", st.exact ? "Allowed" : "Off: the rest alarm may come late", "exact"],
      [st.battery, "Background", st.battery ? "Unrestricted" : "Battery saver may delay reminders"+(/samsung|xiaomi|huawei|oneplus|oppo|vivo|realme|honor/i.test(st.maker||"") ? " (common on "+st.maker.charAt(0).toUpperCase()+st.maker.slice(1)+")" : ""), "battery"],
    ];
    box.innerHTML = rows.map(([ok, t, d, what]) =>
      '<div class="prefrow na-row"><span class="t">'+(ok ? "✓ " : "! ")+t+'<em'+(ok ? "" : ' class="warn"')+'>'+d+'</em></span>'+
      (ok ? "" : '<button class="ghost" data-fix="'+what+'">Fix</button>')+'</div>').join("");
    box.querySelectorAll("[data-fix]").forEach(b => b.onclick = async () => {
      if(b.dataset.fix==="notifications" && notif==="prompt"){ await notify.request(); prefs(); return; }
      openSettings(b.dataset.fix);
    });
  }

  /* ---------- start ---------- */
  async function boot(){
    // a downloaded update that starts fine is kept; one that crashes is rolled back next start
    Upd.notifyAppReady().catch(noop);
    if(await restoreIfWiped()) return;
    ready = true;
    if(sessionStorage.getItem("sporton.restored")){ sessionStorage.removeItem("sporton.restored"); setTimeout(()=>toast("Your data was restored from the app's safe copy"), 600); }

    try{ info.web = +(await (await fetch("build.json", {cache:"no-store"})).json()).build || 0; }catch(e){}
    try{ const a = await App.getInfo(); info.native = +a.build || 0; info.version = a.version; }catch(e){}

    try{ await LN.createChannel({id:"reminders", name:"Training reminders", description:"A nudge when your streak needs you", importance:4, visibility:1, vibration:true}); }catch(e){}
    // ask once, the first time the app opens: rest timer and reminders need it
    if(!localStorage.getItem("sporton.askedNotif")){
      localStorage.setItem("sporton.askedNotif", "1");
      setTimeout(()=>notify.request().then(()=>Reminders.refresh()), 1500);
    }

    Sporton.addListener("restAction", d => {
      if(d && d.action === "next" && typeof rest.onNext === "function"){ const f = rest.onNext; rest.onNext = null; f(); }
    });
    App.addListener("pause", () => { flushMirror(); widget(); });
    App.addListener("resume", () => {
      if(document.getElementById("prefs").classList.contains("open")) prefs();   // back from a phone settings screen
      Reminders.refresh();   // the plan depends on today's date
      widgetSoon();
      if(Date.now() - (+localStorage.getItem("sporton.updChecked") || 0) > 6*3600e3) checkUpdate(false);
    });

    flushMirror();
    widgetSoon();
    setTimeout(()=>checkUpdate(false), 4000);
  }

  return {on:true, prefs, boot, mirror, widgetSoon, widget, drawWidget, saveFile, rest, notify, status, openSettings, checkUpdate, info:()=>info};
})();
