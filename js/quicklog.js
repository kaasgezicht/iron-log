"use strict";
/* =======================================================
   QUICK LOG
   + button → full-screen dialog → pick exercise → slide to
   the input screen. Flows A/B/C plug into renderFlow().
   See PLAN.md.
   ======================================================= */
const QL = (() => {
  const el = id => document.getElementById(id);
  const S = () => state.settings;

  /* ---------- settings defaults (saved automatically) ---------- */
  // Classic mode stays on until the quick-log flows can log sets (session 1 flips this default).
  const CLASSIC_DEFAULT = true;
  const classicOn = () => S().classic ?? CLASSIC_DEFAULT;
  const goal = () => S().weeklyGoal || 2;

  /* ---------- helpers about exercises & entries ---------- */
  const FLOW_LABEL = {weighted:"Weight × reps", bodyweight:"Bodyweight reps", timed:"Timed"};
  function flowOf(ex){
    if(ex.type==="reps") return ex.bw ? "bodyweight" : "weighted";
    return "timed";
  }
  function lastEntry(exId){
    let best = null;
    state.entries.forEach((e,i)=>{ if(e.ex===exId && (!best || e.date>=best.date)) best = e; });
    return best;
  }
  const kg = v => (Math.round(v*10)/10) + " kg";
  function describe(e, ex){
    if(!e) return null;
    const parts = [];
    if(ex.type==="reps"){
      const reps = ex.uni ? (e.repsL+"/"+e.repsR) : String(totalReps(e));
      if(flowOf(ex)==="weighted") parts.push((e.weight?kg(e.weight)+" × ":"")+reps);
      else parts.push(reps+" reps"+(e.weight?" +"+kg(e.weight):""));
    } else {
      parts.push(fmtTime(totalSec(e)));
      if(e.weight) parts.push(kg(e.weight));
      if(e.dist) parts.push(e.dist+" m");
    }
    return parts.join(" · ");
  }
  const setsToday = exId => state.entries.filter(e=>e.ex===exId && e.date===todayISO()).length;

  /* ---------- the week (Monday start) ---------- */
  function weekDays(){
    const d = new Date(todayISO()+"T12:00:00"), dow = (d.getDay()+6)%7;
    const mon = new Date(d); mon.setDate(d.getDate()-dow);
    const start = mon.toISOString().slice(0,10);
    const days = new Set(state.entries.filter(e=>e.date>=start && e.date<=todayISO()).map(e=>e.date));
    return days.size;
  }
  function pipsHTML(){
    const n = weekDays(), g = goal(); let h = "";
    for(let i=0;i<Math.max(g,n);i++) h += '<span class="pip'+(i<n ? (i>=g?" on extra":" on") : "")+'"></span>';
    return '<span class="pips">'+h+'</span>';
  }
  function weekText(){
    const n = weekDays(), g = goal();
    if(n===0) return "0 of "+g+" days this week";
    if(n<g) return n+" of "+g+" days this week";
    if(n===g) return "Weekly goal done! "+n+" of "+g;
    return n+" days this week. Bonus!";
  }
  function renderWeek(){ el("ql-week").innerHTML = pipsHTML() + "<span>"+weekText()+"</span>"; }

  function bubbleText(){
    const n = weekDays(), g = goal(), today = state.entries.some(e=>e.date===todayISO());
    if(today) return "Back for more? Love it.";
    if(n===0) return "New week, fresh start. Let's go!";
    if(n<g) return "Day "+(n+1)+" of "+g+" this week. You've got this!";
    return "Goal already done. Extra credit!";
  }

  /* ---------- open / close the dialog ---------- */
  const dlg = () => el("ql");
  let isOpen = false, onInput = false, current = null, busy = false;
  let pickMascot = null, heroMascot = null, closeAnim = null, swipeFrom = null;

  function origin(){
    const r = el("ql-plus").getBoundingClientRect();
    const x = Math.min(innerWidth, Math.max(0, r.left + r.width/2));
    const y = Math.min(innerHeight, Math.max(0, r.top + r.height/2));
    return {x, y, R: Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y)) + 20};
  }

  function open(){
    if(isOpen) return;
    isOpen = true; onInput = false; current = null;
    Juice.sfx("open"); Juice.haptic("pick");
    renderPicker();
    setTrack(0, false); activePanel("pick");
    const d = dlg(); if(closeAnim){ closeAnim.cancel(); closeAnim = null; } d.hidden = false;
    document.documentElement.style.overflow = "hidden";
    history.pushState({ql:1}, "");
    const o = origin();
    Juice.anim(d, [{clipPath:`circle(0px at ${o.x}px ${o.y}px)`},{clipPath:`circle(${o.R}px at ${o.x}px ${o.y}px)`}], "soft");
    // staggered card entrance
    [...el("ql-grid").children].forEach((c,i)=>{
      Juice.anim(c, [{opacity:0, transform:"translateY(18px) scale(.9)"},{opacity:1, transform:"none"}], "bouncy",
        {delay: 90 + i*40, fill:"backwards"});
    });
    const bub = el("ql-bubble");
    Juice.anim(bub, [{opacity:0, transform:"scale(.6)"},{opacity:1, transform:"none"}], "bouncy", {delay:220, fill:"backwards"});
    pickMascot = pickMascot || Pixel.mascot(el("ql-mascot"), {still: !Juice.fx().idle});
    pickMascot.still = !Juice.fx().idle;
    pickMascot.play("wave", {once:true, loops:2});
    setTimeout(()=>el("ql-x").focus({preventScroll:true}), 50);
  }

  function close(){
    if(!isOpen) return;
    isOpen = false; onInput = false;
    Juice.sfx("close"); Juice.haptic("tap");
    const d = dlg(), o = origin();
    const a = closeAnim = Juice.anim(d, [{clipPath:`circle(${o.R}px at ${o.x}px ${o.y}px)`},{clipPath:`circle(0px at ${o.x}px ${o.y}px)`}], "snappy", {fill:"forwards"});
    a.finished.catch(()=>{}).then(()=>{ if(!isOpen && closeAnim===a){ d.hidden = true; a.cancel(); closeAnim = null; } });
    document.documentElement.style.overflow = "";
    renderWeek();
    el("ql-plus").focus({preventScroll:true});
  }

  /* All closing/back actions go through history, so the phone's back gesture works too. */
  let depth = 0;
  function requestClose(){ if(depth>0) history.go(-depth); else close(); }
  function requestBack(){ if(onInput) history.back(); }
  addEventListener("popstate", ev=>{
    const lvl = (ev.state && ev.state.ql) || 0;
    depth = lvl;
    if(lvl < 1){ close(); return; }
    if(lvl < 2 && onInput){ slideBack(swipeFrom); swipeFrom = null; }
  });

  /* ---------- picker ---------- */
  function renderPicker(){
    el("ql-bubble").textContent = bubbleText();
    const grid = el("ql-grid"); grid.innerHTML = "";
    state.exercises.forEach(ex=>{
      const last = lastEntry(ex.id), today = setsToday(ex.id);
      const b = document.createElement("button");
      b.className = "pxbtn ql-card"; b.type = "button";
      b.style.setProperty("--c", ex.color);
      b.setAttribute("aria-label", ex.name + (today ? ", "+today+" sets today" : ""));
      b.innerHTML = '<span class="face"><span class="stripe"></span>'+
        '<canvas class="px" aria-hidden="true"></canvas>'+
        '<span class="nm">'+escapeHTML(ex.name)+'</span>'+
        (last ? '<span class="last">'+escapeHTML(describe(last, ex))+'</span>' : '<span class="last new">New!</span>')+
        (today ? '<span class="done">✓ '+today+'</span>' : '')+
        '</span>';
      Pixel.drawIcon(b.querySelector("canvas"), ex);
      b.onclick = () => pick(ex, b);
      grid.appendChild(b);
    });
  }

  function activePanel(which){
    const pick = el("ql-pick"), inp = el("ql-input");
    pick.inert = which!=="pick"; inp.inert = which!=="input";
    pick.setAttribute("aria-hidden", which!=="pick"); inp.setAttribute("aria-hidden", which!=="input");
  }

  /* ---------- slide between panels ---------- */
  let trackX = 0; // 0 = picker, 1 = input
  function setTrack(pos, animate, fromPx){
    const t = el("ql-track"), to = `translateX(${-pos*50}%)`;
    trackX = pos;
    if(!animate){ t.style.transform = to; return Promise.resolve(); }
    const from = fromPx!=null ? `translateX(${fromPx}px)` : `translateX(${-(1-pos)*50}%)`;
    t.style.transform = to; t.classList.add("moving");
    const a = Juice.anim(t, [{transform:from},{transform:to}], "snappy");
    return a.finished.catch(()=>{}).then(()=>t.classList.remove("moving"));
  }

  function pick(ex, card){
    if(busy || onInput) return;
    busy = true; current = ex;
    Juice.sfx("pick"); Juice.haptic("select");
    card.classList.add("down");
    renderInput(ex);
    const src = card.querySelector("canvas");
    setTimeout(()=>{
      card.classList.remove("down");
      onInput = true;
      history.pushState({ql:2}, ""); depth = 2;
      activePanel("input");
      el("ql-input").scrollTop = 0;
      flySprite(src, el("ql-inicon"));
      setTrack(1, true).then(()=>{ busy = false; });
      if(pickMascot) pickMascot.play("cheer", {once:true});
    }, 90);
  }

  function slideBack(fromPx){
    if(!onInput) return;
    onInput = false;
    Juice.sfx("back"); Juice.haptic("tap");
    activePanel("pick");
    renderPicker();
    setTrack(0, true, fromPx);
  }

  /* Shared-element flight: the card's sprite flies into the input header. */
  function flySprite(src, dst){
    const r0 = src.getBoundingClientRect(), r1 = dst.getBoundingClientRect();
    // the input panel sits one screen to the right until the slide ends
    const dx = (r1.left - innerWidth) - r0.left, dy = r1.top - r0.top;
    if(Juice.reduced() || !r0.width){ return; }
    const c = document.createElement("canvas");
    c.width = src.width; c.height = src.height; c.getContext("2d").drawImage(src,0,0);
    c.className = "px ql-fly";
    Object.assign(c.style, {left:r0.left+"px", top:r0.top+"px", width:r0.width+"px", height:r0.height+"px"});
    document.body.appendChild(c);
    dst.style.visibility = "hidden";
    const s = r1.width / r0.width;
    const a = Juice.anim(c, [
      {transform:"translate(0,0) scale(1)"},
      {transform:`translate(${dx}px, ${dy}px) scale(${s})`}
    ], "snappy", {fill:"forwards"});
    // a little hop on the way: a second animation on top of the first
    c.animate([{translate:"0 0"},{translate:"0 -22px"},{translate:"0 0"}], {duration:320, easing:"ease-out", composite:"add"});
    a.finished.catch(()=>{}).then(()=>{ dst.style.visibility = ""; c.remove();
      Juice.anim(dst, [{transform:"scale(1.25)"},{transform:"scale(1)"}], "bouncy"); });
  }

  /* ---------- input panel ---------- */
  function renderInput(ex){
    Pixel.drawIcon(el("ql-inicon"), ex);
    el("ql-inname").textContent = ex.name;
    const flow = flowOf(ex);
    el("ql-inkind").textContent = FLOW_LABEL[flow] + (ex.uni ? " · left & right" : "");
    renderFlow(flow, ex, el("ql-inbody"));
  }

  // Flows A/B/C replace this in sessions 1-3. For now: a friendly placeholder.
  function renderFlow(flow, ex, body){
    const last = lastEntry(ex.id);
    body.innerHTML =
      '<canvas class="px big" id="ql-inmascot" aria-hidden="true"></canvas>'+
      '<div class="ql-soon"><b>'+FLOW_LABEL[flow]+'</b><br>'+
      'The fun input screen for this one is being built next. '+
      (last ? 'Last time: <b>'+escapeHTML(describe(last, ex))+'</b>.' : 'This will be your first set!')+
      '</div>'+
      '<button class="pxbtn ql-wide primary" id="ql-useclassic"><span class="face">Log with the classic form</span></button>';
    const m = Pixel.mascot(el("ql-inmascot"), {still: !Juice.fx().idle});
    setTimeout(()=>m.play("cheer", {once:true}), 300);
    el("ql-useclassic").onclick = () => {
      Juice.press(el("ql-useclassic"), "select", "select");
      selected = ex.id;
      S().classic = true; save(true); applyClassic();
      renderForm();
      requestClose();
      setTimeout(()=>{ const f = el("classic"); f.scrollIntoView({behavior: Juice.reduced()?"auto":"smooth", block:"start"});
        const first = document.querySelector("#fields input"); if(first) first.focus({preventScroll:true}); }, 380);
    };
  }

  /* ---------- swipe right on the input panel to go back ---------- */
  function swipe(){
    const p = el("ql-input"), t = el("ql-track");
    let x0=0, y0=0, t0=0, dx=0, active=false, decided=false, id=null;
    p.addEventListener("pointerdown", ev=>{
      if(!onInput || busy || ev.target.closest("input,textarea,select,[data-noswipe]")) return;
      x0 = ev.clientX; y0 = ev.clientY; t0 = performance.now(); dx = 0; active = true; decided = false; id = ev.pointerId;
    });
    p.addEventListener("pointermove", ev=>{
      if(!active || ev.pointerId!==id) return;
      const mx = ev.clientX - x0, my = ev.clientY - y0;
      if(!decided){
        if(Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        decided = true;
        if(mx <= 0 || Math.abs(my) > Math.abs(mx)){ active = false; return; }
        p.setPointerCapture(id); t.classList.add("moving");
      }
      dx = Math.max(0, mx);
      t.style.transform = `translateX(${-innerWidth + dx*0.9}px)`;
    });
    const end = ev=>{
      if(!active || ev.pointerId!==id) return;
      active = false;
      if(!decided) return;
      const v = dx / Math.max(1, performance.now()-t0);
      const from = -innerWidth + dx*0.9;
      if(dx > innerWidth*0.28 || v > 0.6){ swipeFrom = from; history.back(); }
      else { t.style.transform = "translateX(-50%)"; Juice.anim(t,[{transform:`translateX(${from}px)`},{transform:"translateX(-50%)"}],"snappy").finished.catch(()=>{}).then(()=>t.classList.remove("moving")); }
    };
    p.addEventListener("pointerup", end);
    p.addEventListener("pointercancel", end);
  }

  /* ---------- first-run hello ---------- */
  function hello(){
    const h = el("ql-hello"); h.hidden = false;
    document.documentElement.style.overflow = "hidden";
    let choice = 2;
    const box = el("hello-goals"); box.innerHTML = "";
    for(let i=1;i<=5;i++){
      const b = document.createElement("button");
      b.className = "pxbtn"; b.type = "button";
      b.setAttribute("aria-pressed", i===choice);
      b.setAttribute("aria-label", i+" day"+(i>1?"s":"")+" a week");
      b.innerHTML = '<span class="face">'+i+'</span>';
      b.onclick = () => { choice = i; [...box.children].forEach((c,j)=>c.setAttribute("aria-pressed", j+1===i));
        Juice.press(b, "select", "select"); };
      box.appendChild(b);
    }
    const m = Pixel.mascot(el("hello-mascot"));
    m.play("wave", {once:true, loops:3});
    [...h.children].forEach((c,i)=>Juice.anim(c,[{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"none"}],"bouncy",{delay:80+i*70,fill:"backwards"}));
    el("hello-go").onclick = () => {
      S().weeklyGoal = choice; save(true);
      Juice.sfx("yay"); Juice.haptic("success");
      const r = el("hello-go").getBoundingClientRect();
      Juice.confetti(r.left + r.width/2, r.top, ["#5B8CFF","#FF5A5F","#FFD23F","#3DDC97","#FFFFFF"], 48);
      m.play("cheer", {once:true, loops:2});
      renderWeek(); syncPrefs();
      setTimeout(()=>{
        Juice.anim(h, [{opacity:1, transform:"none"},{opacity:0, transform:"translateY(-30px)"}], "snappy", {fill:"forwards"})
          .finished.catch(()=>{}).then(()=>{ h.hidden = true; document.documentElement.style.overflow = ""; el("ql-plus").focus({preventScroll:true}); });
      }, Juice.reduced() ? 0 : 900);
    };
  }

  /* ---------- settings sheet ---------- */
  function applyClassic(){ el("classic").classList.toggle("hidden", !classicOn()); }
  function applyIdle(){
    const on = Juice.fx().idle && !Juice.reduced();
    el("ql-plus").classList.toggle("breathe", on);
    if(heroMascot) heroMascot.still = !on;
    if(pickMascot) pickMascot.still = !on;
  }
  function syncPrefs(){
    const fx = Juice.fx();
    el("p-goal").textContent = goal();
    el("p-sound").checked = !!S().sound;
    el("p-haptics").checked = fx.haptics;
    el("p-confetti").checked = fx.confetti;
    el("p-shake").checked = fx.shake;
    el("p-idle").checked = fx.idle;
    el("p-classic").checked = classicOn();
  }
  function bindPrefs(){
    const sheet = el("prefs");
    el("openprefs").onclick = () => { syncPrefs(); sheet.classList.add("open"); };
    el("closeprefs").onclick = () => sheet.classList.remove("open");
    sheet.onclick = ev => { if(ev.target===sheet) sheet.classList.remove("open"); };
    const setGoal = d => { S().weeklyGoal = Math.max(1, Math.min(7, goal()+d)); save(true); syncPrefs(); renderWeek(); Juice.sfx("tap"); Juice.haptic("tap"); };
    el("p-goal-dn").onclick = () => setGoal(-1);
    el("p-goal-up").onclick = () => setGoal(1);
    el("p-sound").onchange = e => { S().sound = e.target.checked; save(true); const c = el("cd-sound"); if(c) c.checked = S().sound; if(S().sound) Juice.sfx("select"); };
    ["haptics","confetti","shake","idle"].forEach(k=>{
      el("p-"+k).onchange = e => { Juice.fx()[k] = e.target.checked; save(true);
        if(k==="haptics" && e.target.checked) Juice.haptic("select");
        if(k==="confetti" && e.target.checked){ const r = e.target.getBoundingClientRect(); Juice.confetti(r.left+r.width/2, r.top, null, 20); }
        if(k==="shake" && e.target.checked){ Juice.shake(sheet.firstElementChild); }
        if(k==="idle") applyIdle(); };
    });
    el("p-classic").onchange = e => { S().classic = e.target.checked; save(true); applyClassic(); };
  }

  /* ---------- init ---------- */
  function init(){
    Juice.fx(); // fill effect defaults into settings
    renderWeek(); applyClassic(); bindPrefs(); syncPrefs();
    heroMascot = Pixel.mascot(el("ql-heromascot"), {still: !Juice.fx().idle});
    applyIdle();
    el("ql-plus").onclick = open;
    el("ql-x").onclick = requestClose;
    el("ql-back").onclick = requestBack;
    swipe();
    document.addEventListener("keydown", ev=>{
      if(isOpen && ev.code==="Space" && !/BUTTON|INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ ev.stopImmediatePropagation(); return; }
      if(ev.key==="Escape"){
        if(isOpen){ ev.stopImmediatePropagation(); requestClose(); }
        el("prefs").classList.remove("open");
      }
    }, true);
    // keep the week pips fresh whenever the app re-renders (e.g. after logging in classic mode)
    const _renderAll = renderAll;
    renderAll = function(){ _renderAll(); renderWeek(); };
    // pressing the + also shows the phone keyboard focus ring; make the hero button feel physical on touch
    el("ql-plus").addEventListener("pointerdown", ()=>Juice.sfx("press"));
    if(history.state && history.state.ql) history.replaceState(null, ""); // reloaded while open
    if(!S().weeklyGoal) hello();
  }
  init();

  return {open, close, renderWeek, flowOf, lastEntry, describe, FLOW_LABEL};
})();
