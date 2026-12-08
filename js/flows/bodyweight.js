"use strict";
/* =======================================================
   FLOW B: bodyweight reps (push ups, pull ups, ab wheel…)
   A big pad you tap once per rep, right after doing it
   (hold it, or tap +5, to add five at a time).
   Pip does the rep with you. A ghost shows last time's
   count; matching it gets a little ding. 5 reps = the day
   counts for your streak.
   ======================================================= */
Flows.bodyweight = (() => {
  const CFG = {
    pushup:  {hold:"pushHold", work:"pushUp"},
    pullup:  {hold:"pullHang", work:"pullUp", h:52, scale:3, noFloor:true},
    abwheel: {hold:"abHold",   work:"abRoll"},
  };
  const DEFAULT = {hold:"squatHold", work:"squat"};

  function render(ex, body, ctx){
    const F = UI.flow(ex, body, ctx, CFG[Pixel.iconFor(ex)] || DEFAULT);
    let prev = null, addKg = null;

    function entryView(){
      prev = F.sessSets().slice(-1)[0] || QL.lastEntry(ex.id);   // fresh for every set
      if(addKg==null) addKg = Goals.startKg(ex, prev ? prev.weight||0 : 0);
      const v = UI.h("div","fl-entry");
      const c = {n:0, L:0, R:0, side:"L"};
      const total = () => ex.uni ? c.L + c.R : c.n;
      const gentle = F.mode()==="gentle";              // gentle day: no targets, no ghost
      // "try 13 next time?" accepted on the session card: that becomes the ghost to reach
      const tryN = !gentle && !ex.uni && ex.tryNext && ex.tryNext.reps ? ex.tryNext.reps : 0;
      const ghostN = tryN || (prev && !gentle ? (ex.uni ? null : totalReps(prev)) : null);
      const gl = tryN ? "try " : "last time ";
      let matched = false;

      /* L / R toggle for one-sided exercises */
      let sides = null;
      if(ex.uni){
        sides = UI.h("div","bw-sides"); sides.dataset.noswipe = "1"; sides.setAttribute("role","radiogroup"); sides.setAttribute("aria-label","Side");
        ["L","R"].forEach(sd=>{
          const b = UI.h("button","pxbtn bw-side",'<span class="face"><span>'+(sd==="L"?"Left":"Right")+'</span><b class="bw-sn">0</b></span>');
          b.type = "button"; b.dataset.s = sd; b.setAttribute("role","radio");
          b.onclick = () => { c.side = sd; Juice.sfx("select"); Juice.haptic("select"); paintSides(); };
          sides.appendChild(b);
        });
        v.appendChild(sides);
      }
      function paintSides(){
        if(!sides) return;
        sides.querySelectorAll(".bw-side").forEach(b=>{
          b.setAttribute("aria-checked", b.dataset.s===c.side);
          b.querySelector(".bw-sn").textContent = c[b.dataset.s];
        });
      }

      /* the tap pad */
      const pad = UI.h("button","pxbtn bw-pad",
        '<span class="face"><span class="bw-count" aria-live="polite"></span><span class="bw-lbl">tap = 1 rep · hold = +5</span>'+
        '<span class="bw-ghost"></span><span class="bw-bar"><i></i></span></span>');
      pad.type = "button"; pad.dataset.noswipe = "1";
      pad.setAttribute("aria-label","Add one rep");
      const countEl = pad.querySelector(".bw-count"), ghost = pad.querySelector(".bw-ghost"), bar = pad.querySelector(".bw-bar i");
      v.appendChild(pad);

      /* small controls: -1, like last time, + weight */
      const row = UI.h("div","bw-row");
      const minus = UI.h("button","tag","−1"); minus.type = "button"; minus.setAttribute("aria-label","Remove one rep");
      const plus5 = UI.h("button","tag","+5"); plus5.type = "button"; plus5.setAttribute("aria-label","Add five reps");
      const fill = UI.h("button","tag same"); fill.type = "button";
      const kgChip = UI.h("button","tag pen"); kgChip.type = "button";
      row.append(minus, plus5, fill, kgChip); v.appendChild(row);
      let kgS = null;
      const kgBox = UI.h("div","bw-kg"); kgBox.hidden = true; v.appendChild(kgBox);
      const showKgChip = () => { kgChip.textContent = addKg ? "+"+(+addKg.toFixed(2))+" kg ✎" : "+ add weight"; kgChip.classList.toggle("has", !!addKg); };
      kgChip.onclick = () => {
        if(!kgS){
          kgS = UI.stepper({label:"Added weight", unit:"kg", value:addKg, step:ex.kgStep||2.5, min:0, max:200, decimals:2,
            onChange:x=>{ addKg = x; showKgChip(); show(0); }});
          kgBox.appendChild(kgS.el);
        }
        kgBox.hidden = !kgBox.hidden; Juice.sfx("tap");
        if(!kgBox.hidden) Juice.anim(kgBox, [{opacity:0, transform:"scaleY(.7)"},{opacity:1, transform:"none"}], "snappy");
      };
      showKgChip();
      const back = F.backChip(addKg, kg => { addKg = kg; if(kgS) kgS.set(kg); showKgChip(); show(0); });
      if(back) row.appendChild(back);

      /* the "5 reps keeps your streak" nudge, only until today counts */
      const nudge = UI.h("div","bw-nudge"); v.appendChild(nudge);

      function show(dir){
        const t = total();
        UI.odometer(countEl, String(ex.uni ? c[c.side] : t), dir);
        pad.setAttribute("aria-label", "Add one rep"+(ex.uni ? " on the "+(c.side==="L"?"left":"right") : "")+", now "+t);
        if(ghostN){
          ghost.textContent = t>=ghostN ? gl+ghostN+" ✓" : gl+ghostN;
          bar.style.width = Math.min(100, t/ghostN*100)+"%";
        } else if(gentle){ ghost.textContent = "no targets today"; bar.parentNode.hidden = true;
        } else if(prev && ex.uni){
          ghost.textContent = "last time "+prev.repsL+" / "+prev.repsR;
          bar.style.width = Math.min(100, t/Math.max(1, prev.repsL+prev.repsR)*100)+"%";
        } else { ghost.textContent = "first time, any number is great"; bar.parentNode.hidden = true; }
        pad.classList.toggle("beat", !!ghostN && t>=ghostN);
        minus.disabled = t<=0;
        if(prev){
          const pn = ex.uni ? prev.repsL+"/"+prev.repsR : totalReps(prev);
          fill.textContent = "↺ "+pn+" like last time"; fill.hidden = t>0;
        } else fill.hidden = true;
        paintSides();
        F.goal({weight:addKg, reps: ex.uni ? 0 : c.n, repsL: ex.uni ? c.L : 0, repsR: ex.uni ? c.R : 0});
        const td = Streak.today();
        if(td.counted) nudge.hidden = true;
        else {
          const need = td.gentle ? (t>0 ? 0 : 1) : Streak.MIN_REPS - td.reps - t;
          nudge.hidden = false;
          nudge.innerHTML = td.gentle && need>0 ? "🔥 Any set today counts for your streak"
                          : need>0 ? "🔥 "+need+" more rep"+(need>1?"s":"")+" and today counts for your streak"
                                   : "🔥 Log this set and today counts!";
          nudge.classList.toggle("ok", need<=0);
        }
      }

      function add(k=1){
        const before = total();
        if(ex.uni) c[c.side] += k; else c.n += k;
        const t = total();
        Juice.note(392*Math.pow(2, Math.min(t, 24)/24), .05, "square", .035);
        if(k>1){ setTimeout(()=>Juice.note(392*Math.pow(2, Math.min(t+4, 28)/24), .06, "square", .035), 70); Juice.haptic("select");
          const r = pad.getBoundingClientRect(); UI.floater("+"+(k===4 ? 5 : k), r.left + r.width/2, r.top + 24, ex.color); }
        else Juice.haptic("tap");
        Juice.anim(pad.firstChild, [{transform:k>1 ? "scale(.9)" : "scale(.94)"},{transform:"none"}], "bouncy");
        F.rep(); show(1);
        if(ghostN && before<ghostN && t>=ghostN && !matched){
          matched = true;
          setTimeout(()=>{ Juice.sfx("pop"); }, 60);
          const r = pad.getBoundingClientRect();
          UI.floater("matched! ✓", r.left + r.width/2, r.top + 10, ex.color);
        } else if(ghostN && before<=ghostN && t>ghostN){
          const r = pad.getBoundingClientRect();
          UI.floater("beat it! +1", r.left + r.width/2, r.top - 14, "#FFD23F");
        }
      }
      // pointerdown feels instant; keyboard/assistive "click" still works
      // hold: the tap already counted 1; after a moment it tops up to +5, then +5 again while held
      let viaPointer = false, holdT = null, held = 0;
      const endHold = () => { clearTimeout(holdT); holdT = null; };
      pad.addEventListener("pointerdown", ev=>{
        if(ev.button) return; viaPointer = true; add(); held = 0; endHold();
        const step = () => { if(!pad.isConnected) return endHold(); add(held ? 5 : 4); held++; holdT = setTimeout(step, 420); };
        holdT = setTimeout(step, 480);
      });
      ["pointerup","pointercancel","pointerleave"].forEach(t=>pad.addEventListener(t, endHold));
      pad.addEventListener("click", ev=>{ if(viaPointer){ viaPointer = false; return; } add(); });
      pad.addEventListener("contextmenu", ev=>ev.preventDefault());

      plus5.onclick = () => add(5);
      minus.onclick = () => {
        if(ex.uni){ if(c[c.side]>0) c[c.side]--; } else if(c.n>0) c.n--;
        if(ghostN && total()<ghostN) matched = false;
        Juice.sfx("back"); Juice.haptic("tap"); show(-1);
      };
      fill.onclick = () => {
        if(!prev) return;
        if(ex.uni){ c.L = prev.repsL; c.R = prev.repsR; } else c.n = totalReps(prev);
        matched = true; Juice.sfx("whoosh"); show(1);
        Juice.anim(countEl, [{transform:"scale(1.2)"},{transform:"none"}], "bouncy");
      };

      F.extras(v, (btn, more) => {
        const t = total();
        if(t<=0) return F.nope(btn, "Tap the pad once per rep");
        F.log(btn, Object.assign({weight:addKg, reps: ex.uni ? 0 : c.n, repsL: ex.uni ? c.L : 0, repsR: ex.uni ? c.R : 0}, more),
          "+"+t+" rep"+(t>1?"s":""), t, () => F.swap(entryView()),
          {beat: !!prev && (ex.uni ? c.L + c.R > prev.repsL + prev.repsR : t > totalReps(prev))});
      });
      show(0);
      return v;
    }
    F.stage.appendChild(entryView());
  }
  return {render};
})();
