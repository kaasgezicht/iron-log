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
  // Classic mode (the original form + timers) is off by default; it stays a toggle in Settings.
  const CLASSIC_DEFAULT = false;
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
  function weekText(){
    const n = weekDays(), g = goal();
    if(n===0) return "0 of "+g+" days this week";
    if(n<g) return n+" of "+g+" days this week";
    if(n===g) return "Weekly goal done! "+n+" of "+g;
    return n+" days this week. Bonus!";
  }
  function renderWeek(after){
    // live = the main page is visible, so new days animate in (after the dialog's close animation)
    WeekGrid.render(el("ql-week"), {live: !isOpen, wait: after||0, cheer: weekCheer});
    Streak.render(el("ql-streak"));
    Reminders.sync();
  }
  function weekCheer(){
    if(heroMascot) heroMascot.play("cheer", {once:true, loops:3});
    const k = Coach.mascot(), L = Chatter.L[k], bub = el("hero-say");
    if(L && bub){
      const t = L.ctx.week[1];
      Coach.say(bub, S().vikingSwears===false ? Coach.censor(t) : t, "steady");
      clearTimeout(bub._hide); bub._hide = setTimeout(()=>{ bub.hidden = true; }, 5200);
    }
  }

  function bubbleText(){
    const n = weekDays(), g = goal(), today = state.entries.some(e=>e.date===todayISO());
    const md = Coach.mode(Sessions.open());
    if(md==="gentle") return Coach.line("pick", "gentle");     // no goals or streak talk on a hard day
    if(today) return "Back for more? Love it.";
    if(md==="up" && Math.random()<.5) return Coach.line("pick", "up");
    const bal = typeof Muscles!=="undefined" ? Muscles.due() : null;
    if(bal && Math.random()<.6) return "⚖ "+bal.text;
    const st = Streak.compute();
    if(st.status==="due") return "Streak day! "+(Streak.today().gentle ? "Any set" : "5 reps")+" today keeps your "+st.current+"-week streak.";
    if(n===0) return "New week, fresh start. Let's go!";
    if(n<g) return "Day "+(n+1)+" of "+g+" this week. You've got this!";
    return "Goal already done. Extra credit!";
  }

  /* ---------- the dialog: four panels on one sliding track ----------
     mood (check-in) · pick · input · finish (check-out)  */
  const VIEWS = ["mood","pick","input","finish"];
  const PANEL = {mood:"ql-mood", pick:"ql-pick", input:"ql-input", finish:"ql-finish"};
  const dlg = () => el("ql");
  let isOpen = false, view = null, current = null, busy = false, thenStart = false;
  let pickMascot = null, heroMascot = null, closeAnim = null, swipeFrom = null, prefCast = null;

  function origin(){
    const r = el("ql-plus").getBoundingClientRect();
    const x = Math.min(innerWidth, Math.max(0, r.left + r.width/2));
    const y = Math.min(innerHeight, Math.max(0, r.top + r.height/2));
    return {x, y, R: Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y)) + 20};
  }

  /* --- sessions --- */
  const session = () => { const s = Sessions.open(); return s && !Sessions.isStale(s) ? s : null; };
  const needAfter = () => { const s = Sessions.open(); return !!(s && Sessions.setsOf(s).length && s.after==null); };
  function ensureSession(){ return session() || Sessions.start(null); }

  function activePanel(v){
    VIEWS.forEach(k=>{ const p = el(PANEL[k]); p.inert = k!==v; p.setAttribute("aria-hidden", k!==v); });
  }
  function setTrack(v, animate, fromPx){
    const t = el("ql-track"), i = VIEWS.indexOf(v), to = `translateX(${-i*25}%)`;
    const prevI = VIEWS.indexOf(view);
    view = v; activePanel(v);
    if(!animate || prevI<0){ t.style.transform = to; return Promise.resolve(); }
    const from = fromPx!=null ? `translateX(${fromPx}px)` : `translateX(${-prevI*25}%)`;
    t.style.transform = to; t.classList.add("moving");
    const a = Juice.anim(t, [{transform:from},{transform:to}], "snappy");
    return a.finished.catch(()=>{}).then(()=>t.classList.remove("moving"));
  }

  function open(opts={}){
    if(isOpen) return;
    isOpen = true; current = null; thenStart = false;
    if(!opts.auto){ Juice.sfx("open"); Juice.haptic("pick"); }
    const d = dlg(); if(closeAnim){ closeAnim.cancel(); closeAnim = null; } d.hidden = false;
    document.documentElement.style.overflow = "hidden";
    history.pushState({v:"pick", d:1}, "");
    view = null;
    // where do we start?
    const stale = Sessions.stalePending();
    if(stale){ renderFinish(stale, true); setTrack("finish", false); thenStart = !opts.auto; }
    else if(session()){ renderPicker(); setTrack("pick", false); introPicker(); }
    else { renderMood(); setTrack("mood", false); }
    const o = origin();
    if(opts.auto) Juice.anim(d, [{opacity:0, transform:"scale(1.04)"},{opacity:1, transform:"none"}], "soft");
    else Juice.anim(d, [{clipPath:`circle(0px at ${o.x}px ${o.y}px)`},{clipPath:`circle(${o.R}px at ${o.x}px ${o.y}px)`}], "soft");
    setTimeout(()=>el("ql-x").focus({preventScroll:true}), 50);
  }

  function close(){
    if(!isOpen) return;
    isOpen = false;
    Juice.sfx("close"); Juice.haptic("tap");
    Juice.level("steady");
    const d = dlg(), o = origin();
    const a = closeAnim = Juice.anim(d, [{clipPath:`circle(${o.R}px at ${o.x}px ${o.y}px)`},{clipPath:`circle(0px at ${o.x}px ${o.y}px)`}], "snappy", {fill:"forwards"});
    a.finished.catch(()=>{}).then(()=>{ if(!isOpen && closeAnim===a){ d.hidden = true; a.cancel(); closeAnim = null; } });
    document.documentElement.style.overflow = "";
    renderWeek(360);
    if(typeof SetLog!=="undefined") setTimeout(SetLog.render, 360);
    el("ql-plus").focus({preventScroll:true});
  }

  /* All navigation goes through history, so the phone's back gesture works too.
     Entries: {v: view to show, d: how many entries we pushed}. */
  const depth = () => (history.state && history.state.d) || 0;
  function requestClose(){
    if(needAfter() && view!=="finish"){ goFinish(); return; }   // ask how they feel before leaving
    const d = depth(); if(d>0) history.go(-d); else close();
  }
  function requestBack(){ history.back(); }
  addEventListener("popstate", ev=>{
    if(!isOpen) return;
    const st = ev.state;
    if(!st || !st.v){
      if(needAfter() && view!=="finish"){ history.pushState({v:"finish", d:1}, ""); goFinish(true); return; }
      close(); return;
    }
    if(st.v==="pick" && (view==="input" || view==="finish")){ backToPicker(swipeFrom); swipeFrom = null; }
  });

  /* ---------- mood check-in (start) ---------- */
  function renderMood(){
    const body = el("ql-moodbody"); body.innerHTML = "";
    const cv = UI.h("canvas","px big"); cv.setAttribute("aria-hidden","true");
    const q = UI.h("div","ql-title center","How are you feeling<br>mentally right now?");
    const sub = UI.h("div","ql-sub center","1 = really rough · 10 = amazing. No wrong answers.");
    const lbl = UI.h("div","mood-lbl","&nbsp;");
    const reply = UI.h("div","mood-reply"); reply.setAttribute("aria-live","polite");
    let replyMode = null;
    const go = UI.h("button","pxbtn ql-wide primary",'<span class="face">Let\'s train →</span>'); go.disabled = true;
    const skip = UI.h("button","linkbtn","Skip for today");
    const m = Pixel.mascot(cv, {still: !Juice.fx().idle});
    m.play("wave", {once:true, loops:2});
    const pk = Mood.picker({onPick:v=>{
      lbl.textContent = Mood.LABELS[v]; lbl.style.color = Mood.COLORS[v-1];
      m.face = Mood.face(v); m.redraw();
      if(v>=8) m.play("cheer", {once:true});
      // a short reply that matches the mood band (only when the band changes, so it doesn't flicker)
      const md = Coach.modeOf(v);
      if(md!==replyMode){ replyMode = md; Coach.say(reply, Coach.line("checkin", md), md); }
      go.disabled = false;
    }});
    go.onclick = () => { Sessions.start(pk.get()); Juice.press(go, "select", "success"); toPicker(); };
    skip.onclick = () => { Sessions.start(null); Juice.sfx("tap"); toPicker(); };
    body.append(cv, q, sub, pk.el, lbl, reply, go, skip);
    // back after a week or more: a warm welcome before anything else
    const last = Streak.compute().last;
    if(last && (new Date(todayISO()+"T12:00:00") - new Date(last+"T12:00:00"))/864e5 >= 7)
      setTimeout(()=>Coach.say(reply, Coach.line("comeback", "steady"), "steady"), 500);
    [...body.children].forEach((c,i)=>Juice.anim(c,[{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"none"}],"bouncy",{delay:120+i*45,fill:"backwards"}));
  }
  function toPicker(){
    renderPicker();
    setTrack("pick", true);
    introPicker();
  }

  /* ---------- picker ---------- */
  function introPicker(){
    [...el("ql-grid").children].forEach((c,i)=>{
      Juice.anim(c, [{opacity:0, transform:"translateY(18px) scale(.9)"},{opacity:1, transform:"none"}], "bouncy",
        {delay: 90 + i*40, fill:"backwards"});
    });
    Juice.anim(el("ql-bubble"), [{opacity:0, transform:"scale(.6)"},{opacity:1, transform:"none"}], "bouncy", {delay:220, fill:"backwards"});
    if(!pickMascot){ pickMascot = Pixel.mascot(el("ql-mascot"), {still: !Juice.fx().idle}); Chatter.attach(pickMascot, {bubble: el("ql-bubble")}); }
    pickMascot.still = !Juice.fx().idle;
    pickMascot.play("wave", {once:true, loops:2});
  }
  function renderPicker(){
    el("ql-bubble").textContent = bubbleText();
    const grid = el("ql-grid"); grid.innerHTML = "";
    const bal = typeof Muscles!=="undefined" ? Muscles.due() : null;
    state.exercises.forEach(ex=>{
      const last = lastEntry(ex.id), today = setsToday(ex.id);
      const isDue = bal && bal.ex && bal.ex.id===ex.id && !today;
      const b = document.createElement("button");
      b.className = "pxbtn ql-card"; b.type = "button";
      b.style.setProperty("--c", ex.color);
      b.setAttribute("aria-label", ex.name + (today ? ", "+today+" sets today" : "") + (isDue ? ", due for balance" : ""));
      b.innerHTML = '<span class="face"><span class="stripe"></span>'+
        '<canvas class="px" aria-hidden="true"></canvas>'+
        '<span class="nm">'+escapeHTML(ex.name)+'</span>'+
        (last ? '<span class="last">'+escapeHTML(describe(last, ex))+'</span>' : '<span class="last new">New!</span>')+
        (today ? '<span class="done">✓ '+today+'</span>' : '')+
        (isDue ? '<span class="due" title="'+escapeHTML(bal.text)+'">⚖ due</span>' : '')+
        '</span>';
      Pixel.drawIcon(b.querySelector("canvas"), ex);
      b.onclick = () => pick(ex, b);
      grid.appendChild(b);
    });
    // the day after training: which two exercises fit today (js/plan.js)
    const old = el("ql-pick").querySelector(".pl-card"); if(old) old.remove();
    const adv = typeof Plan!=="undefined" ? Plan.card(ex => { const c = [...grid.children][state.exercises.indexOf(ex)]; if(c) pick(ex, c); }) : null;
    if(adv) grid.before(adv);
    const fin = el("ql-pickfinish");
    fin.hidden = !needAfter();
  }

  function pick(ex, card){
    if(busy || view!=="pick") return;
    busy = true; current = ex;
    Juice.sfx("pick"); Juice.haptic("select");
    card.classList.add("down");
    renderInput(ex);
    const src = card.querySelector("canvas");
    setTimeout(()=>{
      card.classList.remove("down");
      history.pushState({v:"input", d:depth()+1}, "");
      el("ql-input").scrollTop = 0;
      flySprite(src, el("ql-inicon"));
      setTrack("input", true).then(()=>{ busy = false; });
      if(pickMascot) pickMascot.play("cheer", {once:true});
    }, 90);
  }

  function backToPicker(fromPx){
    Juice.sfx("back"); Juice.haptic("tap");
    renderPicker();
    setTrack("pick", true, fromPx);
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
    c.animate([{translate:"0 0"},{translate:"0 -22px"},{translate:"0 0"}], {duration:320, easing:"ease-out", composite:"add"});
    a.finished.catch(()=>{}).then(()=>{ dst.style.visibility = ""; c.remove();
      Juice.anim(dst, [{transform:"scale(1.25)"},{transform:"scale(1)"}], "bouncy"); });
  }

  /* ---------- input panel ---------- */
  const flowCtx = {
    session: () => session(),
    ensureSession,
    goPicker: () => history.back(),
    goFinish: () => goFinish(),
    scrollTop: () => { const p = el("ql-input"); if(p.scrollTop > 40) p.scrollTo({top:0, behavior: Juice.reduced()?"auto":"smooth"}); },
  };
  function renderInput(ex){
    Pixel.drawIcon(el("ql-inicon"), ex);
    el("ql-inname").textContent = ex.name;
    const flow = flowOf(ex);
    el("ql-inkind").textContent = FLOW_LABEL[flow] + (ex.uni ? " · left & right" : "");
    const body = el("ql-inbody");
    if(window.Flows && Flows[flow]) Flows[flow].render(ex, body, flowCtx);
    else placeholder(flow, ex, body);
  }

  // Flows B/C arrive in sessions 2-3. Until then: a friendly route to the classic form.
  function placeholder(flow, ex, body){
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
      const d = depth(); if(d>0) history.go(-d); else close();
      setTimeout(()=>{ const f = el("classic"); f.scrollIntoView({behavior: Juice.reduced()?"auto":"smooth", block:"start"});
        const first = document.querySelector("#fields input"); if(first) first.focus({preventScroll:true}); }, 380);
    };
  }

  /* ---------- finish: summary + mood check-out ---------- */
  function goFinish(fromPop){
    const s = Sessions.open(); if(!s) { close(); return; }
    renderFinish(s, false);
    if(!fromPop){
      if(view==="input") history.replaceState({v:"finish", d:depth()}, "");
      else history.pushState({v:"finish", d:depth()+1}, "");
    }
    setTrack("finish", true);
  }
  function summary(s){
    const by = {};
    Sessions.setsOf(s).forEach(e=>{ (by[e.ex] = by[e.ex] || []).push(e); });
    return Object.keys(by).map(id=>{
      const ex = byId(id) || {name:"Exercise", color:"#888"}, sets = by[id];
      const reps = sets.reduce((a,e)=>a+totalReps(e),0), sec = sets.reduce((a,e)=>a+totalSec(e),0);
      const kgMoved = sets.reduce((a,e)=>a+(e.weight||0)*(totalReps(e)||0),0);
      const bits = [sets.length+" set"+(sets.length>1?"s":"")];
      if(reps) bits.push(reps+" reps"); if(sec) bits.push(fmtTime(sec)); if(kgMoved) bits.push(Math.round(kgMoved)+" kg moved");
      return '<li><span class="dot" style="background:'+ex.color+'"></span><b>'+escapeHTML(ex.name)+'</b><span>'+bits.join(" · ")+'</span></li>';
    }).join("");
  }
  function renderFinish(s, stale){
    const body = el("ql-finbody"); body.innerHTML = "";
    el("ql-finback").hidden = stale;
    const cv = UI.h("canvas","px big"); cv.setAttribute("aria-hidden","true");
    const m = Pixel.mascot(cv, {still: !Juice.fx().idle});
    m.play("cheer", {once:true, loops:2});
    const title = UI.h("div","ql-title center", stale ? "Earlier workout" : "Workout done!");
    if(!stale) title.insertAdjacentHTML("beforeend", '<div class="ql-sub fin-lead">'+escapeHTML(Coach.line("finishLead", Coach.mode(s)))+'</div>');
    const list = UI.h("ul","fin-list", summary(s));
    const st = Streak.compute(), streak = UI.h("div","ql-streak fin-streak");
    if(st.status==="done" || Streak.today().counted) Streak.render(streak); else streak.hidden = true;
    const q = UI.h("div","ql-sub center fin-q", stale ? "You trained earlier. How are you feeling mentally now?" : "How are you feeling mentally now?");
    const before = UI.h("div","fin-before", s.before!=null ? "Before: <b>"+s.before+"</b> · "+Mood.LABELS[s.before] : "");
    const lbl = UI.h("div","mood-lbl","&nbsp;");
    const saveB = UI.h("button","pxbtn ql-wide primary",'<span class="face">Save</span>'); saveB.disabled = true;
    const skip = UI.h("button","linkbtn","Skip");
    const pk = Mood.picker({onPick:v=>{ lbl.textContent = Mood.LABELS[v]; lbl.style.color = Mood.COLORS[v-1];
      m.face = Mood.face(v); m.redraw(); saveB.disabled = false; }});
    saveB.onclick = () => { Sessions.finish(s, pk.get()); result(s, body, m); };
    skip.onclick = () => { Sessions.finish(s, null); Juice.sfx("tap"); if(thenStart){ Motiv.award(s, Motiv.sessionPRs(s)); after(); } else card(s, body); };
    body.append(cv, title, list, streak, q, before, pk.el, lbl, saveB, skip);
    [...body.children].forEach((c,i)=>Juice.anim(c,[{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"none"}],"bouncy",{delay:120+i*40,fill:"backwards"}));
  }
  function result(s, body, m){
    const up = s.before!=null && s.after > s.before;
    Juice.sfx(up ? "yay" : "ready"); Juice.haptic("success");
    m.face = null; m.play("cheer", {once:true, loops: up ? 3 : 1});
    const r = UI.h("div","fin-result");
    r.innerHTML = (s.before!=null ? '<div class="fin-arrow"><span style="color:'+Mood.COLORS[s.before-1]+'">'+s.before+'</span> → <span style="color:'+Mood.COLORS[s.after-1]+'">'+s.after+'</span></div>'
                                  : '<div class="fin-arrow"><span style="color:'+Mood.COLORS[s.after-1]+'">'+s.after+'</span></div>')+
      '<p>'+escapeHTML(Coach.finish(s))+'</p>';
    const nice = UI.h("button","pxbtn ql-wide primary",'<span class="face">'+(thenStart ? "Start today's workout →" : "Continue →")+'</span>');
    nice.onclick = () => { Juice.press(nice, "select", "select");
      if(thenStart){ Motiv.award(s, Motiv.sessionPRs(s)); after(); } else card(s, body); };
    r.appendChild(nice);
    if(Coach.needsHelpCard()) r.appendChild(Coach.helpCard());
    // swap the question for the result
    [...body.children].slice(4).forEach(c=>c.remove());
    body.appendChild(r);
    Juice.anim(r, [{opacity:0, transform:"scale(.8)"},{opacity:1, transform:"none"}], "bouncy");
    if(up){ const b = r.querySelector(".fin-arrow").getBoundingClientRect(); Juice.confetti(b.left+b.width/2, b.top+10, null, 44); }
    renderWeek();
  }
  /* ---------- the session card (frame 7): what you did, the week, totals, records, stickers ---------- */
  function card(s, body){
    const md = Coach.mode(s);
    const prs = Motiv.sessionPRs(s), fresh = Motiv.award(s, prs), sg = Motiv.suggestion(s);
    body.innerHTML = "";
    const cv = UI.h("canvas","px big"); cv.setAttribute("aria-hidden","true");
    const m = Pixel.mascot(cv, {still: !Juice.fx().idle});
    m.play("cheer", {once:true, loops:3});
    const c = UI.h("div","scard");
    c.appendChild(UI.h("div","sc-title","★ Session done ★"));
    c.appendChild(UI.h("ul","fin-list", summary(s)));
    const wk = UI.h("div","sc-week"); WeekGrid.mini(wk); c.appendChild(wk);
    c.appendChild(UI.h("div","sc-weektxt", weekText()));
    const st = Streak.compute();
    if(st.current >= 1){ const sk = UI.h("div","ql-streak"); Streak.render(sk); c.appendChild(sk); }
    // lifetime total: kg if you lift, otherwise reps or time; it only ever grows
    const T = Motiv.totals();
    const pick = T.kg ? ["Total moved ever", T.kg, Motiv.fmtKg, "kg"] : T.reps ? ["Total reps ever", T.reps, v=>Math.round(v).toLocaleString("en-US"), "reps"] : ["Total time ever", T.sec, Motiv.fmtLong, "sec"];
    const tot = UI.h("div","sc-total"), n = UI.h("b"), cmp = Motiv.compare(pick[3], pick[1]);
    tot.append(UI.h("span", null, pick[0]), n);
    if(cmp) tot.appendChild(UI.h("small", null, cmp.emoji+" ≈ "+escapeHTML(cmp.text)));
    c.appendChild(tot); Motiv.countUp(n, pick[1], pick[2]);
    if(prs.length){
      const pr = UI.h("div","sc-prs");
      pr.innerHTML = '<div class="sc-h">🏆 New record'+(prs.length>1?"s":"")+'</div>'+prs.slice(0,5).map(p=>'<div>'+escapeHTML(p.text)+'</div>').join("");
      c.appendChild(pr);
    }
    if(fresh.length){
      const sb = UI.h("div","sc-stickers");
      sb.appendChild(UI.h("div","sc-h", "New sticker"+(fresh.length>1?"s":"")+"!"));
      const row = UI.h("div","st-book"); fresh.forEach(k=>row.appendChild(Motiv.stickerEl(k, todayISO())));
      sb.appendChild(row); c.appendChild(sb);
      [...row.children].forEach((x,i)=>Juice.anim(x, [{transform:"translateY(-40px) rotate(-12deg) scale(.4)", opacity:0},{transform:"none", opacity:1}], "bouncy", {delay:700+i*220, fill:"backwards"}));
      setTimeout(()=>Juice.sfx("pop"), 700);
    }
    if(sg){
      const box = UI.h("div","sc-suggest");
      box.innerHTML = '<div>💡 '+escapeHTML(sg.why)+' <b>'+escapeHTML(sg.text)+'</b></div>';
      const yes = UI.h("button","tag","Sure"), no = UI.h("button","tag","Not yet"); yes.type = no.type = "button";
      yes.onclick = () => { Motiv.acceptTry(sg); Juice.sfx("select"); box.innerHTML = "<div>👍 Noted. It's waiting for you next time.</div>"; };
      no.onclick = () => { Motiv.declineTry(sg); Juice.sfx("tap"); box.innerHTML = "<div>No problem. Same again is great too.</div>"; };
      const r = UI.h("div","tags"); r.append(yes, no); box.appendChild(r); c.appendChild(box);
    }
    const say = UI.h("div","say", '<span class="say-t"></span>'); say.hidden = true;
    const nice = UI.h("button","pxbtn ql-wide primary",'<span class="face">Nice!</span>'); nice.type = "button";
    nice.onclick = () => { Juice.press(nice, "select", "select"); after(); };
    body.append(cv, c, say, nice);
    [...body.children].forEach((x,i)=>Juice.anim(x,[{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"none"}],"bouncy",{delay:60+i*60,fill:"backwards"}));
    setTimeout(()=>Coach.say(say, Coach.line("card", md), md), 500);
    Juice.sfx("yay");
    el("ql-finback").hidden = true;
    body.closest(".ql-panel").scrollTop = 0;
  }
  function after(){
    if(thenStart){ thenStart = false; renderMood(); history.replaceState({v:"pick", d:depth()}, ""); setTrack("mood", true); return; }
    const d = depth(); if(d>0) history.go(-d); else close();
  }

  /* ---------- swipe right on the input panel to go back ---------- */
  function swipe(){
    const p = el("ql-input"), t = el("ql-track");
    let x0=0, y0=0, t0=0, dx=0, active=false, decided=false, id=null;
    p.addEventListener("pointerdown", ev=>{
      if(view!=="input" || busy || ev.target.closest("input,textarea,select,button,[data-noswipe]")) return;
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
      t.style.transform = `translateX(${-2*innerWidth + dx*0.9}px)`;
    });
    const end = ev=>{
      if(!active || ev.pointerId!==id) return;
      active = false;
      if(!decided) return;
      const v = dx / Math.max(1, performance.now()-t0);
      const from = -2*innerWidth + dx*0.9;
      if(dx > innerWidth*0.28 || v > 0.6){ swipeFrom = from; history.back(); }
      else { t.style.transform = "translateX(-50%)"; Juice.anim(t,[{transform:`translateX(${from}px)`},{transform:"translateX(-50%)"}],"snappy").finished.catch(()=>{}).then(()=>t.classList.remove("moving")); }
    };
    p.addEventListener("pointerup", end);
    p.addEventListener("pointercancel", end);
  }

  /* ---------- the cast: pick your coach ----------
     four animated cards; picking one waves, says hello in that voice and
     redraws every mascot in the app */
  const TRAITS = {pip:"Bouncy & cheerful", juno:"Calm, focused coach", miso:"Lazy cat, dry wit", bjorn:"Loud, loving viking"};
  function castPicker(box, onPick){
    box.innerHTML = ""; box.dataset.noswipe = "1";
    box.setAttribute("role","radiogroup"); box.setAttribute("aria-label","Pick your coach");
    const say = UI.h("div","say cast-say", '<span class="say-t"></span>'); say.hidden = true; say.setAttribute("role","status");
    const cards = {};
    Object.keys(Pixel.MASCOTS).forEach(k=>{
      const b = UI.h("button","pxbtn cast-card"); b.type = "button"; b.dataset.k = k; b.setAttribute("role","radio");
      b.innerHTML = '<span class="face"><canvas class="px" aria-hidden="true"></canvas><b>'+Coach.NAMES[k]+'</b><small>'+TRAITS[k]+'</small></span>';
      const m = Pixel.mascot(b.querySelector("canvas"), {still: !Juice.fx().idle});
      m.m = Pixel.MASCOTS[k]; m.dx = 0; m.redraw();
      cards[k] = {b, m};
      b.onclick = () => {
        const changed = S().mascot!==k;
        S().mascot = k; save(true); paint();
        Juice.press(b, "select", "select");
        m.play("wave", {once:true, loops:2});
        Coach.say(say, Coach.line("hello", "steady"), "steady"); say.hidden = false;
        if(changed){ Pixel.redrawAll(); applyCoachName(); onPick && onPick(k); }
      };
      box.appendChild(b);
    });
    box.appendChild(say);
    function paint(){ Object.keys(cards).forEach(k=>cards[k].b.setAttribute("aria-checked", (S().mascot||"pip")===k)); }
    paint();
    return {paint, cards};
  }
  /* "Pip" in labels becomes whoever is coaching */
  function applyCoachName(){
    const n = Coach.name();
    document.querySelectorAll(".coach-name").forEach(e=>e.textContent = n);
    const hh = el("hello-h"); if(hh) hh.textContent = "Hi, I'm "+n+"!";
    const sr = el("p-swears-row"); if(sr) sr.hidden = Coach.mascot()!=="bjorn";
    Reminders.sync();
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
    castPicker(el("hello-cast"), () => m.play("wave", {once:true, loops:2}));
    applyCoachName();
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
  function applyClassic(){
    el("classic").classList.toggle("hidden", !classicOn());
    document.querySelectorAll(".classic-only").forEach(x=>x.classList.toggle("hidden", !classicOn()));
  }
  function applyIdle(){
    const on = Juice.fx().idle && !Juice.reduced();
    el("ql-plus").classList.toggle("breathe", on);
    el("ql-week").classList.toggle("wg-still", !on);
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
    if(typeof Home!=="undefined") Home.syncBackupNote();
    el("p-tips").checked = S().coachTips!==false;
    el("p-voice").checked = S().coachVoice!==false;
    el("p-swears").checked = S().vikingSwears!==false;
    if(prefCast) prefCast.paint();
    applyCoachName();
    syncRemind();
    Native.prefs();
  }
  async function syncRemind(){
    const on = !!S().remind && (Native.on ? await Native.notify.permission()==="granted"
      : typeof Notification!=="undefined" && Notification.permission==="granted");
    el("p-remind").checked = on;
    el("p-remind-test").hidden = !on;
    const st = await Reminders.status();
    el("p-remind-status").textContent = st.text;
    el("p-remind-status").classList.toggle("warn", !!S().remind && !st.ok);
  }
  function bindStats(){
    const sheet = el("stats");
    el("openstats").onclick = () => { Motiv.renderStats(el("stats-body")); sheet.classList.add("open"); Juice.sfx("select"); };
    el("closestats").onclick = () => sheet.classList.remove("open");
    sheet.onclick = ev => { if(ev.target===sheet) sheet.classList.remove("open"); };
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
    el("p-tips").onchange = e => { S().coachTips = e.target.checked; save(true); Juice.sfx("select"); };
    el("p-swears").onchange = e => { S().vikingSwears = e.target.checked; save(true); Juice.sfx("select");
      if(e.target.checked) toast("FUCK YEAH! 🪓"); else toast("Okay. Bjørn will say F#%K instead. 🪓"); };
    prefCast = castPicker(el("p-cast"));
    el("p-voice").onchange = e => { S().coachVoice = e.target.checked; save(true); if(e.target.checked) [0,1,2].forEach(i=>setTimeout(()=>Juice.note(520*(1+Math.random()*.3), .03, "square", .02), i*70)); };
    el("p-remind").onchange = async e => {
      if(e.target.checked){
        const ok = await Reminders.enable();
        if(ok){ Juice.sfx("select"); Juice.haptic("select"); } else toast("Notifications weren't allowed");
      } else { await Reminders.disable(); Juice.sfx("tap"); }
      syncRemind();
    };
    el("p-protocol-btn").onclick = () => {
      const box = el("p-protocol"), open = box.hidden;
      box.hidden = !open; el("p-protocol-btn").setAttribute("aria-expanded", open);
      el("p-protocol-btn").textContent = open ? "Hide protocol" : "Protocol";
      Juice.sfx("tap");
      if(open) box.scrollIntoView({behavior:"smooth", block:"start"});
    };
    el("p-remind-test").onclick = async () => {
      Juice.sfx("tap");
      if(!await Reminders.test()) toast("Allow notifications first");
    };
  }

  /* ---------- init ---------- */
  function init(){
    Juice.fx(); // fill effect defaults into settings
    // one-time: the default farmer walk becomes one-handed (left and right timed separately)
    if(!S().migFarmerUni){ const w = byId("walk"); if(w && w.name==="Farmer walks") w.uni = true; S().migFarmerUni = 1; save(true); }
    renderWeek(); applyClassic(); bindPrefs(); bindStats(); syncPrefs();
    heroMascot = Pixel.mascot(el("ql-heromascot"), {still: !Juice.fx().idle});
    Chatter.attach(heroMascot, {bubble: el("hero-say"), target: el("hero-coach"), autoHide: true});
    applyIdle();
    el("ql-plus").onclick = open;
    el("ql-x").onclick = requestClose;
    el("ql-back").onclick = requestBack;
    el("ql-finback").onclick = requestBack;
    el("ql-pickfinish").onclick = () => { Juice.sfx("select"); goFinish(); };
    swipe();
    document.addEventListener("keydown", ev=>{
      if(isOpen && ev.code==="Space" && !/BUTTON|INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ ev.stopImmediatePropagation(); return; }
      if(ev.key==="Escape"){
        if(isOpen){ ev.stopImmediatePropagation(); requestClose(); }
        el("prefs").classList.remove("open"); el("stats").classList.remove("open");
      }
    }, true);
    // keep the week pips fresh whenever the app re-renders (e.g. after logging in classic mode)
    const _renderAll = renderAll;
    renderAll = function(){ _renderAll(); renderWeek(); };
    // pressing the + also shows the phone keyboard focus ring; make the hero button feel physical on touch
    el("ql-plus").addEventListener("pointerdown", ()=>Juice.sfx("press"));
    if(history.state && history.state.v) history.replaceState(null, ""); // reloaded while open
    Reminders.refresh();
    if(!S().weeklyGoal) hello();
    else if(Sessions.stalePending()) setTimeout(()=>open({auto:true}), 400); // ask about an unfinished workout
  }
  init();

  return {open, close, isOpen: () => isOpen, renderWeek, flowOf, lastEntry, describe, FLOW_LABEL, goFinish, weekDays};
})();
