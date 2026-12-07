"use strict";
/* =======================================================
   FLOW A: weight × reps (e.g. kettlebell swings)
   ======================================================= */
const Flows = window.Flows || (window.Flows = {});

Flows.weighted = (() => {
  const kbRadius = kg => Math.max(2, Math.min(3.8, 1.9 + kg*0.055));

  function render(ex, body, ctx){
    const isKB = Pixel.iconFor(ex)==="kettlebell";
    const step = ex.kgStep || (isKB ? 4 : 1);
    const sess = ctx.session();
    const sessSets = () => Sessions.setsOf(ctx.session()).filter(e=>e.ex===ex.id);
    const prev = sessSets().slice(-1)[0] || QL.lastEntry(ex.id);
    const start = {
      kg: prev ? prev.weight : (isKB ? 16 : 20),
      reps: prev ? (ex.uni ? 0 : totalReps(prev)) : 10,
      repsL: prev ? (prev.repsL || totalReps(prev)) : 10,
      repsR: prev ? (prev.repsR || totalReps(prev)) : 10,
    };

    body.innerHTML = "";
    const wrap = UI.h("div","fl");
    const pipsBox = UI.h("div","fl-top");
    const scene = UI.h("div","scene");
    const cv = UI.h("canvas","px scene-c"); cv.setAttribute("aria-hidden","true");
    scene.appendChild(cv); scene.appendChild(UI.h("div","scene-floor"));
    const stage = UI.h("div","fl-stage");
    wrap.append(pipsBox, scene, stage);
    body.appendChild(wrap);

    const pip = Pixel.mascot(cv, {w:40, h:38, clip: isKB ? "kbHold" : "dbHold", kb: kbRadius(start.kg), still: !Juice.fx().idle});
    const restClip = isKB ? "kbHold" : "dbHold", workClip = isKB ? "kbSwing" : "dbCurl";

    function renderPips(){
      const n = sessSets().length;
      pipsBox.innerHTML = ""; pipsBox.appendChild(UI.setPips(n, n ? "Set "+(n+1)+" next" : "First set"));
      return pipsBox.firstChild;
    }
    renderPips();

    /* ---------- entry view ---------- */
    let kgS, repS, repL, repR, feel, tags, sameChip;
    function entryView(){
      const v = UI.h("div","fl-entry");
      kgS = UI.stepper({label:"Weight", unit:"kg", value:start.kg, step, min:0, max:500, decimals:2, big:true,
        onChange:(x,d)=>{ start.kg = x; pip.kb = kbRadius(x); pip.redraw();
          Juice.anim(cv, [{transform:`translateY(${d>0?3:-2}px) scaleY(${d>0?.96:1.03})`},{transform:"none"}], "bouncy"); same(); }});
      v.appendChild(kgS.el);
      if(ex.uni){
        const row = UI.h("div","stp-pair");
        repL = UI.stepper({label:"Reps left", value:start.repsL, onChange:x=>{ start.repsL = x; same(); }});
        repR = UI.stepper({label:"Reps right", value:start.repsR, onChange:x=>{ start.repsR = x; same(); }});
        row.append(repL.el, repR.el); v.appendChild(row);
      } else {
        repS = UI.stepper({label:"Reps", value:start.reps, big:true, onChange:x=>{ start.reps = x; same(); }});
        v.appendChild(repS.el);
      }
      sameChip = UI.h("button","tag same","↺ same as last time"); sameChip.type = "button"; sameChip.hidden = true;
      sameChip.onclick = () => { if(!prev) return; kgS.set(prev.weight); start.kg = prev.weight; pip.kb = kbRadius(prev.weight); pip.redraw();
        if(ex.uni){ repL.set(prev.repsL); repR.set(prev.repsR); start.repsL = prev.repsL; start.repsR = prev.repsR; }
        else { repS.set(totalReps(prev)); start.reps = totalReps(prev); }
        Juice.sfx("whoosh"); same(); };
      v.appendChild(sameChip);
      const fl = UI.h("div","fl-q","How did it feel?");
      feel = UI.feelPicker(0);
      tags = UI.tagsNote();
      v.append(fl, feel.el, tags.el);
      const log = UI.h("button","pxbtn ql-wide primary logbtn",'<span class="face">Log set ✓</span>');
      log.type = "button"; log.onclick = () => doLog(log);
      v.appendChild(log);
      return v;
    }
    function same(){
      if(!prev || !sameChip) return;
      const differs = ex.uni ? (start.kg!==prev.weight || start.repsL!==prev.repsL || start.repsR!==prev.repsR)
                             : (start.kg!==prev.weight || start.reps!==totalReps(prev));
      if(differs===!sameChip.hidden) return;
      sameChip.hidden = !differs;
      if(differs) Juice.anim(sameChip, [{opacity:0, transform:"scale(.7)"},{opacity:1, transform:"none"}], "bouncy");
    }

    /* ---------- log! ---------- */
    let busy = false;
    function doLog(btn){
      if(busy) return;
      const reps = ex.uni ? start.repsL + start.repsR : start.reps;
      if(reps<=0){ Juice.anim(btn, [{transform:"translateX(-6px)"},{transform:"translateX(6px)"},{transform:"none"}], "bouncy");
        Juice.sfx("back"); toast("Add at least one rep"); return; }
      busy = true;
      const s = ctx.ensureSession();
      const e = normalizeEntry({date:todayISO(), ex:ex.id, weight:start.kg,
        reps: ex.uni ? 0 : start.reps, repsL: ex.uni ? start.repsL : 0, repsR: ex.uni ? start.repsR : 0,
        feel: feel.get(), tags: tags.tags(), note: tags.note(), session: s.id, t: Date.now()});
      commit(e, true);

      // reward moment
      btn.classList.add("down"); setTimeout(()=>btn.classList.remove("down"), 120);
      Juice.sfx("log"); Juice.haptic("success");
      const r = btn.getBoundingClientRect();
      Juice.confetti(r.left + r.width/2, r.top + 6, [ex.color, "#FFFFFF", "#FFD23F", Pixel.shade(ex.color, .4)], 40);
      UI.floater(start.kg ? "+"+Math.round(start.kg*reps)+" kg moved" : "+"+reps+" reps", r.left + r.width/2, r.top - 18, ex.color);
      UI.popLastPip(renderPips());
      const swings = Math.min(3, Math.max(1, reps));
      pip.play(workClip, {once:true, loops:swings, then:"cheer"});
      setTimeout(()=>{ if(pip.clip==="cheer") pip.play(restClip); }, Pixel.CLIPS[workClip].dur*swings + 1500);
      setTimeout(()=>{ restView(e); busy = false; }, 420);
    }

    /* ---------- rest view ---------- */
    function restView(e){
      const v = UI.h("div","fl-rest");
      const n = sessSets().length;
      v.innerHTML = '<div class="fl-done">Set '+n+' ✓ <b>'+escapeHTML(QL.describe(e, ex))+'</b></div>';
      const timer = UI.rest(ex.restSec || 90);
      v.appendChild(timer.el);
      const next = UI.h("button","pxbtn ql-wide primary",'<span class="face">Next set →</span>');
      const other = UI.h("button","pxbtn ql-wide",'<span class="face">Other exercise</span>');
      const done = UI.h("button","pxbtn ql-wide good",'<span class="face">Finish workout ✓</span>');
      [next, other, done].forEach(b=>b.type="button");
      next.onclick = () => { timer.stop(); Juice.press(next, "select", "select"); swap(entryView()); same(); pip.play(restClip); };
      other.onclick = () => { timer.stop(); Juice.sfx("select"); ctx.goPicker(); };
      done.onclick = () => { timer.stop(); Juice.sfx("select"); ctx.goFinish(); };
      v.append(next, other, done);
      swap(v);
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

    stage.appendChild(entryView()); same();
  }
  return {render};
})();
