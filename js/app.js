"use strict";

/* =======================================================
   DEFAULT EXERCISES
   ======================================================= */
function defaultExercises(){
  return [
    {id:"kb",   name:"Kettlebell swings", type:"reps", weight:true,  uni:false, dist:false, bw:false, color:"#1F4FD8", img:null, setSec:40, restSec:60},
    {id:"push", name:"Push ups",          type:"reps", weight:true,  uni:false, dist:false, bw:true,  color:"#0E8F6E", img:null, setSec:45, restSec:90},
    {id:"pull", name:"Pull ups",          type:"reps", weight:true,  uni:false, dist:false, bw:true,  color:"#C2185B", img:null, setSec:45, restSec:120},
    {id:"walk", name:"Farmer walks",      type:"weight_time", weight:true, uni:true,  dist:true, bw:false, color:"#C77A00", img:null, setSec:60, restSec:120},
    {id:"ab",   name:"Ab wheel",          type:"reps", weight:true,  uni:false, dist:false, bw:true,  color:"#6B3FD4", img:null, setSec:40, restSec:90},
    GOBLET()
  ].map(e=>Object.assign(e, {kind: e.kind || KIND_BY_ID[e.id]}));
}
/* built-in exercises carry a "kind": the app knows their muscles from research (js/muscles.js) */
const KIND_BY_ID = {kb:"kb_swing", push:"pushup", pull:"pullup", walk:"farmer_uni", ab:"abwheel", squat:"goblet_squat"};
const GOBLET = () => ({id:"squat", name:"Goblet squats", type:"reps", weight:true, uni:false, dist:false, bw:false, color:"#E8661A", img:null, setSec:40, restSec:90, kind:"goblet_squat"});
/* older saves: give the built-ins their kind, and add goblet squats once (if you delete them, they stay gone) */
function migrateKinds(done){
  state.exercises.forEach(e=>{
    if(e.kind) return;
    if(KIND_BY_ID[e.id] && e.id!=="squat") e.kind = KIND_BY_ID[e.id];
    else if(/^goblet squats?$/i.test(e.name.trim())) e.kind = "goblet_squat";
  });
  if(!done){
    if(!state.exercises.some(e=>e.kind==="goblet_squat")){
      const g = GOBLET(); if(byId(g.id)) g.id = uid();
      state.exercises.push(normalizeEx(g));
    }
    state.settings.gobletAdded = true;
  }
}
const STORE = "ironlog.v2", OLD_STORE = "ironlog.v1"; // storage keys keep the old "Iron Log" name so saved data stays
let state = {exercises:defaultExercises(), entries:[], sessions:[], injuries:[], advice:[], settings:{bw:75, usebw:false, theme:null, sound:true, chain:false, gobletAdded:true}};
let selected = "kb", editing = null, musclePick = null, editImg = null, storageOK = true;

const byId = id => state.exercises.find(x=>x.id===id);
const cur = () => byId(selected) || state.exercises[0];
const isTimed = ex => ex.type==="time" || ex.type==="weight_time";
const usesWeight = ex => ex.weight || ex.type==="weight_time";

/* =======================================================
   STORAGE
   ======================================================= */
function save(quiet){
  try{
    localStorage.setItem(STORE, JSON.stringify(state));
    storageOK = true; setStatus();
    Native.mirror(); Native.widgetSoon();     // Android app: safe copy + widget (no-op in the browser)
    if(!quiet) toast("Saved to this browser");
  }catch(e){
    storageOK = false; setStatus();
    toast(/quota|exceeded/i.test(e.message||"")
      ? "Browser storage is full — remove a picture or export a backup"
      : "Could not save. Export a backup instead.");
  }
}
function load(){
  try{
    let raw = localStorage.getItem(STORE);
    if(raw){ apply(JSON.parse(raw)); return; }
    raw = localStorage.getItem(OLD_STORE);
    if(raw){
      const d = JSON.parse(raw);
      if(Array.isArray(d.entries)) state.entries = d.entries.map(normalizeEntry);
      if(d.settings) Object.assign(state.settings, d.settings);
      save(true); toast("Brought your existing sets across");
    }
  }catch(e){ storageOK = false; }
}
function apply(d){
  if(Array.isArray(d.exercises) && d.exercises.length) state.exercises = d.exercises.map(normalizeEx);
  if(Array.isArray(d.entries)) state.entries = d.entries.map(normalizeEntry);
  if(Array.isArray(d.sessions)) state.sessions = d.sessions.map(normalizeSession);
  if(Array.isArray(d.injuries)) state.injuries = d.injuries.filter(i=>i && i.ex).map(i=>({id:i.id||uid(), date:i.date||todayISO(), t:+i.t||0, ex:String(i.ex),
    where:String(i.where||""), how:["twinge","pain","sharp"].includes(i.how) ? i.how : "twinge", note:String(i.note||""), session:i.session||null, ok:!!i.ok}));
  if(Array.isArray(d.advice)) state.advice = d.advice.filter(a=>a && a.date).map(a=>({date:String(a.date), t:+a.t||0,
    pick:Array.isArray(a.pick) ? a.pick.map(String) : [], avoid:Array.isArray(a.avoid) ? a.avoid.filter(x=>x && x.ex).map(x=>({ex:String(x.ex), why:String(x.why||"")})) : []}));
  if(d.settings) Object.assign(state.settings, d.settings);
  migrateKinds(!!(d.settings && d.settings.gobletAdded));
}
/* A session = one workout: mood before/after (1-10, or null when skipped). */
function normalizeSession(x){
  return {id:x.id||uid(), date:x.date||todayISO(), start:+x.start||Date.now(), end:x.end?+x.end:null,
    before:x.before!=null?+x.before:null, after:x.after!=null?+x.after:null};
}
function normalizeEx(e){
  const x = {id:e.id||uid(), name:e.name||"Exercise", type:e.type||"reps",
    weight:!!e.weight, uni:!!e.uni, dist:!!e.dist, bw:!!e.bw,
    color:e.color||"#1F4FD8", img:e.img||null,
    setSec:+e.setSec||45, restSec:+e.restSec||90};
  // optional: weight step, upgrade goal + history (only set when present, so editing keeps them)
  if(+e.kgStep > 0) x.kgStep = +e.kgStep;
  if(e.goal && e.goal.type){
    const g = e.goal;
    x.goal = {type:g.type, target:+g.target||1, sets:+g.sets||3, kg:+g.kg||0, next:+g.next||0,
      nextText:String(g.nextText||""), confirm:+g.confirm===1 ? 1 : 2, hits:Array.isArray(g.hits) ? g.hits.map(String) : []};
  }
  if(Array.isArray(e.upgrades)) x.upgrades = e.upgrades.map(u=>({date:u.date, from:+u.from||0, to:+u.to||0, text:String(u.text||"")}));
  if(e.startKg!=null && isFinite(+e.startKg)) x.startKg = +e.startKg;
  if(e.tryNext && (+e.tryNext.reps || +e.tryNext.sec)) x.tryNext = +e.tryNext.reps ? {reps:+e.tryNext.reps} : {sec:+e.tryNext.sec};
  if(e.tryNo) x.tryNo = String(e.tryNo);
  // muscles: a built-in "kind" (researched), or your own pick {muscleId: 2 main | 1 helps} + movement pattern
  if(e.kind) x.kind = String(e.kind);
  if(e.muscles && typeof e.muscles==="object"){
    const m = {}; Object.keys(e.muscles).forEach(k=>{ const v = +e.muscles[k]; if(v===1 || v===2) m[k] = v; });
    if(Object.keys(m).length) x.muscles = m;
  }
  if(e.pattern) x.pattern = String(e.pattern);
  return x;
}
function normalizeEntry(e){
  return {id:e.id||uid(), date:e.date, ex:e.ex, note:e.note||"",
    reps:+e.reps||0, repsL:+e.repsL||0, repsR:+e.repsR||0,
    weight:+e.weight||0, sec:+e.sec||0, secL:+e.secL||0, secR:+e.secR||0, dist:+e.dist||0,
    feel:+e.feel||0, tags:Array.isArray(e.tags)?e.tags.slice(0,8):[], session:e.session||null, t:+e.t||0};
}
function setStatus(){
  document.getElementById("status").textContent =
    state.entries.length + " sets · " + state.exercises.length + " exercises · " +
    (storageOK ? "saved in this browser" : "NOT saved — export a backup");
}
let toastT;
function toast(msg){
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(()=>el.classList.remove("show"), 2400);
}

/* =======================================================
   HELPERS
   ======================================================= */
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num = v => { const n = parseFloat(String(v).replace(",",".")); return isFinite(n)?n:0; };
const $ = id => document.getElementById(id);
const val = id => $(id).value;
function parseTime(v){
  if(!v) return 0;
  const s = String(v).trim();
  if(s.includes(":")){ const p = s.split(":").map(num); return p.length===3 ? p[0]*3600+p[1]*60+p[2] : p[0]*60+p[1]; }
  return num(s);
}
function fmtTime(sec){ sec = Math.round(sec); const m = Math.floor(sec/60); return m+":"+String(sec%60).padStart(2,"0"); }
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,10); };
function niceDate(iso){ return new Date(iso+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"}); }
function escapeHTML(s){ return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
function loadOf(e){
  const ex = byId(e.ex); if(!ex) return 0;
  return (ex.bw && state.settings.usebw ? num(state.settings.bw) : 0) + num(e.weight);
}
const totalReps = e => e.reps + e.repsL + e.repsR;
const totalSec  = e => e.sec + e.secL + e.secR;

/* =======================================================
   THEME
   ======================================================= */
function applyTheme(){
  const pref = state.settings.theme ||
    (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = pref;
  $("theme").textContent = pref==="dark" ? "Light" : "Dark";
}
function toggleTheme(){
  state.settings.theme = document.documentElement.dataset.theme==="dark" ? "light" : "dark";
  applyTheme(); save(true); renderChart();
}

/* =======================================================
   LOG FORM
   ======================================================= */
function renderChips(){
  const box = $("chips"); box.innerHTML = "";
  state.exercises.forEach(ex=>{
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button";
    b.style.setProperty("--c", ex.color);
    b.setAttribute("aria-pressed", ex.id===selected);
    b.innerHTML = (ex.img ? '<img src="'+ex.img+'" alt="">' : '<span class="ph"></span>') + escapeHTML(ex.name);
    b.onclick = ()=>{ selected = ex.id; renderForm(); };
    box.appendChild(b);
  });
}
function renderForm(){
  const ex = cur(); if(!ex) return;
  selected = ex.id;
  renderChips();
  $("exkind").textContent = [
    {reps:"sets & reps", time:"time", weight_time:"weight + time"}[ex.type],
    ex.uni ? "per side" : null
  ].filter(Boolean).join(" · ");
  $("timerfor").textContent = ex.name;

  const hero = $("hero");
  hero.innerHTML = ex.img ? '<img src="'+ex.img+'" alt="'+escapeHTML(ex.name)+' reference" id="heroimg">' : "";
  if(ex.img) $("heroimg").onclick = ()=>lightbox(ex.img);

  const f = $("fields"); f.innerHTML = "";
  const add = (id,label,ph) => {
    const d = document.createElement("div");
    d.innerHTML = '<span class="label">'+label+'</span><input id="'+id+'" inputmode="decimal" placeholder="'+ph+'">';
    f.appendChild(d);
  };
  if(usesWeight(ex)) add("f-weight", ex.bw ? "Added kg" : "Load kg", ex.bw ? "0" : "24");
  if(ex.type==="reps"){
    if(ex.uni){ add("f-repsL","Reps left","10"); add("f-repsR","Reps right","10"); }
    else add("f-reps","Reps","12");
  }else{
    if(ex.uni){ add("f-secL","Left (s or m:ss)","0:40"); add("f-secR","Right (s or m:ss)","0:40"); }
    else add("f-sec","Time (s or m:ss)","1:30");
  }
  if(ex.dist) add("f-dist","Distance m","optional");

  $("hint").textContent = ex.bw && state.settings.usebw
    ? "Load counts bodyweight ("+state.settings.bw+" kg) plus anything added."
    : (isTimed(ex) ? "The stopwatch can fill this in for you." : "");

  $("cd-set").value = ex.setSec; $("cd-rest").value = ex.restSec;
  $("sides").style.display = ex.uni && isTimed(ex) ? "flex" : "none";
  $("sw-side").style.display = ex.uni && isTimed(ex) ? "" : "none";
  const extra = $("sw-extra"); extra.innerHTML = "";
  if(usesWeight(ex)) extra.innerHTML += '<div><span class="label">Load kg</span><input id="sw-weight" inputmode="decimal"></div>';
  if(ex.dist)       extra.innerHTML += '<div><span class="label">Distance m</span><input id="sw-dist" inputmode="decimal"></div>';
  swReset(); renderTicks(); renderSides();
}
function addSet(){
  const ex = cur();
  const g = id => { const el = $(id); return el ? el.value : ""; };
  const e = normalizeEntry({date:val("f-date")||todayISO(), ex:ex.id, note:g("f-note").trim(),
    weight:num(g("f-weight")), reps:num(g("f-reps")), repsL:num(g("f-repsL")), repsR:num(g("f-repsR")),
    sec:parseTime(g("f-sec")), secL:parseTime(g("f-secL")), secR:parseTime(g("f-secR")), dist:num(g("f-dist"))});
  if(ex.type==="reps" && totalReps(e)<=0) return toast("Add a rep count first");
  if(isTimed(ex) && totalSec(e)<=0 && !(ex.dist && e.dist>0)) return toast("Add a time first");
  commit(e);
  ["f-reps","f-repsL","f-repsR","f-sec","f-secL","f-secR","f-note"].forEach(id=>{ const el=$(id); if(el) el.value=""; });
}
function commit(e, quiet){
  if(!e.t) e.t = Date.now();
  state.entries.push(e); save(true); renderAll();
  if(!quiet) toast((byId(e.ex)||{name:"Set"}).name + " logged");
}

/* =======================================================
   SOUND
   ======================================================= */
let actx = null;
function beep(times, freq){
  if(!state.settings.sound) return;
  try{
    actx = actx || new (window.AudioContext||window.webkitAudioContext)();
    if(actx.state==="suspended") actx.resume();
    for(let i=0;i<times;i++){
      const t = actx.currentTime + i*0.28;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001,t);
      g.gain.exponentialRampToValueAtTime(0.28, t+0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t+0.22);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t+0.24);
    }
  }catch(err){}
  if(typeof Juice!=="undefined") Juice.haptic("alarm");
}

/* =======================================================
   STOPWATCH
   ======================================================= */
let swStart=0, swElapsed=0, swRunning=false, swTimer=null, swSide="L", swL=0, swR=0;
function swNow(){ return swElapsed + (swRunning ? Date.now()-swStart : 0); }
function swRender(){
  const ms = swNow();
  $("clock").innerHTML = fmtTime(Math.floor(ms/1000)) + "<small>." + String(Math.floor((ms%1000)/10)).padStart(2,"0") + "</small>";
  const ex = cur();
  const done = ex.uni && isTimed(ex) ? (swL>0 && swR>0) : ms>0;
  $("sw-log").disabled = !(done && !swRunning);
  renderSides();
}
function renderSides(){
  const ex = cur(); if(!(ex.uni && isTimed(ex))) return;
  const live = swNow()/1000;
  $("sides").innerHTML =
    '<span class="'+(swSide==="L"&&swRunning?"on":"")+'">LEFT <b>'+fmtTime(swSide==="L"? live : swL)+'</b></span>'+
    '<span class="'+(swSide==="R"&&swRunning?"on":"")+'">RIGHT <b>'+fmtTime(swSide==="R"? live : swR)+'</b></span>';
}
function swToggle(){
  if(swRunning){
    swElapsed += Date.now()-swStart; swRunning = false; clearInterval(swTimer);
    $("timercard").classList.remove("running"); $("sw-toggle").textContent = "Resume";
    const ex = cur();
    if(ex.uni && isTimed(ex)){ if(swSide==="L") swL = swElapsed/1000; else swR = swElapsed/1000; }
  }else{
    swStart = Date.now(); swRunning = true; swTimer = setInterval(swRender, 47);
    $("timercard").classList.add("running"); $("sw-toggle").textContent = "Stop";
  }
  swRender();
}
function swNextSide(){
  if(swSide==="R") return toast("Right side already timed — stop and log it");
  swL = swNow()/1000;
  if(swL<=0) return toast("Start the left side first");
  swElapsed = 0; swSide = "R";
  if(swRunning) swStart = Date.now();
  swRender(); toast("Left "+fmtTime(swL)+" — now the right side");
}
function swReset(){
  swRunning = false; clearInterval(swTimer);
  swElapsed = 0; swL = 0; swR = 0; swSide = "L";
  $("timercard").classList.remove("running"); $("sw-toggle").textContent = "Start";
  swRender();
}
function swLog(){
  const ex = cur();
  const e = normalizeEntry({date:val("f-date")||todayISO(), ex:ex.id, note:"stopwatch",
    weight:num(($("sw-weight")||{}).value), dist:num(($("sw-dist")||{}).value)});
  if(ex.type==="reps") return toast("This exercise logs reps — use the form above");
  if(ex.uni){
    e.secL = Math.round(swL*10)/10; e.secR = Math.round(swR*10)/10;
    if(!(e.secL>0 && e.secR>0)) return toast("Time both sides first");
  }else{
    const s = swNow()/1000; if(s<=0) return toast("Nothing timed yet");
    e.sec = Math.round(s*10)/10;
  }
  commit(e); swReset();
}
function renderTicks(){
  const box = $("ticks");
  const rows = state.entries.filter(e=>e.ex===selected && totalSec(e)>0).slice(-8);
  if(!rows.length){ box.innerHTML = '<span>Timed sets appear here</span>'; return; }
  const max = Math.max.apply(null, rows.map(totalSec));
  box.innerHTML = rows.map(r=>'<div title="'+fmtTime(totalSec(r))+' · '+r.date+'" style="height:'+
    Math.max(6,(totalSec(r)/max)*30)+'px"></div>').join("");
}

/* =======================================================
   COUNTDOWN
   ======================================================= */
let cdEnd=0, cdTimer=null, cdMode=null;
function cdRender(){
  const left = Math.max(0, cdEnd - Date.now());
  const el = $("count");
  el.textContent = fmtTime(Math.ceil(left/1000));
  el.className = "count " + (cdMode==="rest" ? "rest" : cdMode ? "go" : "");
  if(left<=0 && cdTimer){
    clearInterval(cdTimer); cdTimer = null;
    const wasSet = cdMode==="set"; cdMode = null;
    beep(wasSet?3:2, wasSet?880:560);
    toast(wasSet ? "Set done" : "Rest over");
    if(wasSet && state.settings.chain) cdStart("rest");
  }
}
function cdStart(mode){
  const secs = Math.max(1, Math.round(num(val(mode==="rest" ? "cd-rest" : "cd-set"))));
  cdMode = mode; cdEnd = Date.now() + secs*1000;
  clearInterval(cdTimer); cdTimer = setInterval(cdRender, 100);
  beep(1, 440); cdRender();
}
function cdStop(){ clearInterval(cdTimer); cdTimer = null; cdMode = null; $("count").textContent = "0:00"; $("count").className = "count"; }

/* =======================================================
   METRICS
   ======================================================= */
const METRIC_INFO = {
  volume:{axis:"load × work", note:"Volume = load × reps for rep work, load × distance (or load × minutes without a distance) for carries, and minutes for unweighted holds."},
  maxload:{axis:"kg", note:"The heaviest single set in that period."},
  reps:{axis:"reps", note:"All reps summed, both sides included."},
  time:{axis:"seconds", note:"Time under load, both sides included."},
  dist:{axis:"metres", note:"Distance covered, for exercises that track it."},
  sets:{axis:"sets", note:"How many sets you logged in the period."}
};
function metricValue(metric, sets, side){
  if(!sets.length) return null;
  const pick = e => {
    if(side==="L") return {reps:e.repsL, sec:e.secL};
    if(side==="R") return {reps:e.repsR, sec:e.secR};
    return {reps:totalReps(e), sec:totalSec(e)};
  };
  switch(metric){
    case "volume":{
      let v = 0;
      sets.forEach(e=>{
        const ex = byId(e.ex) || {type:"reps"};
        const p = pick(e), L = loadOf(e);
        if(ex.type==="reps") v += (L||1) * p.reps;
        else if(e.dist>0)    v += (L||1) * e.dist * (side?0.5:1);
        else                 v += (L||1) * (p.sec/60);
      });
      return v ? Math.round(v) : null;
    }
    case "maxload":{ const m = Math.max.apply(null, sets.map(loadOf)); return m>0?m:null; }
    case "reps":{ const v = sets.reduce((a,e)=>a+pick(e).reps,0); return v||null; }
    case "time":{ const v = sets.reduce((a,e)=>a+pick(e).sec,0); return v?Math.round(v):null; }
    case "dist":{ const v = sets.reduce((a,e)=>a+e.dist,0)*(side?0.5:1); return v||null; }
    case "sets": return sets.length;
  }
  return null;
}
function bucketOf(iso, mode){
  if(mode==="month") return iso.slice(0,7);
  if(mode==="week"){ const d = new Date(iso+"T12:00:00"); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d.toISOString().slice(0,10); }
  return iso;
}
function bucketLabel(k, mode){
  if(mode==="month") return new Date(k+"-15T12:00:00").toLocaleDateString(undefined,{month:"short",year:"2-digit"});
  const s = new Date(k+"T12:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short"});
  return mode==="week" ? "wk "+s : s;
}
function transform(raw, scale){
  if(scale==="cum"){ let t=0; return raw.map(v=> v===null ? (t>0?t:null) : (t+=v)); }
  if(scale==="best"){ let b=null; return raw.map(v=>{ if(v!==null) b = b===null?v:Math.max(b,v); return b; }); }
  if(scale==="pct"){ const f = raw.find(v=>v!==null && v!==0); return f ? raw.map(v=> v===null?null:Math.round(v/f*1000)/10) : raw; }
  return raw;
}
function buildSeries(){
  const metric = val("c-metric"), mode = val("c-bucket"), scale = val("c-scale"), view = val("c-view");
  const splitSides = $("c-sides").checked && view==="single";
  let ids = state.exercises.map(x=>x.id);
  if(view==="single") ids = [val("c-only")];
  else ids = ids.filter(isShown);
  const empty = ids.filter(id=>!state.entries.some(e=>e.ex===id)).map(id=>byId(id).name);
  ids = ids.filter(id=>state.entries.some(e=>e.ex===id));
  const bset = new Set();
  state.entries.forEach(e=>{ if(ids.indexOf(e.ex)>=0) bset.add(bucketOf(e.date, mode)); });
  const buckets = Array.from(bset).sort();
  const out = [];
  ids.forEach(id=>{
    const ex = byId(id); if(!ex) return;
    const mk = (side, name, dash) => {
      const raw = buckets.map(b=>metricValue(metric, state.entries.filter(e=>e.ex===id && bucketOf(e.date,mode)===b), side));
      return {name, color:ex.color, dash:!!dash, values:transform(raw, scale)};
    };
    if(splitSides && ex.uni){
      out.push(mk("L", ex.name+" · left", false));
      out.push(mk("R", ex.name+" · right", true));
    }else out.push(mk(null, ex.name, false));
  });
  const has = s => s.values.some(v=>v!==null);
  return {buckets, labels:buckets.map(b=>bucketLabel(b,mode)),
    series:out.filter(has), blank:out.filter(s=>!has(s)).map(s=>s.name), empty, metric, scale};
}

/* =======================================================
   CANVAS CHART
   ======================================================= */
function css(v){ return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function drawChart(canvas, labels, series, opts){
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 600, H = opts.height || 320;
  canvas.width = W*dpr; canvas.height = H*dpr; canvas.style.height = H+"px";
  const g = canvas.getContext("2d");
  g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,H);
  const INK = css("--ink"), IRON = css("--iron"), HAIR = css("--hair"), PAPER = css("--paper");
  const L=52,R=12,T=12,B=34, w=W-L-R, h=H-T-B;
  const all = [];
  series.forEach(s=>s.values.forEach(v=>{ if(v!==null) all.push(v); }));
  if(!all.length){
    g.fillStyle = IRON; g.font = "13px system-ui"; g.textAlign = "center";
    g.fillText("Nothing logged for this metric yet", W/2, H/2); return null;
  }
  const max = niceCeil(Math.max.apply(null, all) || 1);
  const min = Math.min(0, Math.min.apply(null, all));
  const X = i => labels.length===1 ? L+w/2 : L + (i/(labels.length-1))*w;
  const Y = v => T + h - ((v-min)/(max-min))*h;

  g.strokeStyle = HAIR; g.lineWidth = 1; g.fillStyle = IRON;
  g.font = "11px ui-monospace,Menlo,monospace"; g.textAlign = "right";
  for(let i=0;i<=4;i++){
    const v = min+(max-min)*i/4, y = Math.round(Y(v))+.5;
    g.beginPath(); g.moveTo(L,y); g.lineTo(L+w,y); g.stroke();
    g.fillText(fmtAxis(v, opts.metric), L-8, y+4);
  }
  g.textAlign = "center"; g.font = "11px system-ui";
  const step = Math.max(1, Math.ceil(labels.length/Math.max(2,Math.floor(w/68))));
  labels.forEach((lb,i)=>{ if(i%step===0 || i===labels.length-1) g.fillText(lb, X(i), T+h+18); });

  if(opts.type==="bar"){
    const slot = w/Math.max(1,labels.length), n = series.length;
    const bw = Math.max(2, Math.min(26, (slot*0.7)/n));
    series.forEach((s,si)=>{
      g.fillStyle = s.color; g.globalAlpha = s.dash ? .5 : 1;
      s.values.forEach((v,i)=>{
        if(v===null) return;
        const cx = X(i) - (n*bw)/2 + si*bw, y0 = Y(Math.max(0,min)), y1 = Y(v);
        g.fillRect(cx, Math.min(y0,y1), bw-1, Math.max(1,Math.abs(y1-y0)));
      });
      g.globalAlpha = 1;
    });
  }else{
    series.forEach(s=>{
      const pts = [];
      s.values.forEach((v,i)=>{ if(v!==null) pts.push([X(i),Y(v)]); });
      if(!pts.length) return;
      if(opts.type==="area" && !s.dash){
        g.beginPath(); g.moveTo(pts[0][0], Y(Math.max(0,min)));
        pts.forEach(p=>g.lineTo(p[0],p[1]));
        g.lineTo(pts[pts.length-1][0], Y(Math.max(0,min))); g.closePath();
        g.fillStyle = s.color+"2E"; g.fill();
      }
      g.beginPath(); g.strokeStyle = s.color; g.lineWidth = 2;
      g.setLineDash(s.dash ? [5,4] : []);
      g.lineJoin = "round"; g.lineCap = "round";
      pts.forEach((p,i)=> i ? g.lineTo(p[0],p[1]) : g.moveTo(p[0],p[1]));
      g.stroke(); g.setLineDash([]);
      g.fillStyle = PAPER;
      pts.forEach(p=>{ g.beginPath(); g.arc(p[0],p[1],3.2,0,7); g.fill(); g.stroke(); });
    });
  }
  g.strokeStyle = INK; g.beginPath();
  g.moveTo(L+.5,T); g.lineTo(L+.5,T+h+.5); g.lineTo(L+w,T+h+.5); g.stroke();
  return {X, labels, series};
}
function niceCeil(v){ if(v<=0) return 1; const p = Math.pow(10,Math.floor(Math.log10(v))); return Math.ceil(v/p*4)/4*p; }
function fmtAxis(v, m){
  if(m==="time") return fmtTime(v);
  if(Math.abs(v)>=10000) return (v/1000).toFixed(0)+"k";
  if(Math.abs(v)>=1000) return (v/1000).toFixed(1)+"k";
  return Math.round(v*10)/10;
}
function fmtVal(v, m, scale){
  if(v===null) return "—";
  if(scale==="pct") return v+"%";
  if(m==="time") return fmtTime(v);
  return (Math.round(v*10)/10) + ({maxload:" kg",reps:" reps",dist:" m",sets:" sets"}[m]||"");
}

/* =======================================================
   CHART RENDER
   ======================================================= */
let hit = null;
const isShown = id => (state.settings.hidden||[]).indexOf(id) < 0;
function setShown(id, on){
  const h = new Set(state.settings.hidden||[]);
  if(on) h.delete(id); else h.add(id);
  state.settings.hidden = Array.from(h);
  save(true); renderChart();
}
function renderFilter(){
  const box = $("c-filter"); box.innerHTML = "";
  state.exercises.forEach(ex=>{
    const n = state.entries.filter(e=>e.ex===ex.id).length;
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button";
    b.style.setProperty("--c", ex.color);
    b.setAttribute("aria-pressed", isShown(ex.id));
    b.innerHTML = escapeHTML(ex.name) + ' <span style="opacity:.6">' + n + '</span>';
    b.onclick = ()=>setShown(ex.id, !isShown(ex.id));
    box.appendChild(b);
  });
}
function renderChart(){
  const view = val("c-view");
  $("wrap-only").style.display = view==="single" ? "" : "none";
  $("filterwrap").style.display = view==="single" ? "none" : "";
  renderFilter();
  const onlyEx = byId(val("c-only"));
  $("wrap-sides").style.display = view==="single" && onlyEx && onlyEx.uni ? "" : "none";
  const data = buildSeries();
  const opts = {type:val("c-type"), metric:data.metric, height:320};
  $("metricnote").textContent = METRIC_INFO[data.metric].note;
  const bits = [];
  if(data.blank.length) bits.push("No " + $("c-metric").selectedOptions[0].text.toLowerCase() +
    " recorded for " + data.blank.join(", ") + ".");
  if(data.empty.length) bits.push("Nothing logged yet for " + data.empty.join(", ") + ".");
  $("omitted").textContent = bits.join(" ");
  const main = $("chart"), sm = $("sm");

  if(view==="split"){
    main.style.display = "none"; sm.style.display = "";
    sm.innerHTML = data.series.length ? "" : '<div class="empty">Log some sets to see charts.</div>';
    data.series.forEach(s=>{
      const d = document.createElement("div");
      d.className = "sm";
      d.innerHTML = '<h4 style="color:'+s.color+'">'+escapeHTML(s.name)+'</h4><canvas height="200"></canvas>';
      sm.appendChild(d);
      drawChart(d.querySelector("canvas"), data.labels, [s], Object.assign({},opts,{height:200}));
    });
    hit = null; renderLegend(data); return;
  }
  sm.style.display = "none"; main.style.display = "";
  hit = drawChart(main, data.labels, data.series, opts);
  if(hit) hit.meta = {metric:data.metric, scale:data.scale};
  renderLegend(data);
}
function renderLegend(d){
  const box = $("legend");
  if(!d.series.length){ box.innerHTML = ""; return; }
  box.innerHTML = d.series.map(s=>{
    const v = s.values.filter(x=>x!==null);
    return '<span><span class="dot" style="background:'+s.color+';'+(s.dash?"opacity:.5":"")+'"></span>'+
      escapeHTML(s.name)+' <b>'+(v.length?fmtVal(v[v.length-1],d.metric,d.scale):"—")+'</b></span>';
  }).join("") + '<span style="margin-left:auto">latest · '+METRIC_INFO[d.metric].axis+'</span>';
}
function moveTip(ev){
  const tip = $("tip");
  if(!hit){ tip.style.display = "none"; return; }
  const cv = $("chart"), r = cv.getBoundingClientRect();
  const x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
  let best = 0, bd = Infinity;
  hit.labels.forEach((_,i)=>{ const d = Math.abs(hit.X(i)-x); if(d<bd){ bd=d; best=i; } });
  const rows = hit.series.filter(s=>s.values[best]!==null)
    .map(s=>s.name+": "+fmtVal(s.values[best], hit.meta.metric, hit.meta.scale));
  if(!rows.length){ tip.style.display="none"; return; }
  tip.innerHTML = "<b>"+escapeHTML(hit.labels[best])+"</b><br>"+rows.map(escapeHTML).join("<br>");
  tip.style.display = "block";
  const box = $("chartbox").getBoundingClientRect();
  tip.style.left = Math.min(box.width-tip.offsetWidth-4, Math.max(0, r.left-box.left+hit.X(best)+12))+"px";
  tip.style.top = "12px";
}

/* =======================================================
   HISTORY
   ======================================================= */
function renderHistory(){
  const box = $("history");
  if(!state.entries.length){ box.innerHTML = '<div class="empty">No sets yet. Log one above and your history builds here.</div>'; return; }
  const byDate = {};
  state.entries.forEach(e=>{ (byDate[e.date] = byDate[e.date]||[]).push(e); });
  let h = '<table><thead><tr><th>Exercise</th><th style="text-align:right">Reps</th><th style="text-align:right">Load</th>'+
          '<th style="text-align:right">Time</th><th style="text-align:right">Dist</th><th>Note</th><th></th></tr></thead><tbody>';
  Object.keys(byDate).sort().reverse().forEach(d=>{
    const sets = byDate[d];
    h += '<tr class="day"><td colspan="7">'+niceDate(d)+' · '+sets.length+' set'+(sets.length>1?'s':'')+'</td></tr>';
    sets.forEach(e=>{
      const ex = byId(e.ex) || {name:e.ex, color:"#888"};
      const reps = (e.repsL||e.repsR) ? e.repsL+" / "+e.repsR : (e.reps||"—");
      const time = (e.secL||e.secR) ? fmtTime(e.secL)+" / "+fmtTime(e.secR) : (e.sec?fmtTime(e.sec):"—");
      h += '<tr><td><span class="dot" style="background:'+ex.color+'"></span>'+escapeHTML(ex.name)+'</td>'+
        '<td class="n">'+reps+'</td><td class="n">'+(e.weight?e.weight+" kg":"—")+'</td>'+
        '<td class="n">'+time+'</td><td class="n">'+(e.dist?e.dist+" m":"—")+'</td>'+
        '<td style="color:var(--iron);font-size:13px">'+escapeHTML(e.note||"")+'</td>'+
        '<td style="text-align:right"><button class="del" data-id="'+e.id+'" title="Delete set">×</button></td></tr>';
    });
  });
  box.innerHTML = h+'</tbody></table>';
  box.querySelectorAll(".del").forEach(b=>{
    b.onclick = ()=>{ state.entries = state.entries.filter(x=>x.id!==b.dataset.id); save(true); renderAll(); toast("Set deleted"); };
  });
  const note = document.createElement("div");
  note.className = "note"; note.textContent = "Two numbers separated by a slash are left / right.";
  box.appendChild(note);
}

/* =======================================================
   SETTINGS — EXERCISE EDITOR
   ======================================================= */
function openSettings(){ $("settings").classList.add("open"); renderExList(); closeEditor(); }
function renderExList(){
  const box = $("exlist");
  box.innerHTML = state.exercises.map(ex=>{
    const count = state.entries.filter(e=>e.ex===ex.id).length;
    const bits = [{reps:"sets & reps",time:"time",weight_time:"weight + time"}[ex.type]];
    if(ex.uni) bits.push("per side");
    if(ex.dist) bits.push("distance");
    if(ex.bw) bits.push("bodyweight");
    if(usesWeight(ex)) bits.push("weighted");
    return '<div class="exrow">'+
      (ex.img ? '<img class="thumb" src="'+ex.img+'" alt="">' : '<span class="thumb" style="background:'+ex.color+';opacity:.25"></span>')+
      '<div><b>'+escapeHTML(ex.name)+'</b><em>'+bits.join(" · ")+' · '+count+' sets</em></div>'+
      '<span class="sp"><button class="ghost" data-edit="'+ex.id+'">Edit</button></span></div>';
  }).join("") || '<div class="empty">No exercises yet. Add one below.</div>';
  box.querySelectorAll("[data-edit]").forEach(b=> b.onclick = ()=>openEditor(b.dataset.edit));
}
function openEditor(id){
  editing = id ? byId(id) : null;
  editImg = editing ? editing.img : null;
  $("editor").style.display = "";
  $("edtitle").textContent = editing ? "Edit " + editing.name : "New exercise";
  const e = editing || {name:"", type:"reps", weight:true, uni:false, dist:false, bw:false, color:"#1F4FD8", setSec:45, restSec:90};
  $("e-name").value = e.name; $("e-type").value = e.type; $("e-color").value = e.color;
  $("e-weight").checked = e.weight; $("e-uni").checked = e.uni;
  $("e-dist").checked = e.dist; $("e-bw").checked = e.bw;
  $("e-setsec").value = e.setSec; $("e-restsec").value = e.restSec;
  $("e-kgstep").value = e.kgStep || "";
  musclePick = Muscles.editor($("e-muscles"), editing);
  $("e-delete").style.display = editing ? "" : "none";
  paintPreview();
  $("editor").scrollIntoView({behavior:"smooth", block:"start"});
}
function closeEditor(){ $("editor").style.display = "none"; editing = null; editImg = null; $("e-img").value = ""; }
function paintPreview(){
  const img = $("e-preview");
  if(editImg){ img.src = editImg; img.style.display = ""; }
  else { img.removeAttribute("src"); img.style.display = "none"; }
}
function saveEx(){
  const name = $("e-name").value.trim();
  if(!name) return toast("Give the exercise a name");
  const data = {
    id: editing ? editing.id : uid(),
    name, type:$("e-type").value, color:$("e-color").value, img:editImg,
    weight:$("e-weight").checked, uni:$("e-uni").checked, dist:$("e-dist").checked, bw:$("e-bw").checked,
    setSec:Math.max(1,Math.round(num($("e-setsec").value))||45),
    restSec:Math.max(1,Math.round(num($("e-restsec").value))||90),
    kgStep: num($("e-kgstep").value) || 0
  };
  Object.assign(data, musclePick ? musclePick.get() : {});
  if(editing){
    const n = normalizeEx(Object.assign({}, editing, data));
    Object.assign(editing, n); if(!data.kgStep) delete editing.kgStep;
    if(!n.muscles) delete editing.muscles;
    if(!n.pattern) delete editing.pattern;
  }
  else state.exercises.push(normalizeEx(data));
  selected = data.id;
  save(true); closeEditor(); renderExList(); renderAll();
  toast(name + " saved");
}
function deleteEx(){
  if(!editing) return;
  const n = state.entries.filter(e=>e.ex===editing.id).length;
  if(!confirm(n ? "Delete "+editing.name+" and its "+n+" logged sets?" : "Delete "+editing.name+"?")) return;
  const gone = editing.id;
  state.entries = state.entries.filter(e=>e.ex!==gone);
  state.exercises = state.exercises.filter(x=>x.id!==gone);
  if(selected===gone && state.exercises.length) selected = state.exercises[0].id;
  save(true); closeEditor(); renderExList(); renderAll(); toast("Exercise deleted");
}
function pickImage(file){
  if(!file) return;
  const r = new FileReader();
  r.onload = ()=>{
    const im = new Image();
    im.onload = ()=>{
      const max = 640, sc = Math.min(1, max/Math.max(im.width, im.height));
      const c = document.createElement("canvas");
      c.width = Math.round(im.width*sc); c.height = Math.round(im.height*sc);
      c.getContext("2d").drawImage(im,0,0,c.width,c.height);
      editImg = c.toDataURL("image/jpeg", 0.72);
      paintPreview();
    };
    im.onerror = ()=>toast("Could not read that image");
    im.src = r.result;
  };
  r.readAsDataURL(file);
}
function lightbox(src){ $("lbimg").src = src; $("lightbox").classList.add("open"); }

/* =======================================================
   EXPORT / IMPORT
   ======================================================= */
function fileSave(text, name, mime){
  if(Native.on){ Native.saveFile(text, name, mime); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type:mime}));
  a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
function backup(){
  fileSave(JSON.stringify({app:"ironlog", version:2, exported:new Date().toISOString(),
    settings:state.settings, exercises:state.exercises, entries:state.entries, sessions:state.sessions, injuries:state.injuries, advice:state.advice}, null, 1),
    "sporton-backup-"+todayISO()+".json", "application/json");
  state.settings.lastBackup = Date.now(); save(true);
  if(!Native.on) toast("Backup saved to your downloads");
  if(typeof Home!=="undefined") Home.renderNudge();
}
function restore(text){
  let d; try{ d = JSON.parse(text); }catch(e){ return toast("That file is not readable JSON"); }
  if(!d || !Array.isArray(d.entries)) return toast("That does not look like a SPORTON backup");
  if(!confirm("Replace everything in this browser with the backup ("+d.entries.length+" sets, "+
      ((d.exercises||[]).length)+" exercises)?")) return;
  const keepTheme = state.settings.theme;
  state = {exercises:defaultExercises(), entries:[], sessions:[], injuries:[], advice:[], settings:{bw:75,usebw:false,theme:keepTheme,sound:true,chain:false,gobletAdded:true}};
  apply(d);
  if(state.exercises.length) selected = state.exercises[0].id;
  save(true); applyTheme(); syncSettingsUI(); renderExList(); renderAll();
  toast("Backup restored");
}
function toCSV(){
  const head = "date,exercise,reps,reps_left,reps_right,weight_kg,seconds,seconds_left,seconds_right,distance_m,note";
  const q = s => /[",\n]/.test(s) ? '"'+String(s).replace(/"/g,'""')+'"' : s;
  const rows = state.entries.slice().sort((a,b)=>a.date<b.date?-1:1).map(e=>
    [e.date, q((byId(e.ex)||{name:e.ex}).name), e.reps, e.repsL, e.repsR, e.weight,
     e.sec, e.secL, e.secR, e.dist, q(e.note||"")].join(","));
  return [head].concat(rows).join("\n");
}
function splitCSV(line){
  const out = []; let cur = "", q = false;
  for(let i=0;i<line.length;i++){
    const c = line[i];
    if(q){ if(c==='"' && line[i+1]==='"'){ cur+='"'; i++; } else if(c==='"'){ q=false; } else cur+=c; }
    else if(c==='"') q = true;
    else if(c===","){ out.push(cur); cur=""; }
    else cur += c;
  }
  out.push(cur); return out;
}
function importCSV(text){
  const lines = text.split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2) return toast("That CSV has no rows");
  const head = splitCSV(lines[0]).map(s=>s.trim().toLowerCase());
  const col = n => head.indexOf(n);
  const legacy = col("reps_left")===-1;
  const map = {};
  state.exercises.forEach(x=>{ map[x.name.toLowerCase()] = x.id; map[x.id] = x.id; });
  let added = 0, made = 0;
  lines.slice(1).forEach(line=>{
    const c = splitCSV(line);
    const name = (c[1]||"").trim();
    if(!name || !c[0]) return;
    let id = map[name.toLowerCase()];
    if(!id){
      const ne = normalizeEx({id:uid(), name:name, type:"reps", weight:true, color:"#5A6873"});
      state.exercises.push(ne); id = ne.id; map[name.toLowerCase()] = id; made++;
    }
    const get = n => { const i = col(n); return i>=0 ? c[i] : 0; };
    state.entries.push(normalizeEntry(legacy
      ? {date:c[0].trim(), ex:id, reps:num(c[2]), weight:num(c[3]), sec:num(c[4]), dist:num(c[5]), note:(c[6]||"").trim()}
      : {date:c[0].trim(), ex:id, reps:num(get("reps")), repsL:num(get("reps_left")), repsR:num(get("reps_right")),
         weight:num(get("weight_kg")), sec:num(get("seconds")), secL:num(get("seconds_left")),
         secR:num(get("seconds_right")), dist:num(get("distance_m")), note:String(get("note")||"").trim()}));
    added++;
  });
  save(true); renderAll();
  toast(added ? "Imported "+added+" sets"+(made?" and made "+made+" exercises":"") : "No readable rows");
}

/* =======================================================
   BOOT
   ======================================================= */
function syncSettingsUI(){
  $("bw").value = state.settings.bw;
  $("usebw").checked = !!state.settings.usebw;
  $("cd-sound").checked = state.settings.sound !== false;
  $("cd-chain").checked = !!state.settings.chain;
}
function renderAll(){
  if(!byId(selected) && state.exercises.length) selected = state.exercises[0].id;
  const keep = val("c-only");
  $("c-only").innerHTML = state.exercises.map(x=>'<option value="'+x.id+'">'+escapeHTML(x.name)+'</option>').join("");
  if(byId(keep)) $("c-only").value = keep;
  renderForm(); renderHistory(); renderChart(); setStatus();
}
function init(){
  load(); applyTheme(); syncSettingsUI();
  if(state.exercises.length) selected = state.exercises[0].id;
  $("today").textContent = niceDate(todayISO());
  $("f-date").value = todayISO();
  renderAll();

  $("theme").onclick = toggleTheme;
  $("add").onclick = addSet;
  $("opensettings").onclick = openSettings;
  $("closesettings").onclick = ()=>$("settings").classList.remove("open");
  $("settings").onclick = ev=>{ if(ev.target.id==="settings") $("settings").classList.remove("open"); };
  $("newex").onclick = ()=>openEditor(null);
  $("e-save").onclick = saveEx;
  $("e-cancel").onclick = closeEditor;
  $("e-delete").onclick = deleteEx;
  $("e-img").onchange = ev=>pickImage(ev.target.files[0]);
  $("e-imgclear").onclick = ()=>{ editImg = null; $("e-img").value = ""; paintPreview(); };
  $("lightbox").onclick = ()=>$("lightbox").classList.remove("open");

  $("m-sw").onclick = ()=>{ $("pane-sw").style.display=""; $("pane-cd").style.display="none";
    $("m-sw").setAttribute("aria-pressed","true"); $("m-cd").setAttribute("aria-pressed","false"); };
  $("m-cd").onclick = ()=>{ $("pane-sw").style.display="none"; $("pane-cd").style.display="";
    $("m-cd").setAttribute("aria-pressed","true"); $("m-sw").setAttribute("aria-pressed","false"); };

  $("sw-toggle").onclick = swToggle;
  $("sw-side").onclick = swNextSide;
  $("sw-reset").onclick = swReset;
  $("sw-log").onclick = swLog;
  $("cd-go").onclick = ()=>cdStart("set");
  $("cd-rest-go").onclick = ()=>cdStart("rest");
  $("cd-stop").onclick = cdStop;
  $("cd-sound").onchange = e=>{ state.settings.sound = e.target.checked; save(true); if(e.target.checked) beep(1,660); };
  $("cd-chain").onchange = e=>{ state.settings.chain = e.target.checked; save(true); };

  $("backup").onclick = backup;
  $("restorebtn").onclick = ()=>$("file-json").click();
  $("file-json").onchange = ev=>{ const f = ev.target.files[0]; if(!f) return;
    const r = new FileReader(); r.onload = ()=>restore(r.result); r.readAsText(f); ev.target.value=""; };
  $("csv").onclick = ()=>{ fileSave(toCSV(), "sporton-"+todayISO()+".csv", "text/csv;charset=utf-8"); if(!Native.on) toast("CSV exported"); };
  $("importbtn").onclick = ()=>$("file-csv").click();
  $("file-csv").onchange = ev=>{ const f = ev.target.files[0]; if(!f) return;
    const r = new FileReader(); r.onload = ()=>importCSV(r.result); r.readAsText(f); ev.target.value=""; };
  $("clear").onclick = ()=>{
    if(!state.entries.length) return toast("Nothing to clear");
    if(confirm("Delete all "+state.entries.length+" sets? Exercises and pictures stay. Export a backup first if you want a copy."))
      { state.entries = []; save(true); renderAll(); toast("All sets cleared"); }
  };
  $("bw").onchange = e=>{ state.settings.bw = num(e.target.value)||75; save(true); renderForm(); renderChart(); };
  $("usebw").onchange = e=>{ state.settings.usebw = e.target.checked; save(true); renderForm(); renderChart(); };
  ["c-view","c-metric","c-bucket","c-type","c-scale","c-only","c-sides"].forEach(id=>$(id).onchange = renderChart);
  $("f-all").onclick = ()=>{ state.settings.hidden = []; save(true); renderChart(); };
  $("f-none").onclick = ()=>{ state.settings.hidden = state.exercises.map(x=>x.id); save(true); renderChart(); };

  const cv = $("chart");
  cv.addEventListener("mousemove", moveTip);
  cv.addEventListener("touchmove", moveTip, {passive:true});
  cv.addEventListener("mouseleave", ()=>$("tip").style.display="none");

  document.addEventListener("keydown", ev=>{
    if(ev.key==="Escape"){ $("settings").classList.remove("open"); $("lightbox").classList.remove("open"); }
    if(ev.code==="Space" && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)
       && !$("settings").classList.contains("open")){ ev.preventDefault(); swToggle(); }
    if(ev.key==="Enter" && document.activeElement.id && document.activeElement.id.indexOf("f-")===0) addSet();
  });
  let rt; addEventListener("resize", ()=>{ clearTimeout(rt); rt = setTimeout(renderChart, 120); });
  if(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").addEventListener)
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", ()=>{ if(!state.settings.theme){ applyTheme(); renderChart(); } });
}
init();

/* Offline + installable (PWA). The Android app ships its own files and updates itself instead. */
if(Native.on) addEventListener("load", () => Native.boot());
else if("serviceWorker" in navigator){
  addEventListener("load", ()=>navigator.serviceWorker.register("sw.js").catch(e=>console.warn("SW registration failed", e)));
}
