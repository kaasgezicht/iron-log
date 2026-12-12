"use strict";
/* =======================================================
   UI building blocks shared by every flow:
   stepper (tap / hold / drag / type), odometer digits,
   feel faces, tags + note, set pips, floating text, rest.
   ======================================================= */
const UI = (() => {
  const h = (tag, cls, html) => { const e = document.createElement(tag); if(cls) e.className = cls; if(html!=null) e.innerHTML = html; return e; };

  /* ---------- odometer: digits roll when the value changes ---------- */
  function odometer(el, text, dir){
    const old = el.dataset.v || "";
    el.dataset.v = text;
    if(Juice.reduced() || !old || old.length!==text.length){
      el.innerHTML = [...text].map(c=>'<span class="od"><span>'+c+'</span></span>').join(""); return;
    }
    const cells = el.querySelectorAll(".od");
    [...text].forEach((c,i)=>{
      if(old[i]===c) return;
      const cell = cells[i];
      // finish any roll still in flight, so fast taps never leave ghost digits
      while(cell.children.length > 1) cell.firstElementChild.remove();
      const prev = cell.firstElementChild, nxt = h("span", null, c);
      prev.getAnimations().forEach(a=>a.cancel());
      cell.appendChild(nxt);
      const up = dir>=0 ? -1 : 1;
      nxt.animate([{transform:`translateY(${-up*100}%)`},{transform:"translateY(0)"}], {duration:170, easing:"cubic-bezier(.2,1.4,.4,1)"});
      const a = prev.animate([{transform:"translateY(0)"},{transform:`translateY(${up*100}%)`}], {duration:170, easing:"ease-in", fill:"forwards"});
      a.onfinish = () => prev.remove();
    });
  }

  /* ---------- stepper ----------
     opts: {label, value, step, min, max, decimals, unit, onChange(v), big} */
  function stepper(opts){
    const o = Object.assign({step:1, min:0, max:999, decimals:0, unit:""}, opts);
    let v = o.value;
    const root = h("div", "stp"+(o.big?" big":""));
    root.dataset.noswipe = "1";
    root.innerHTML =
      '<div class="stp-label">'+o.label+'</div>'+
      '<div class="stp-row">'+
        '<button class="pxbtn stp-btn" data-d="-1" aria-label="Less '+o.label+'"><span class="face">−</span></button>'+
        '<div class="stp-val" tabindex="0" role="spinbutton" aria-label="'+o.label+'"><span class="stp-num"></span><span class="stp-unit">'+o.unit+'</span></div>'+
        '<button class="pxbtn stp-btn" data-d="1" aria-label="More '+o.label+'"><span class="face">+</span></button>'+
      '</div>';
    const num = root.querySelector(".stp-num"), valBox = root.querySelector(".stp-val");
    const fmt = x => o.decimals ? String(+x.toFixed(o.decimals)) : String(Math.round(x));
    const clamp = x => Math.max(o.min, Math.min(o.max, Math.round(x/o.step)*o.step));
    function show(dir){
      odometer(num, fmt(v), dir);
      valBox.setAttribute("aria-valuenow", v);
    }
    function set(nv, dir, quiet){
      nv = +clamp(nv).toFixed(4);
      if(nv===v){ if(!quiet && dir) bump(dir); return; }
      const d = nv > v ? 1 : -1; v = nv; show(d);
      if(!quiet){ Juice.sfx("tick"); Juice.haptic("tap"); }
      if(o.onChange) o.onChange(v, d);
    }
    function bump(dir){ Juice.anim(valBox, [{transform:`translateX(${dir*6}px)`},{transform:"none"}], "bouncy"); }
    show(0);

    /* hold to repeat, speeding up */
    root.querySelectorAll(".stp-btn").forEach(b=>{
      let t = null, n = 0;
      const d = +b.dataset.d;
      const stop = () => { clearTimeout(t); t = null; b.classList.remove("down"); };
      const go = () => { n++; set(v + d*o.step, d); t = setTimeout(go, Math.max(45, 170 - n*14)); };
      b.addEventListener("pointerdown", ev=>{ ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add("down"); n = 0;
        set(v + d*o.step, d); Juice.anim(valBox,[{transform:"scale(1.08)"},{transform:"scale(1)"}],"bouncy"); t = setTimeout(go, 380); });
      ["pointerup","pointercancel","lostpointercapture"].forEach(e=>b.addEventListener(e, stop));
      b.addEventListener("click", ev=>ev.preventDefault());
      b.addEventListener("keydown", ev=>{ if(ev.key==="Enter"||ev.key===" "){ ev.preventDefault(); set(v + d*o.step, d); } });
    });

    /* drag the number sideways to scrub; tap it to type */
    let x0=null, start=0, moved=false, pid=null;
    valBox.addEventListener("pointerdown", ev=>{ x0 = ev.clientX; start = v; moved = false; pid = ev.pointerId; valBox.setPointerCapture(pid); });
    valBox.addEventListener("pointermove", ev=>{
      if(x0==null || ev.pointerId!==pid) return;
      const dx = ev.clientX - x0;
      if(!moved && Math.abs(dx) < 8) return;
      moved = true; valBox.classList.add("scrub");
      set(start + Math.round(dx/18)*o.step, dx>0?1:-1);
    });
    const end = ev=>{
      if(x0==null) return; x0 = null; valBox.classList.remove("scrub");
      if(!moved && ev.type==="pointerup") edit();
    };
    valBox.addEventListener("pointerup", end); valBox.addEventListener("pointercancel", end);
    valBox.addEventListener("keydown", ev=>{
      if(ev.key==="ArrowUp"||ev.key==="ArrowRight"){ ev.preventDefault(); set(v+o.step,1); }
      if(ev.key==="ArrowDown"||ev.key==="ArrowLeft"){ ev.preventDefault(); set(v-o.step,-1); }
      if(ev.key==="Enter"){ ev.preventDefault(); edit(); }
    });
    function edit(){
      const inp = h("input","stp-input"); inp.inputMode = o.decimals ? "decimal" : "numeric"; inp.value = fmt(v);
      inp.setAttribute("aria-label", o.label);
      valBox.appendChild(inp); inp.focus(); inp.select();
      const done = () => { const n = parseFloat(inp.value.replace(",", "."));
        inp.remove(); if(isFinite(n)) set(n, n>v?1:-1); };
      inp.addEventListener("blur", done, {once:true});
      inp.addEventListener("keydown", ev=>{ if(ev.key==="Enter") inp.blur(); if(ev.key==="Escape"){ inp.value = fmt(v); inp.blur(); } });
    }
    return {el:root, get:()=>v, set:(x)=>set(x,0,true)};
  }

  /* ---------- feel faces ---------- */
  const FEELS = [
    {v:1, face:"happy",  label:"Easy"},
    {v:2, face:"normal", label:"Good"},
    {v:3, face:"effort", label:"Hard"},
    {v:4, face:"dizzy",  label:"Max"},
  ];
  function feelPicker(value, onChange){
    const root = h("div","feel"); root.dataset.noswipe = "1";
    root.setAttribute("role","radiogroup"); root.setAttribute("aria-label","How did it feel?");
    let cur = value||0;
    FEELS.forEach(f=>{
      const b = h("button","pxbtn feel-b");
      b.type = "button"; b.setAttribute("role","radio"); b.setAttribute("aria-checked", cur===f.v);
      b.innerHTML = '<span class="face"><canvas class="px"></canvas><span>'+f.label+'</span></span>';
      Pixel.drawHead(b.querySelector("canvas"), f.face);
      b.onclick = () => {
        cur = cur===f.v ? 0 : f.v;
        root.querySelectorAll(".feel-b").forEach(x=>x.setAttribute("aria-checked", x===b && cur===f.v));
        Juice.note(440 + f.v*110, .07, "triangle", .06); Juice.haptic("select");
        Juice.anim(b.querySelector("canvas"), [{transform:"translateY(-6px) scale(1.15)"},{transform:"none"}], "bouncy");
        if(onChange) onChange(cur);
      };
      root.appendChild(b);
    });
    return {el:root, get:()=>cur};
  }

  /* ---------- tags + note ---------- */
  const TAGS = ["felt strong","good form","tired","sore","new PB?"];
  function tagsNote(onChange){
    const root = h("div","tags"); root.dataset.noswipe = "1";
    const sel = new Set(); let note = "";
    TAGS.forEach(t=>{
      const b = h("button","tag", escapeHTML(t)); b.type = "button"; b.setAttribute("aria-pressed","false");
      b.onclick = () => { sel.has(t) ? sel.delete(t) : sel.add(t); b.setAttribute("aria-pressed", sel.has(t));
        Juice.sfx("tap"); Juice.haptic("tap"); Juice.anim(b,[{transform:"scale(.9)"},{transform:"none"}],"bouncy"); onChange && onChange(); };
      root.appendChild(b);
    });
    const pen = h("button","tag pen",'✎ note'); pen.type = "button";
    const ta = h("textarea","note-ta"); ta.placeholder = "Anything to remember? Tempo, form, mood…"; ta.rows = 2; ta.hidden = true;
    ta.setAttribute("aria-label","Note");
    pen.onclick = () => { ta.hidden = !ta.hidden; if(!ta.hidden){ ta.focus(); Juice.anim(ta,[{opacity:0,transform:"scaleY(.6)"},{opacity:1,transform:"none"}],"snappy"); } Juice.sfx("tap"); };
    ta.oninput = () => { note = ta.value; pen.classList.toggle("has", !!note.trim()); };
    root.appendChild(pen);
    const wrap = h("div","tagwrap"); wrap.appendChild(root); wrap.appendChild(ta);
    return {el:wrap, tags:()=>[...sel], note:()=>note.trim()};
  }

  /* ---------- set pips ---------- */
  function setPips(done, label){
    const root = h("div","setpips");
    let p = ""; for(let i=0;i<done;i++) p += '<span class="pip on"></span>';
    p += '<span class="pip next"></span>';
    root.innerHTML = '<span class="pips">'+p+'</span><span class="setlbl">'+label+'</span>';
    return root;
  }
  function popLastPip(root){
    const pips = root.querySelectorAll(".pip.on"); const last = pips[pips.length-1];
    if(last) Juice.anim(last, [{transform:"scale(0)"},{transform:"scale(1.4)"},{transform:"scale(1)"}], "bouncy");
  }

  /* ---------- floating "+360 kg" ---------- */
  function floater(text, x, y, color){
    if(Juice.reduced()) return;
    const f = h("div","floater", escapeHTML(text));
    if(color) f.style.color = color;
    f.style.left = x+"px"; f.style.top = y+"px";
    document.body.appendChild(f);
    f.animate([{transform:"translate(-50%,0) scale(.6)",opacity:0},{transform:"translate(-50%,-30px) scale(1.15)",opacity:1,offset:.25},
      {transform:"translate(-50%,-80px) scale(1)",opacity:0}], {duration:1100, easing:"cubic-bezier(.2,.8,.3,1)"}).onfinish = () => f.remove();
  }

  /* ---------- rest timer (pixel segment bar) ---------- */
  /* o (optional): {title, body, next} for the lock-screen countdown in the Android app;
     next() runs when "Next set" is tapped in that notification */
  function rest(seconds, onDone, o){
    o = o || {};
    const root = h("div","rest");
    root.innerHTML = '<div class="rest-lbl">Rest</div><div class="rest-time"></div><div class="rest-bar"></div>'+
      '<div class="rest-adj"><button class="tag" data-a="-15">−15s</button><button class="tag" data-a="15">+15s</button></div>';
    const bar = root.querySelector(".rest-bar"), time = root.querySelector(".rest-time");
    const SEG = 20; for(let i=0;i<SEG;i++) bar.appendChild(h("span"));
    let end = Date.now() + seconds*1000, total = seconds*1000, done = false, timer = null, lastS = -1;
    let seen = false, nat = false;
    const natStart = () => { if(!Native.on) return; nat = true; Native.rest.start(end, {title:o.title||"Rest", body:o.body||"", next:o.next}); };
    const natStop = () => { if(nat){ nat = false; Native.rest.stop(); } };
    function tick(){
      if(root.isConnected) seen = true;
      else if(seen){ clearInterval(timer); natStop(); return; }   // view was removed
      const left = Math.max(0, end - Date.now()), s = Math.ceil(left/1000);
      const away = document.hidden && nat;       // phone locked: the app's alarm notification does the beeping
      if(s!==lastS){ lastS = s; time.textContent = fmtTime(s); if(s<=3 && s>0 && !away) Juice.note(660, .05, "square", .03); }
      const filled = Math.round((1 - left/total) * SEG);
      [...bar.children].forEach((c,i)=>c.classList.toggle("on", i<filled));
      if(left<=0 && !done){ done = true; clearInterval(timer); root.classList.add("ready");
        time.textContent = "Go!"; if(!away){ Juice.sfx("ready"); Juice.haptic("alarm"); } onDone && onDone(); }
    }
    root.querySelectorAll("[data-a]").forEach(b=>b.onclick = () => {
      end = Math.max(Date.now()+1000, end + (+b.dataset.a)*1000); total = Math.max(total, end - Date.now());
      if(done){ done = false; root.classList.remove("ready"); timer = setInterval(tick, 100); }
      natStart();
      Juice.sfx("tap"); tick();
    });
    timer = setInterval(tick, 100); natStart(); tick();
    return {el:root, stop:()=>{ clearInterval(timer); natStop(); }};
  }

  /* ---------- flow scaffold ----------
     Shared by every flow: set pips, the pixel scene with Pip, the log reward,
     rest view and view swapping. cfg: {hold, work, w, h, scale, kb}
     Returns an API the flow builds its entry view on. */
  function flow(ex, body, ctx, cfg){
    const w = cfg.w||40, hh = cfg.h||38, sc = cfg.scale||4;
    const sessSets = () => Sessions.setsOf(ctx.session()).filter(e=>e.ex===ex.id);
    body.innerHTML = "";
    const wrap = h("div","fl"), pipsBox = h("div","fl-top"), scene = h("div","scene");
    const cv = h("canvas","px scene-c"); cv.setAttribute("aria-hidden","true");
    cv.style.width = w*sc+"px"; cv.style.height = hh*sc+"px"; scene.style.height = (hh*sc+8)+"px";
    scene.append(cv, h("div","scene-floor"));
    if(cfg.noFloor) scene.lastChild.hidden = true;
    const stage = h("div","fl-stage");
    const goalBox = h("button","goalbar"); goalBox.type = "button"; goalBox.dataset.noswipe = "1";
    wrap.append(pipsBox, scene, goalBox, stage); body.appendChild(wrap);
    const pip = Pixel.mascot(cv, {w, h:hh, clip:cfg.hold, kb:cfg.kb||0, still: !Juice.fx().idle});
    const mode = () => Coach.mode(ctx.session());
    Juice.level(mode());

    /* ---------- upgrade goal bar: "🎯 38 / 50 reps at 16 kg → 20 kg · ✓ 1 of 2" ----------
       hidden on gentle days; live(entry) shows the set in progress */
    let lastLive = null, wasReached = false;
    function goal(live){
      if(live!==undefined) lastLive = live ? normalizeEntry(Object.assign({}, live)) : null;
      if(mode()==="gentle"){ goalBox.hidden = true; return; }
      goalBox.hidden = false;
      if(!ex.goal){
        goalBox.dataset.t = ""; goalBox.className = "goalbar empty"; goalBox.innerHTML = "🎯 Set an upgrade goal";
        goalBox.setAttribute("aria-label","Set an upgrade goal for "+ex.name); return;
      }
      const p = Goals.progress(ex, sessSets(), lastLive);
      const txt = Goals.barText(ex, p), cls = "goalbar"+(p.reached ? " reached" : "");
      if(goalBox.dataset.t===txt+cls) return;          // the timer calls this every frame
      goalBox.dataset.t = txt+cls; goalBox.className = cls;
      goalBox.innerHTML = '<span class="gb-txt">🎯 '+escapeHTML(txt)+'</span><span class="gb-bar"><i style="width:'+(p.frac*100)+'%"></i></span>';
      goalBox.setAttribute("aria-label","Upgrade goal: "+txt+". Tap to edit.");
      if(p.reached && !wasReached && lastLive) Juice.anim(goalBox, [{transform:"scale(1.06)"},{transform:"none"}], "bouncy");
      wasReached = p.reached;
    }
    goalBox.onclick = () => { Juice.sfx("tap"); Goals.editor(ex, curKg(), () => goal()); };
    const curKg = () => (lastLive && lastLive.weight!=null ? lastLive.weight : (sessSets().slice(-1)[0]||QL.lastEntry(ex.id)||{}).weight) || 0;
    goal();

    function renderPips(){
      const n = sessSets().length;
      pipsBox.innerHTML = ""; pipsBox.appendChild(setPips(n, n ? "Set "+(n+1)+" next" : "First set"));
      return pipsBox.firstChild;
    }
    renderPips();

    // pain: a small button in the scene. Logging it stops this exercise for today.
    let restStop = null;
    const painBtn = h("button","pn-btn",'🩹 Pain?'); painBtn.type = "button"; painBtn.dataset.noswipe = "1";
    painBtn.setAttribute("aria-label","Something hurts? Log pain and stop "+ex.name);
    painBtn.onclick = () => { Juice.sfx("tap"); Pain.sheet(ex, () => { if(restStop) restStop(); pip.play("idle"); setTimeout(()=>ctx.goPicker(), 250); }); };
    scene.appendChild(painBtn);
    // it hurt last time (or earlier today): warm up first, start lighter
    const hurtAny = Pain.active(ex), hurt = hurtAny && (hurtAny.date===todayISO() || !sessSets().length) ? hurtAny : null;
    let painCard = null;
    if(hurt){ painCard = Pain.card(ex, hurt, () => { painCard = null; }); wrap.insertBefore(painCard, goalBox); }

    // picking the exercise: one setup reminder from the coach before the first set
    let cueEl = null;
    if(!hurt && !sessSets().length && state.settings.coachTips!==false){
      const c = Coach.cue(ex);
      if(c){
        cueEl = h("div","say tip fl-cue", '<span class="say-t"></span>'); cueEl.setAttribute("role","status"); cueEl.hidden = true;
        wrap.insertBefore(cueEl, goalBox);
        setTimeout(()=>{ if(cueEl && cueEl.isConnected) Coach.say(cueEl, "💡 "+c.t, mode()); }, 450);
        cueEl.onclick = () => { Juice.sfx("tap"); const n = Coach.cue(ex); if(n) Coach.say(cueEl, "💡 "+n.t, mode()); };
      }
    }

    function swap(fresh){
      const old = stage.firstChild;
      if(old){
        old.animate([{opacity:1, transform:"none"},{opacity:0, transform:"translateY(-12px) scale(.97)"}], {duration:140, easing:"ease-in"}).onfinish = () => old.remove();
        old.style.position = "absolute"; old.style.width = "100%"; old.style.top = "0";
      }
      stage.appendChild(fresh);
      Juice.anim(fresh, [{opacity:0, transform:"translateY(16px)"},{opacity:1, transform:"none"}], "bouncy", {delay:60, fill:"backwards"});
      ctx.scrollTop();
    }

    /* Pip does one rep now (queued if already moving), e.g. per tap */
    function rep(){
      const clip = Pixel.CLIPS[cfg.work];
      if(pip.clip===cfg.work && pip.once){
        const n = Math.floor((performance.now()-pip.start)/clip.dur);
        pip.loops = Math.min(pip.loops+1, n+2);
      } else pip.play(cfg.work, {once:true, loops:1, then:cfg.hold});
    }

    /* save + reward. fields: the entry's numbers. amount: floating text */
    let busy = false;
    function log(btn, fields, amount, reps, onRest, info={}){
      if(busy) return null;
      busy = true;
      if(cueEl){ cueEl.remove(); cueEl = null; }
      if(painCard){ painCard.remove(); painCard = null; }
      const s = ctx.ensureSession();
      const md = mode(), prevSet = sessSets().slice(-1)[0];
      const before = Streak.today();
      const e = normalizeEntry(Object.assign({date:todayISO(), ex:ex.id, session:s.id, t:Date.now()}, fields));
      commit(e, true);
      btn.classList.add("down"); setTimeout(()=>btn.classList.remove("down"), 120);
      Juice.sfx("log"); Juice.haptic("success");
      const r = btn.getBoundingClientRect();
      // gentle days: the first set of the workout gets the full party, after that it stays calm
      const firstOfSession = Sessions.setsOf(s).length===1;
      const calm = md==="gentle" && !firstOfSession;
      Juice.confetti(r.left + r.width/2, r.top + 6, [ex.color, "#FFFFFF", "#FFD23F", Pixel.shade(ex.color, .4)], calm ? 16 : 40);
      if(!calm) floater(amount, r.left + r.width/2, r.top - 18, ex.color);
      popLastPip(renderPips());
      const times = Math.min(3, Math.max(1, reps||1));
      pip.play(cfg.work, {once:true, loops:times, then:"cheer"});
      setTimeout(()=>{ if(pip.clip==="cheer") pip.play(cfg.hold); }, Pixel.CLIPS[cfg.work].dur*times + 1500);
      // the day now counts toward the streak? celebrate that more than the numbers
      const after = Streak.today();
      const streakPop = !before.counted && after.counted;
      if(streakPop) setTimeout(()=>Streak.celebrate(btn), 700);
      // upgrade goal: count this workout as a hit (not on gentle days), unlock after N hits
      Goals.usedStart(ex, e.weight||0);
      const hit = md!=="gentle" ? Goals.check(ex, s) : null;
      if(hit && hit.unlocked){
        const u = Goals.unlock(ex);
        setTimeout(()=>Goals.celebrate(ex, {from:u.from, to:u.to, text:u.text}, md), streakPop ? 3600 : 900);
      }
      lastLive = null; goal();
      // a personal record: a small trophy drops into the scene (not on the very first time you do something)
      const prs = Motiv.setPRs(e);
      if(prs.length) setTimeout(()=>Motiv.trophy(scene, prs[0], md), 650);
      Motiv.tryDone(ex, e);
      // "Max" on a gentle day, or two "Max" sets in a row: suggest wrapping up
      const wrap = e.feel===4 && (md==="gentle" || (prevSet && prevSet.feel===4));
      const info2 = {md, first:firstOfSession, beat:!!info.beat && md!=="gentle", wrap, goalHit: hit && !hit.unlocked ? hit : null, pr: prs[0] || null,
        startDelay: Math.max(0, Pixel.CLIPS[cfg.work].dur*times + 1200)};
      setTimeout(()=>{ restView(e, onRest, info2); busy = false; }, 420);
      return e;
    }

    function restView(e, onNext, info={}){
      const v = h("div","fl-rest");
      const seconds = (ex.restSec || 90) + (info.md==="gentle" ? 30 : 0);
      const coach = Coach.rest({F:api, cfg, ex, entry:e, seconds, md:info.md, first:info.first, beat:info.beat, wrap:info.wrap, goalHit:info.goalHit, pr:info.pr, startDelay:info.startDelay});
      v.appendChild(coach.el);
      v.insertAdjacentHTML("beforeend", '<div class="fl-done">Set '+sessSets().length+' ✓ <b>'+escapeHTML(QL.describe(e, ex))+'</b></div>');
      const timer = rest(seconds, null, {title:"Rest · "+ex.name, body:"Set "+sessSets().length+" done. Next set when the clock runs out.", next:() => next.onclick()});
      v.appendChild(timer.el);
      v.appendChild(Muscles.restPanel(ex));     // what this exercise works, while you catch your breath
      if(info.md==="gentle") timer.el.querySelector(".rest-lbl").textContent = "Rest · take all the time you need";
      const next = h("button","pxbtn ql-wide primary",'<span class="face">Next set →</span>');
      const other = h("button","pxbtn ql-wide",'<span class="face">Other exercise</span>');
      const done = h("button","pxbtn ql-wide good",'<span class="face">Finish workout ✓</span>');
      [next, other, done].forEach(b=>b.type="button");
      restStop = () => { timer.stop(); coach.stop(); };
      next.onclick = () => { timer.stop(); coach.stop(); Juice.press(next, "select", "select"); pip.play(cfg.hold); onNext(); };
      other.onclick = () => { timer.stop(); coach.stop(); Juice.sfx("select"); ctx.goPicker(); };
      done.onclick = () => { timer.stop(); coach.stop(); Juice.sfx("select"); ctx.goFinish(); };
      // "Next set" (or "Finish" when wrapping up) is pinned to the bottom, so the muscle map can sit above it
      const bar = h("div","fl-logbar");
      if(info.wrap){ done.classList.add("suggest"); bar.appendChild(done); v.append(bar, next, other); }
      else { bar.appendChild(next); v.append(bar, other, done); }
      swap(v);
      coach.start();
    }

    /* common bottom of an entry view: feel, tags, log button */
    function extras(v, onLog){
      const feel = feelPicker(0), tags = tagsNote();
      v.append(h("div","fl-q","How did it feel?"), feel.el, tags.el);
      const btn = h("button","pxbtn ql-wide primary logbtn",'<span class="face">Log set ✓</span>');
      btn.type = "button"; btn.onclick = () => onLog(btn, {feel:feel.get(), tags:tags.tags(), note:tags.note()});
      // pinned to the bottom of the screen: the next step is always in reach, however long the form
      const bar = h("div","fl-logbar"); bar.appendChild(btn);
      v.appendChild(bar);
      return btn;
    }
    /* after an unlock the first set starts at the new weight; this chip steps back down, free */
    function backChip(kgNow, onBack){
      const u = (ex.upgrades||[]).slice(-1)[0];
      if(!u || !(u.to > u.from) || Math.abs(kgNow - u.to) > 1e-6 || sessSets().length) return null;
      const c = h("button","tag same back-chip","↺ back to "+Goals.kgText(u.from)); c.type = "button";
      c.onclick = () => { Goals.stepBack(ex); Juice.sfx("whoosh"); c.remove(); onBack(u.from); goal(); toast("No problem. The upgrade waits for you."); };
      return c;
    }
    function nope(btn, msg){
      Juice.anim(btn, [{transform:"translateX(-6px)"},{transform:"translateX(6px)"},{transform:"none"}], "bouncy");
      Juice.sfx("back"); toast(msg);
    }
    const api = {pip, cv, stage, sessSets, renderPips, swap, rep, log, extras, nope, mode, goal, backChip, hurt};
    return api;
  }

  return {h, odometer, stepper, feelPicker, FEELS, tagsNote, setPips, popLastPip, floater, rest, flow};
})();
