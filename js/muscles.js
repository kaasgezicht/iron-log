"use strict";
/* =======================================================
   MUSCLES & BALANCE
   Every exercise maps to one of six movement patterns that
   coaches use to build a balanced body (push, pull, squat,
   hinge, core, carry) and to the muscles it works
   (2 = main, 1 = helps). From the last 14 days of sets:
   - a pixel body map (front + back) of what got worked,
   - the pattern that is "due" (longest since last done),
   - a push / pull check (pull at least as much as you push),
   - at most ONE new exercise to add, only for a pattern you
     have no exercise for. Few exercises, all patterns.
   Used on the rest screen, the main page and the picker.
   ======================================================= */
const Muscles = (() => {
  const NAMES = {
    chest:"Chest", frontDelts:"Front shoulders", rearDelts:"Rear shoulders", traps:"Traps", upperBack:"Upper back",
    lats:"Lats", lowerBack:"Lower back", abs:"Abs", obliques:"Obliques", biceps:"Biceps", triceps:"Triceps",
    forearms:"Forearms & grip", glutes:"Glutes", hamstrings:"Hamstrings", quads:"Quads", calves:"Calves",
  };
  const PATTERNS = {
    push:  {name:"Push",  hint:"chest, shoulders, triceps"},
    pull:  {name:"Pull",  hint:"back, biceps, rear shoulders"},
    squat: {name:"Squat", hint:"quads, glutes"},
    hinge: {name:"Hinge", hint:"glutes, hamstrings, lower back"},
    core:  {name:"Core",  hint:"abs, obliques"},
    carry: {name:"Carry", hint:"grip, traps, whole-body stability"},
  };
  /* profiles: pattern + muscles. Matched on the exercise name first, then on its pixel icon. */
  const P = {
    swing:   {pattern:"hinge", m:{glutes:2, hamstrings:2, lowerBack:2, abs:1, forearms:1, lats:1}},
    deadlift:{pattern:"hinge", m:{glutes:2, hamstrings:2, lowerBack:2, forearms:1, traps:1}},
    bridge:  {pattern:"hinge", m:{glutes:2, hamstrings:1, lowerBack:1}},
    squat:   {pattern:"squat", m:{quads:2, glutes:2, abs:1, upperBack:1, calves:1}},
    lunge:   {pattern:"squat", m:{quads:2, glutes:2, hamstrings:1, calves:1, abs:1}},
    pushup:  {pattern:"push",  m:{chest:2, frontDelts:2, triceps:2, abs:1}},
    press:   {pattern:"push",  m:{frontDelts:2, triceps:2, traps:1, abs:1, chest:1}},
    dip:     {pattern:"push",  m:{chest:2, triceps:2, frontDelts:1}},
    pullup:  {pattern:"pull",  m:{lats:2, upperBack:2, biceps:2, rearDelts:1, forearms:1, abs:1}},
    row:     {pattern:"pull",  m:{upperBack:2, lats:2, rearDelts:2, biceps:1, forearms:1}},
    carry:   {pattern:"carry", m:{forearms:2, traps:2, obliques:1, abs:1, glutes:1, calves:1}},
    abwheel: {pattern:"core",  m:{abs:2, obliques:1, lats:1, frontDelts:1}},
    plank:   {pattern:"core",  m:{abs:2, obliques:1, frontDelts:1, glutes:1}},
    curl:    {pattern:null,    m:{biceps:2, forearms:1}},
    calf:    {pattern:null,    m:{calves:2}},
  };
  const BY_NAME = [
    [/swing|snatch|clean/i, "swing"], [/dead ?lift|rdl|good ?morning/i, "deadlift"], [/bridge|hip ?thrust/i, "bridge"],
    [/squat|leg ?press|pistol/i, "squat"], [/lunge|split|step.?up/i, "lunge"],
    [/push.?up|bench/i, "pushup"], [/press|handstand|pike/i, "press"], [/dip/i, "dip"],
    [/pull.?up|chin|pulldown/i, "pullup"], [/row/i, "row"],
    [/farmer|carry|suitcase|walk/i, "carry"], [/ab ?wheel|roll.?out/i, "abwheel"],
    [/plank|hollow|crunch|sit.?up|leg ?raise|dead ?bug|core/i, "plank"],
    [/curl/i, "curl"], [/calf/i, "calf"],
  ];
  const BY_ICON = {kettlebell:"swing", pushup:"pushup", pullup:"pullup", farmer:"carry", abwheel:"abwheel"};
  function profile(ex){
    if(!ex) return null;
    const hit = BY_NAME.find(([re])=>re.test(ex.name||""));
    const key = hit ? hit[1] : BY_ICON[Pixel.iconFor(ex)];
    return key ? P[key] : null;
  }

  /* what to add for a pattern you have nothing for: few, simple, mostly kettlebell + bodyweight */
  const ADD = {
    squat: {name:"Goblet squats", why:"Your legs' front side (quads) gets almost nothing yet. Goblet squats use the kettlebell you already have.",
            ex:{type:"reps", weight:true, color:"#E8661A", setSec:40, restSec:90}},
    pull:  {name:"Pull ups", why:"Pulling balances all the pushing and keeps shoulders healthy.", ex:{type:"reps", weight:true, bw:true, color:"#7C4DFF", setSec:30, restSec:120}},
    push:  {name:"Push ups", why:"Pushing works chest, shoulders and triceps.", ex:{type:"reps", weight:true, bw:true, color:"#0E8F6E", setSec:40, restSec:90}},
    hinge: {name:"Kettlebell swings", why:"Hinging trains glutes, hamstrings and lower back: the back of your body.", ex:{type:"reps", weight:true, color:"#1F4FD8", setSec:40, restSec:60}},
    core:  {name:"Plank", why:"A strong middle protects your back in everything else.", ex:{type:"time", weight:false, color:"#C2185B", setSec:45, restSec:60}},
    carry: {name:"Farmer walks", why:"Carrying builds grip, traps and a stable trunk.", ex:{type:"weight_time", weight:true, uni:true, color:"#B86A1B", setSec:60, restSec:90}},
  };
  const ORDER = ["squat","hinge","push","pull","core","carry"];

  /* ---------- the last 14 days ---------- */
  const DAYS = 14, DUE = 7;
  const dnum = iso => Math.round(new Date(iso+"T12:00:00").getTime()/864e5);
  function stats(){
    const today = dnum(todayISO());
    const exById = {}; state.exercises.forEach(e=>exById[e.id] = e);
    const pat = {}; Object.keys(PATTERNS).forEach(k=>pat[k] = {sets:0, last:null, exs:[]});
    state.exercises.forEach(e=>{ const p = profile(e); if(p && p.pattern) pat[p.pattern].exs.push(e); });
    const mus = {}; Object.keys(NAMES).forEach(k=>mus[k] = 0);
    state.entries.forEach(en=>{
      const ex = exById[en.ex], p = profile(ex); if(!p) return;
      const age = today - dnum(en.date);
      if(p.pattern){ const q = pat[p.pattern]; if(!q.last || en.date > q.last) q.last = en.date; if(age < DAYS) q.sets++; }
      if(age < DAYS) Object.entries(p.m).forEach(([k,w])=>mus[k] += w);
    });
    Object.values(pat).forEach(q=>q.ago = q.last ? today - dnum(q.last) : null);
    return {pat, mus, any: state.entries.length > 0};
  }

  /* the one thing to do next for balance (or null when all is fine) */
  function due(st){
    st = st || stats();
    if(!st.any) return null;
    const have = Object.entries(st.pat).filter(([,q])=>q.exs.length);
    // longest gap first; never done counts as the longest
    const cand = have.filter(([,q])=>q.ago==null || q.ago>=DUE).sort((a,b)=>(b[1].ago==null?1e9:b[1].ago)-(a[1].ago==null?1e9:a[1].ago))[0];
    if(cand){
      const [k, q] = cand, ex = mostUsed(q.exs);
      return {kind:"gap", pattern:k, ex, ago:q.ago,
        text: q.ago==null ? ex.name+": not done yet. A few sets keep you balanced." : ex.name+": last done "+q.ago+" days ago. Your turn today?"};
    }
    // push / pull: pull at least as much as you push (shoulder health)
    const pu = st.pat.push, pl = st.pat.pull;
    if(pu.sets>=4 && pl.exs.length && pl.sets*1.5 < pu.sets){
      const ex = mostUsed(pl.exs);
      return {kind:"pushpull", pattern:"pull", ex, text:"You pushed "+pu.sets+" sets and pulled "+pl.sets+" in two weeks. Some "+ex.name.toLowerCase()+" keep your shoulders balanced."};
    }
    return null;
  }
  function mostUsed(exs){
    const n = {}; state.entries.forEach(e=>n[e.ex] = (n[e.ex]||0)+1);
    return exs.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0))[0];
  }
  /* at most one exercise to add: the first pattern you have nothing for */
  function toAdd(st){
    st = st || stats();
    const k = ORDER.find(k=>!st.pat[k].exs.length);
    return k ? Object.assign({pattern:k}, ADD[k]) : null;
  }
  function addExercise(sug){
    const ne = normalizeEx(Object.assign({name:sug.name}, sug.ex));
    state.exercises.push(ne); save(true); renderAll();
    return ne;
  }

  /* ---------- pixel body map: front + back, 32 × 60 each ---------- */
  const W = 32, H = 60;
  const mir = s => Object.assign({}, s, {x1: W - s.x1, x2: s.x2==null ? undefined : W - s.x2});
  const both = s => [s, mir(s)];
  const BASE = [   // head, neck, hands, pelvis, feet: neutral
    {x1:16, y1:5.6, r:3.9}, {x1:16, y1:9.4, x2:16, y2:11.6, r:1.8},
    ...both({x1:6.5, y1:32.7, r:1.4}), {x1:14.4, y1:30, x2:17.6, y2:30, r:2.1},
    ...both({x1:12.6, y1:56.6, x2:14.2, y2:56.6, r:1.2}),
  ];
  const FRONT = {
    chest:     [...both({x1:12.9, y1:16.1, x2:14.4, y2:16.5, r:2.4})],
    frontDelts:[...both({x1:9.6, y1:14.6, r:2.6})],
    biceps:    [...both({x1:8.3, y1:18.3, x2:7.8, y2:23, r:1.8})],
    forearms:  [...both({x1:7.6, y1:25.4, x2:6.8, y2:30.4, r:1.6})],
    abs:       [{x1:16, y1:20.6, x2:16, y2:27.4, r:2.6}],
    obliques:  [...both({x1:12.6, y1:21, x2:13.1, y2:27.2, r:1.6})],
    quads:     [...both({x1:13.5, y1:33.2, x2:13.4, y2:42.4, r:2.4})],
    calves:    [...both({x1:13.4, y1:46, x2:13.3, y2:53.6, r:1.7})],
  };
  const BACK = {
    traps:     [{x1:16, y1:11.8, x2:16, y2:17.2, r:2.5}, ...both({x1:12.6, y1:12.8, x2:14.6, y2:12.8, r:1.6})],
    upperBack: [...both({x1:13.2, y1:17, x2:13.4, y2:19.2, r:1.5})],
    rearDelts: [...both({x1:9.6, y1:14.6, r:2.6})],
    lats:      [...both({x1:12.4, y1:19.6, x2:13.7, y2:25.2, r:2.4})],
    lowerBack: [{x1:16, y1:21.4, x2:16, y2:28, r:2}],
    triceps:   [...both({x1:8.3, y1:18.3, x2:7.8, y2:23, r:1.8})],
    forearms:  [...both({x1:7.6, y1:25.4, x2:6.8, y2:30.4, r:1.6})],
    glutes:    [...both({x1:13.6, y1:31.2, r:2.7})],
    hamstrings:[...both({x1:13.5, y1:36, x2:13.4, y2:42.6, r:2.4})],
    calves:    [...both({x1:13.4, y1:46, x2:13.3, y2:52.8, r:2})],
  };
  // colour ramp for "how much": 0 = untouched (neutral), 1..3 = light → deep
  const RAMP = {
    light: {base:"#D9DFE4", baseD:"#B8C2CA", lv:[null, "#FFD9B0", "#FFA24D", "#E8661A"], lvD:[null, "#F2B987", "#E07F2A", "#B84A0C"]},
    dark:  {base:"#5E6C78", baseD:"#4A5763", lv:[null, "#7A4A2A", "#C9661F", "#FF8A3D"], lvD:[null, "#5E3820", "#9E4E16", "#D96A26"]},
  };
  const theme = () => document.documentElement.dataset.theme==="dark" ? "dark" : "light";
  function drawSide(level, regions){
    const b = new Pixel.Buf(W, H), R = RAMP[theme()], o = theme()==="dark" ? "#0A0D10" : "#1B1F27";
    const neutral = (x,y,inf,e)=> e.edge ? R.baseD : R.base;
    // every shape is its own piece, so left / right and neighbouring muscles get an outline between them
    BASE.forEach(sh=>Pixel.part(b, [sh], neutral, o));
    Object.entries(regions).forEach(([k, shapes])=>{
      const lv = level(k);
      const fill = (x,y,inf,e)=> lv ? (e.edge ? R.lvD[lv] : (e.top ? Pixel.shade(R.lv[lv], .25) : R.lv[lv])) : (e.edge ? R.baseD : R.base);
      shapes.forEach(sh=>Pixel.part(b, [sh], fill, o, {thin:true}));
    });
    return b;
  }
  /* level(k) → 0..3 */
  function bodyHTML(cls){
    return '<div class="mm-body '+(cls||"")+'" aria-hidden="true"><figure><canvas class="px mm-c" data-side="front"></canvas><figcaption>Front</figcaption></figure>'+
      '<figure><canvas class="px mm-c" data-side="back"></canvas><figcaption>Back</figcaption></figure></div>';
  }
  function paintBody(root, level){
    root.querySelectorAll(".mm-c").forEach(cv=>Pixel.paint(cv, drawSide(level, cv.dataset.side==="front" ? FRONT : BACK)));
  }

  /* ---------- rest screen panel: what this exercise works ---------- */
  function restPanel(ex){
    const p = profile(ex);
    const box = UI.h("div","mm-rest");
    if(!p){ box.innerHTML = '<div class="mm-h">Muscles worked</div><p class="mm-none">I don\'t know this exercise\'s muscles yet.</p>'; return box; }
    const main = Object.keys(p.m).filter(k=>p.m[k]===2), help = Object.keys(p.m).filter(k=>p.m[k]===1);
    box.innerHTML = bodyHTML("small")+'<div class="mm-txt"><div class="mm-h">Muscles worked'+(p.pattern ? ' <span class="mm-pat">'+PATTERNS[p.pattern].name+'</span>' : '')+'</div>'+
      '<ul class="mm-list">'+main.map(k=>'<li class="m2"><i></i>'+NAMES[k]+'</li>').join("")+help.map(k=>'<li class="m1"><i></i>'+NAMES[k]+'</li>').join("")+'</ul></div>';
    paintBody(box, k => p.m[k]===2 ? 3 : p.m[k]===1 ? 1 : 0);
    if(!Juice.reduced()) box.querySelectorAll(".mm-c").forEach((c,i)=>c.animate([{opacity:0, transform:"translateY(6px)"},{opacity:1, transform:"none"}], {duration:260, delay:150+i*90, easing:"steps(4,end)", fill:"backwards"}));
    // a quiet balance hint, only when another pattern is due
    const d = due();
    if(d && d.ex && d.ex.id!==ex.id){
      const n = UI.h("div","mm-next",'<b>⚖ Next for balance:</b> '+escapeHTML(d.ex.name)); box.querySelector(".mm-txt").appendChild(n);
    }
    return box;
  }

  /* ---------- main page card ---------- */
  function renderCard(){
    const box = document.getElementById("h-balance"); if(!box) return;
    const st = stats();
    box.innerHTML = "";
    box.appendChild(UI.h("div","h-title","Balance"));
    if(!st.any){ box.appendChild(UI.h("p","h-empty","Log a few workouts and you'll see which muscles you've worked.")); return; }
    const vals = Object.values(st.mus), max = Math.max(1, ...vals);
    const lv = k => { const v = st.mus[k]; return !v ? 0 : v/max > .66 ? 3 : v/max > .33 ? 2 : 1; };
    const top = UI.h("div","bal-top");
    top.innerHTML = bodyHTML()+'<div class="bal-pats" role="list"></div>';
    box.appendChild(top);
    paintBody(top, lv);
    const pats = top.querySelector(".bal-pats");
    Object.entries(PATTERNS).forEach(([k, P])=>{
      const q = st.pat[k];
      const state_ = !q.exs.length ? "none" : q.ago==null ? "never" : q.ago>=DUE ? "due" : "ok";
      const right = state_==="none" ? "no exercise" : state_==="never" ? "not yet" : q.ago===0 ? "today" : q.ago+"d ago";
      const r = UI.h("div","bal-pat "+state_,'<span class="bal-dot"></span><b>'+P.name+'</b><span class="bal-ago">'+right+'</span>');
      r.setAttribute("role","listitem"); r.title = P.hint;
      r.setAttribute("aria-label", P.name+" ("+P.hint+"): "+right);
      pats.appendChild(r);
    });
    box.appendChild(UI.h("div","bal-legend",'<span><i class="l1"></i><i class="l2"></i><i class="l3"></i> worked in the last 14 days</span><span><i class="l0"></i> not yet</span>'));
    const d = due(st);
    if(d){
      const s = UI.h("div","bal-sug",'<span class="bal-ic">⚖</span><span>'+escapeHTML(d.text)+'</span>');
      const go = UI.h("button","pxbtn bal-go",'<span class="face">Log '+escapeHTML(d.ex.name)+'</span>'); go.type = "button";
      go.onclick = () => { Juice.sfx("select"); QL.open(); };
      s.appendChild(go); box.appendChild(s);
    } else box.appendChild(UI.h("div","bal-sug ok",'<span class="bal-ic">✓</span><span>Nicely balanced: every pattern you train was done this week.</span>'));
    const add = toAdd(st);
    const fut = UI.h("div","bal-add");
    if(add){
      fut.innerHTML = '<div class="bal-h">One to add later</div><p><b>'+escapeHTML(add.name)+'</b> · '+PATTERNS[add.pattern].name.toLowerCase()+'. '+escapeHTML(add.why)+'</p>'+
        '<p class="bal-small">With it, your '+(state.exercises.length+1)+' exercises cover all 6 movement patterns. No need for more.</p>';
      const b = UI.h("button","tag bal-addbtn","+ Add "+add.name); b.type = "button";
      b.onclick = () => { const ne = addExercise(add); Juice.sfx("yay"); Juice.haptic("success"); toast(ne.name+" added. Try it next workout!"); };
      fut.appendChild(b);
    } else fut.innerHTML = '<div class="bal-h">Exercises</div><p class="bal-small">Your exercises cover all 6 movement patterns. No new ones needed.</p>';
    box.appendChild(fut);
  }

  const _renderAll = renderAll;
  renderAll = function(){ _renderAll(); renderCard(); };
  // the body map is painted in theme colours: repaint when light / dark switches
  new MutationObserver(renderCard).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
  renderCard();
  return {NAMES, PATTERNS, profile, stats, due, toAdd, restPanel, renderCard, addExercise, bodyHTML, paintBody};
})();
