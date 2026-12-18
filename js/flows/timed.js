"use strict";
/* =======================================================
   FLOW C: timed sets and carries (farmer walks, planks…)
   A giant START / STOP stopwatch. Pip walks (one-handed
   carry) or holds a plank while it runs, on a floor that
   scrolls toward you. One-sided exercises time each hand
   on its own: stop the first hand and a short rest starts,
   then the button starts the other hand. "Switch hands"
   hands over without stopping.
   ======================================================= */
Flows.timed = (() => {
  const fmtHund = ms => {
    const t = Math.max(0, ms), m = Math.floor(t/60000), s = Math.floor(t/1000)%60, h = Math.floor(t/10)%100;
    return m+":"+String(s).padStart(2,"0")+"."+String(h).padStart(2,"0");
  };

  /* pseudo-3D floor that rolls toward the viewer while walking */
  function road(canvas){
    const W = 80, H = 11;
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext("2d");
    let off = 0, last = 0, moving = false, raf = 0;
    function draw(){
      const css = getComputedStyle(document.documentElement);
      const a = css.getPropertyValue("--hair").trim() || "#C3CCD3";
      g.clearRect(0,0,W,H);
      for(let y=0;y<H;y++){
        const half = 13 + y*2.6, z = 9/(y+2.2);          // wider and closer toward the bottom
        g.fillStyle = a; g.globalAlpha = Math.floor(z + off) % 2 ? 1 : .4;
        g.fillRect(Math.round(W/2-half), y, Math.round(half*2), 1);
        g.globalAlpha = 1;
      }
    }
    function tick(now){
      raf = 0;
      if(!canvas.isConnected) return;
      if(moving){ off += (now - (last||now))/1000 * 2.2; last = now; draw(); raf = requestAnimationFrame(tick); }
    }
    draw();
    return {
      go(on){ moving = on && !Juice.reduced(); last = 0; if(moving && !raf) raf = requestAnimationFrame(tick); },
      draw,
    };
  }

  function render(ex, body, ctx){
    const carry = usesWeight(ex);                    // weighted → one-handed carry, else a plank hold
    const sides = ex.uni ? ["L","R"] : ["one"];
    const clipFor = (sd, walking) => carry ? "carry"+(sd==="R" ? "R" : "L")+(walking ? "Walk" : "Hold") : (walking ? "plankWork" : "plankHold");
    const cfg = {hold:clipFor(sides[0], false), work:clipFor(sides[0], true), noFloor:carry};
    const F = UI.flow(ex, body, ctx, cfg);
    let floor = null;
    if(carry){
      const rc = UI.h("canvas","px scene-road"); rc.setAttribute("aria-hidden","true");
      F.cv.parentNode.insertBefore(rc, F.cv); floor = road(rc);
    }
    const step = ex.kgStep || (Pixel.iconFor(ex)==="farmer" ? 4 : 1);
    let kg = null, dist = null, countdown = false;
    let wake = null;
    const lockScreen = async on => {
      try{ if(on && "wakeLock" in navigator && !wake) wake = await navigator.wakeLock.request("screen");
           if(!on && wake){ await wake.release(); wake = null; } }catch(e){}
    };

    function entryView(){
      const prev = F.sessSets().slice(-1)[0] || QL.lastEntry(ex.id);
      if(kg==null) kg = Goals.startKg(ex, prev ? prev.weight||0 : (carry ? 24 : 0));
      if(dist==null) dist = prev ? prev.dist||0 : 0;
      const ms = {L:0, R:0, one:0};
      let side = sides[0], run = null, raf = 0, logBtn = null;
      const gentle = F.mode()==="gentle";              // gentle day: no targets, no ghost
      const trySec = !gentle && ex.tryNext && ex.tryNext.sec ? ex.tryNext.sec : 0;
      const gl = trySec ? "try " : "last time ";
      const ghostOf = sd => trySec ? trySec*1000 : !prev || gentle ? 0 : (sd==="one" ? totalSec(prev) : (sd==="L" ? prev.secL : prev.secR) || 0) * 1000;
      const passed = {L:false, R:false, one:false};
      const target = () => (ex.setSec || 60) * 1000;
      const total = () => ms.L + ms.R + ms.one;
      const now = sd => ms[sd] + (run && run.side===sd ? performance.now() - run.t0 : 0);

      const v = UI.h("div","fl-entry");

      /* hand toggle */
      let handRow = null;
      if(ex.uni){
        handRow = UI.h("div","bw-sides"); handRow.dataset.noswipe = "1"; handRow.setAttribute("role","radiogroup"); handRow.setAttribute("aria-label","Hand");
        ["L","R"].forEach(sd=>{
          const b = UI.h("button","pxbtn bw-side",'<span class="face"><span>✋ '+(sd==="L"?"Left":"Right")+'</span><b class="bw-sn">0:00</b></span>');
          b.type = "button"; b.dataset.s = sd; b.setAttribute("role","radio"); b.setAttribute("aria-label", sd==="L" ? "Left hand" : "Right hand");
          b.onclick = () => { if(run) return switchTo(sd); endPause(); side = sd; Juice.sfx("select"); Juice.haptic("select"); idlePose(); paint(); };
          handRow.appendChild(b);
        });
        v.appendChild(handRow);
      }

      /* the clock */
      const clock = UI.h("div","tm-clock",
        '<div class="tm-digits" aria-live="off"></div><div class="tm-ghost"></div><div class="bw-bar tm-bar"><i></i></div>');
      const digits = clock.querySelector(".tm-digits"), ghost = clock.querySelector(".tm-ghost"), bar = clock.querySelector(".tm-bar i");
      v.appendChild(clock);

      /* start / stop */
      const main = UI.h("button","pxbtn tm-main",'<span class="face"></span>'); main.type = "button"; main.dataset.noswipe = "1";
      v.appendChild(main);

      /* small controls */
      const row = UI.h("div","bw-row");
      const swap = UI.h("button","tag","⇄ switch hands"); swap.type = "button";
      const less = UI.h("button","tag","−5 s"); less.type = "button";
      const more = UI.h("button","tag","+5 s"); more.type = "button";
      const reset = UI.h("button","tag","↺ reset"); reset.type = "button";
      const cdChip = UI.h("button","tag",""); cdChip.type = "button"; cdChip.setAttribute("aria-pressed","false");
      row.append(swap, less, more, reset, cdChip); v.appendChild(row);

      /* weight + distance */
      if(usesWeight(ex)){
        const kgS = UI.stepper({label: carry && ex.uni ? "Bell (one hand)" : "Weight", unit:"kg", value:kg, step, min:0, max:300, decimals:2,
          onChange:x=>{ kg = x; F.pip.kb = Math.max(2, Math.min(3.4, 1.8 + x*.045)); F.pip.redraw(); paint(); }});
        F.pip.kb = Math.max(2, Math.min(3.4, 1.8 + kg*.045));
        v.appendChild(kgS.el);
        const back = F.backChip(kg, x => { kgS.set(x); kg = x; F.pip.kb = Math.max(2, Math.min(3.4, 1.8 + x*.045)); F.pip.redraw(); paint(); });
        if(back) v.appendChild(back);
      }
      if(ex.dist){
        const box = UI.h("div","bw-kg"); box.hidden = !dist;
        const chip = UI.h("button","tag pen", dist ? "✎ distance" : "+ distance"); chip.type = "button";
        const dS = UI.stepper({label:"Distance", unit:"m", value:dist, step:5, min:0, max:5000, onChange:x=>{ dist = x; }});
        box.appendChild(dS.el);
        chip.onclick = () => { box.hidden = !box.hidden; Juice.sfx("tap");
          if(!box.hidden) Juice.anim(box, [{opacity:0, transform:"scaleY(.7)"},{opacity:1, transform:"none"}], "snappy"); };
        const wrap = UI.h("div","bw-row"); wrap.appendChild(chip);
        v.append(wrap, box);
      }

      const nudge = UI.h("div","bw-nudge"); v.appendChild(nudge);

      /* one-handed: after the first hand, a built-in rest, then the other hand.
         Length: ex.sidePause, else half the rest between sets (farmer walks: 60 s). */
      let pause = null;
      const pauseLen = () => ex.sidePause || Math.max(20, Math.round((ex.restSec || 120)/2));
      function sidePause(next){
        endPause();
        const nm = next==="L" ? "left" : "right";
        const t = UI.rest(pauseLen(), () => { Juice.anim(main, [{transform:"scale(1.06)"},{transform:"none"}], "bouncy"); },
          {title:"Switch hands · "+ex.name, body:"Rest, then your "+nm+" hand", next:() => { endPause(); side = next; start(); paint(); }});
        t.el.classList.add("tm-pause");
        t.el.querySelector(".rest-lbl").textContent = "Rest · then your "+nm+" hand";
        main.after(t.el);              // below the button: nothing moves under your thumb when it goes away
        pause = t;
      }
      function endPause(){ if(pause){ pause.stop(); pause.el.remove(); pause = null; } }
      const needOther = () => { const o = sides.find(sd=>sd!==side && sd!=="one"); return ex.uni && ms[side]>0 && o && ms[o]===0 ? o : null; };

      function idlePose(){ F.pip.play(clipFor(side, false)); cfg.hold = clipFor(side, false); cfg.work = clipFor(side, true); }

      function paint(){
        const t = now(side);
        digits.textContent = countdown ? fmtHund(Math.max(0, target() - t)) : fmtHund(t);
        const g = ghostOf(side);
        if(countdown){ ghost.textContent = "count down from "+fmtTime(target()/1000); bar.style.width = Math.min(100, t/target()*100)+"%"; }
        else if(g){ ghost.textContent = (t>=g ? gl+fmtTime(g/1000)+" ✓" : gl+fmtTime(g/1000)); bar.style.width = Math.min(100, t/g*100)+"%"; }
        else { ghost.textContent = gentle ? "no targets today" : prev ? "no time for this side last time" : "first time, any time is great"; bar.style.width = "0"; }
        clock.classList.toggle("beat", !countdown && !!g && t>=g);
        clock.classList.toggle("running", !!run);
        const other = sides.find(sd=>sd!==side && sd!=="one");
        const face = main.firstChild;
        // play / pause: running shows PAUSE; paused shows a calmer RESUME so "Log set" reads as the next step
        const startOther = !run && ex.uni && ms[side]>0 && other && ms[other]===0;
        const doneCd = !run && countdown && ms[side] >= target();
        const paused = !run && total()>0 && !startOther && !doneCd;
        main.classList.toggle("stop", !!run);
        main.classList.toggle("resume", paused);
        face.textContent = run ? "❚❚ PAUSE" : startOther ? "▶ START "+(other==="L"?"LEFT":"RIGHT")+" HAND" : doneCd ? "▶ AGAIN" : paused ? "▶ RESUME" : "▶ START";
        main.setAttribute("aria-label", run ? "Pause the timer" : face.textContent.replace("▶ ","").toLowerCase());
        if(logBtn){
          const ready = !run && total()>0 && !startOther;   // one-handed: both hands first
          logBtn.classList.toggle("ready", ready);
          logBtn.firstChild.textContent = ready ? "Log set ✓ · next set" : "Log set ✓";
        }
        swap.hidden = !(ex.uni && run);
        less.hidden = more.hidden = reset.hidden = !!run || total()<=0;
        cdChip.hidden = !!run || total()>0;
        cdChip.textContent = "⏱ count down "+fmtTime(target()/1000);
        cdChip.setAttribute("aria-pressed", countdown);
        if(handRow) handRow.querySelectorAll(".bw-side").forEach(b=>{
          b.setAttribute("aria-checked", b.dataset.s===side);
          b.querySelector(".bw-sn").textContent = fmtTime(Math.floor(now(b.dataset.s)/1000));
        });
        const live = sd => Math.round(now(sd)/100)/10;
        F.goal(Object.assign({weight:kg||0}, ex.uni ? {secL:live("L"), secR:live("R")} : {sec:live("one")}));
        const td = Streak.today(), sec = total()/1000 + (run ? (performance.now()-run.t0)/1000 : 0);
        if(td.counted) nudge.hidden = true;
        else {
          nudge.hidden = false;
          const need = td.gentle ? (sec>0 ? 0 : 1) : Streak.MIN_SEC - td.sec - sec;
          nudge.textContent = td.gentle && need>0 ? "🔥 Any set today counts for your streak"
            : need>0 ? "🔥 "+Math.ceil(need)+" s more and today counts for your streak" : "🔥 Log this set and today counts!";
          nudge.classList.toggle("ok", need<=0);
        }
      }

      function loop(){
        raf = 0;
        if(!v.isConnected){ stop(true); return; }
        if(!run) return;
        const t = now(side), g = ghostOf(side);
        if(countdown && t >= target()){ ms[side] = target(); run = null; finishRun(); Juice.sfx("ready"); Juice.haptic("alarm"); const o = needOther(); if(o) sidePause(o); return; }
        if(!countdown && g && t>=g && !passed[side]){
          passed[side] = true; Juice.sfx("pop");
          const r = clock.getBoundingClientRect(); UI.floater("matched! ✓", r.left + r.width/2, r.top + 8, ex.color);
        }
        // no ticking: the only sounds mean something (target reached, matched last time)
        paint(); raf = requestAnimationFrame(loop);
      }
      function start(){
        run = {side, t0: performance.now()};
        F.pip.play(clipFor(side, true)); floor && floor.go(true);
        lockScreen(true); Juice.sfx("select"); Juice.haptic("pick");
        Juice.anim(digits, [{transform:"scale(1.08)"},{transform:"none"}], "bouncy");
        if(!raf) raf = requestAnimationFrame(loop);
      }
      function finishRun(){
        floor && floor.go(false); lockScreen(false); idlePose(); paint();
        Juice.anim(digits, [{transform:"scale(.94)"},{transform:"none"}], "bouncy");
      }
      function stop(silent){
        if(!run) return;
        ms[run.side] += performance.now() - run.t0; run = null;
        if(!silent){ Juice.sfx("press"); Juice.haptic("select"); finishRun(); const o = needOther(); if(o) sidePause(o); }
        else { floor && floor.go(false); lockScreen(false); }
      }
      function switchTo(sd){
        if(sd===side) return;
        stop(true); side = sd; Juice.sfx("whoosh"); Juice.haptic("select");
        start(); paint();
      }

      main.addEventListener("pointerdown", ev=>{ if(ev.button) return; main.dataset.pd = "1"; toggle(); });
      main.addEventListener("click", ()=>{ if(main.dataset.pd){ delete main.dataset.pd; return; } toggle(); });
      function toggle(){
        if(run){ stop(); return; }
        endPause();
        const other = sides.find(sd=>sd!==side && sd!=="one");
        if(ex.uni && ms[side]>0 && other && ms[other]===0) side = other;
        if(countdown && ms[side] >= target()){ ms[side] = 0; passed[side] = false; }
        start(); paint();
      }
      swap.onclick = () => switchTo(side==="L" ? "R" : "L");
      const adj = d => { ms[side] = Math.max(0, ms[side] + d); Juice.sfx("tick"); Juice.haptic("tap"); paint(); };
      less.onclick = () => adj(-5000);
      more.onclick = () => adj(5000);
      reset.onclick = () => { ms[side] = 0; passed[side] = false; Juice.sfx("back"); paint(); };
      cdChip.onclick = () => { countdown = !countdown; Juice.sfx("tap"); paint(); };

      logBtn = F.extras(v, (btn, extra) => {
        stop(true); endPause(); paint();
        const secs = sd => Math.round(ms[sd]/100)/10;
        if(total()<=0 && !(ex.dist && dist>0)) return F.nope(btn, "Start the timer first");
        const fields = ex.uni ? {secL:secs("L"), secR:secs("R"), sec:0} : {sec:secs("one")};
        Object.assign(fields, {weight:kg||0, dist:ex.dist ? dist : 0}, extra);
        F.log(btn, fields, "+"+fmtTime(Math.round(total()/1000)), 2, () => F.swap(entryView()),
          {beat: !!prev && total()/1000 > totalSec(prev) + .5});
      });
      idlePose(); paint();
      return v;
    }
    F.stage.appendChild(entryView());
  }
  return {render, fmtHund};
})();
