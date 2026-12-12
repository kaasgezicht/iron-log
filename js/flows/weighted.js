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
    const squat = ex.kind==="goblet_squat" || /squat|lunge/i.test(ex.name||"");      // goblet squats: Pip squats instead of swinging
    const goblet = squat && (isKB || ex.kind==="goblet_squat");                      // bell at the chest
    const F = UI.flow(ex, body, ctx, goblet ? {hold:"gobletHold", work:"goblet"} : squat ? {hold:"squatHold", work:"squat"} : isKB ? {hold:"kbHold", work:"kbSwing"} : {hold:"dbHold", work:"dbCurl"});
    const prev = F.sessSets().slice(-1)[0] || QL.lastEntry(ex.id);
    const fresh = !F.sessSets().length;
    const start = {
      kg: fresh ? Goals.startKg(ex, prev ? prev.weight : (isKB ? 16 : 20)) : prev.weight,
      reps: fresh && ex.tryNext && ex.tryNext.reps && !ex.uni ? ex.tryNext.reps : prev ? (ex.uni ? 0 : totalReps(prev)) : 10,
      repsL: prev ? (prev.repsL || totalReps(prev)) : 10,
      repsR: prev ? (prev.repsR || totalReps(prev)) : 10,
    };
    // hurt last time: start one step lighter
    if(fresh && F.hurt && start.kg > step) start.kg = Math.round((start.kg - step)*100)/100;
    F.pip.kb = kbRadius(start.kg);

    let kgS, repS, repL, repR, sameChip;
    function entryView(){
      const v = UI.h("div","fl-entry");
      kgS = UI.stepper({label:"Weight", unit:"kg", value:start.kg, step, min:0, max:500, decimals:2, big:true,
        onChange:(x,d)=>{ start.kg = x; F.pip.kb = kbRadius(x); F.pip.redraw(); live();
          Juice.anim(F.cv, [{transform:`translateY(${d>0?3:-2}px) scaleY(${d>0?.96:1.03})`},{transform:"none"}], "bouncy"); same(); }});
      v.appendChild(kgS.el);
      const back = F.backChip(start.kg, kg => { kgS.set(kg); start.kg = kg; F.pip.kb = kbRadius(kg); F.pip.redraw(); live(); same(); });
      if(back) v.appendChild(back);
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
      sameChip.onclick = () => { if(!prev) return; kgS.set(prev.weight); start.kg = prev.weight; F.pip.kb = kbRadius(prev.weight); F.pip.redraw();
        if(ex.uni){ repL.set(prev.repsL); repR.set(prev.repsR); start.repsL = prev.repsL; start.repsR = prev.repsR; }
        else { repS.set(totalReps(prev)); start.reps = totalReps(prev); }
        Juice.sfx("whoosh"); same(); };
      v.appendChild(sameChip);
      F.extras(v, (btn, more) => {
        const reps = ex.uni ? start.repsL + start.repsR : start.reps;
        if(reps<=0) return F.nope(btn, "Add at least one rep");
        F.log(btn, Object.assign({weight:start.kg, reps: ex.uni ? 0 : start.reps,
          repsL: ex.uni ? start.repsL : 0, repsR: ex.uni ? start.repsR : 0}, more),
          start.kg ? "+"+Math.round(start.kg*reps)+" kg moved" : "+"+reps+" reps", reps,
          () => { F.swap(entryView()); same(); live(); },
          {beat: !!prev && start.kg*reps > (prev.weight||0)*totalReps(prev) && start.kg >= (prev.weight||0)});
      });
      return v;
    }
    /* the goal bar shows the weight being used; reps count once the set is logged */
    const live = () => F.goal({weight:start.kg});
    function same(){
      if(!prev || !sameChip) return;
      const differs = ex.uni ? (start.kg!==prev.weight || start.repsL!==prev.repsL || start.repsR!==prev.repsR)
                             : (start.kg!==prev.weight || start.reps!==totalReps(prev));
      if(differs===!sameChip.hidden) return;
      sameChip.hidden = !differs;
      if(differs) Juice.anim(sameChip, [{opacity:0, transform:"scale(.7)"},{opacity:1, transform:"none"}], "bouncy");
    }
    F.stage.appendChild(entryView()); same(); live();
  }
  return {render};
})();
