"use strict";
/* =======================================================
   UPGRADE GOALS (PLAN.md 4f)
   You decide what earns the next step: "50 swings in one
   workout at 16 kg → 20 kg". Hit it in two workouts (or
   once, per exercise) and the upgrade unlocks. It's a
   permission, not an obligation: going back down is free.
   ex.goal = {type, target, sets, kg, next, nextText, confirm, hits:[sessionIds]}
   ex.upgrades = [{date, from, to, text}]
   ex.startKg  = the weight the next workout starts at after an unlock
   ======================================================= */
const Goals = (() => {
  const TYPES = {
    sessionReps: {label:"Reps in one workout", short:"reps", time:false},
    setReps:     {label:"Reps in one set",     short:"reps in a set", time:false},
    setsReps:    {label:"Sets × reps",          short:"sets", time:false},
    sessionSec:  {label:"Time in one workout",  short:"total", time:true},
    setSec:      {label:"Time in one set",      short:"in a set", time:true},
  };
  const typesFor = ex => isTimed(ex) ? ["sessionSec","setSec"] : ["sessionReps","setReps","setsReps"];
  const stepOf = ex => ex.kgStep || (Pixel.iconFor(ex)==="kettlebell" || Pixel.iconFor(ex)==="farmer" ? 4 : 2.5);

  /* sensible starting points for the default exercises */
  function defaults(ex, kg){
    const k = Pixel.iconFor(ex), st = stepOf(ex);
    const base = {kg:kg||0, next:(kg||0) + st, nextText:"", confirm:2, hits:[]};
    if(isTimed(ex)) return Object.assign(base, {type:"sessionSec", target:240});
    if(k==="kettlebell") return Object.assign(base, {type:"sessionReps", target:50});
    if(k==="pushup") return Object.assign(base, {type:"setsReps", sets:3, target:15, next:(kg||0)+5});
    if(k==="pullup") return Object.assign(base, {type:"setsReps", sets:3, target:8, next:(kg||0)+2.5});
    if(k==="abwheel") return Object.assign(base, {type:"setsReps", sets:3, target:10, next:kg||0, nextText:"Standing rollouts"});
    return Object.assign(base, {type:"setsReps", sets:3, target:10});
  }

  const repsOf = (ex, e) => ex.uni && (e.repsL || e.repsR) ? Math.min(e.repsL, e.repsR) : totalReps(e);
  const secOf  = (ex, e) => ex.uni && (e.secL || e.secR) ? Math.min(e.secL, e.secR) : totalSec(e);

  /* progress over the sets of one workout; `live` is the set being done right now */
  function progress(ex, sets, live){
    const g = ex.goal; if(!g) return null;
    const all = sets.concat(live ? [live] : []).filter(e => (e.weight||0) >= g.kg - 1e-6);
    let done = 0, target = g.target;
    if(g.type==="sessionReps") done = all.reduce((a,e)=>a+totalReps(e), 0);
    else if(g.type==="setReps") done = all.reduce((a,e)=>Math.max(a, repsOf(ex,e)), 0);
    else if(g.type==="setsReps"){ done = all.filter(e=>repsOf(ex,e) >= g.target).length; target = g.sets||3; }
    else if(g.type==="sessionSec") done = all.reduce((a,e)=>a+totalSec(e), 0);
    else if(g.type==="setSec"){
      // one-handed: the goal is per hand. Progress fills half per hand, reached when both hands made it in the same set
      if(ex.uni && all.some(e => e.secL || e.secR)){
        const best = all.reduce((b, e) => { const f = Math.min(1, (e.secL||0)/target)/2 + Math.min(1, (e.secR||0)/target)/2; return !b || f > b.f ? {e, f} : b; }, null);
        const e = best.e, L = e.secL||0, R = e.secR||0;
        return {done: Math.min(L, R), target, frac: best.f, reached: L >= target && R >= target, L, R};
      }
      done = all.reduce((a,e)=>Math.max(a, secOf(ex,e)), 0);
    }
    return {done, target, frac: Math.min(1, target ? done/target : 0), reached: done >= target};
  }

  const kgText = v => (+(+v).toFixed(2))+" kg";
  // bodyweight exercises: the weight is *added* weight, so "+5 kg"
  const nextText = (g, ex) => g.nextText || ((ex && ex.bw ? "+" : "")+kgText(g.next));
  const amount = (g, v) => TYPES[g.type].time ? fmtTime(Math.round(v)) : String(Math.round(v));
  function describe(ex){
    const g = ex.goal; if(!g) return "";
    const at = g.kg ? " at "+kgText(g.kg) : "";
    if(g.type==="setsReps") return (g.sets||3)+" × "+g.target+at;
    if(g.type==="sessionReps") return g.target+" reps in a workout"+at;
    if(g.type==="setReps") return g.target+" reps in one set"+at;
    if(g.type==="sessionSec") return fmtTime(g.target)+" in a workout"+at;
    return fmtTime(g.target)+(ex.uni ? " per hand" : " in one set")+at;
  }
  /* the bar's text: "🎯 38 / 50 reps at 16 kg → 20 kg · ✓ 1 of 2" */
  function barText(ex, p){
    const g = ex.goal, unit = g.type==="setsReps" ? " sets of "+g.target : g.type==="sessionReps" ? " reps" : g.type==="setReps" ? " reps in a set" : "";
    const hits = g.confirm>1 ? " · "+(g.hits.length ? "✓ " : "")+g.hits.length+" of "+g.confirm : "";
    if(p.L != null) return "L "+amount(g, Math.min(p.L, p.target))+(p.L >= p.target ? " ✓" : "")+" · R "+amount(g, Math.min(p.R, p.target))+(p.R >= p.target ? " ✓" : "")+
      " / "+amount(g, p.target)+" each"+(g.kg ? " at "+kgText(g.kg) : "")+" → "+nextText(g, ex)+hits;
    return amount(g, p.done)+" / "+amount(g, p.target)+unit+(g.kg ? " at "+(ex.bw ? "+" : "")+kgText(g.kg) : "")+" → "+nextText(g, ex)+hits;
  }

  /* after logging: did this workout reach the goal? returns {hit, unlocked, left} */
  function check(ex, session){
    const g = ex.goal; if(!g || !session) return null;
    const p = progress(ex, Sessions.setsOf(session).filter(e=>e.ex===ex.id));
    if(!p.reached || g.hits.includes(session.id)) return null;
    g.hits.push(session.id);
    const unlocked = g.hits.length >= (g.confirm||1);
    save(true);
    return {hit:true, unlocked, left: Math.max(0, (g.confirm||1) - g.hits.length)};
  }
  function unlock(ex){
    const g = ex.goal, from = g.kg, to = g.next, text = g.nextText||"";
    (ex.upgrades = ex.upgrades||[]).push({date: todayISO(), from, to, text: g.nextText||""});
    if(to > from) ex.startKg = to;
    g.kg = to; g.next = to + (to - from || stepOf(ex)); g.hits = [];
    if(g.nextText){ g.nextText = ""; g.next = to + stepOf(ex); }
    save(true);
    return {from, to, text};
  }
  /* "↺ back to 16 kg": the goal simply re-targets the weight you use */
  function stepBack(ex){
    const u = (ex.upgrades||[]).slice(-1)[0];
    if(ex.goal && u){ ex.goal.kg = u.from; ex.goal.next = u.to; ex.goal.hits = []; }
    delete ex.startKg; save(true);
  }
  /* the weight the first set of a workout starts at */
  function startKg(ex, prevKg){ return ex.startKg!=null ? ex.startKg : prevKg; }
  function usedStart(ex, kg){ if(ex.startKg!=null && kg >= ex.startKg - 1e-6){ delete ex.startKg; save(true); } }

  /* ---------- the goal sheet (editor) ---------- */
  function editor(ex, kgNow, onDone){
    const host = document.getElementById("ql");
    const g = ex.goal ? JSON.parse(JSON.stringify(ex.goal)) : defaults(ex, kgNow||0);
    const sheet = UI.h("div","goal-sheet"); sheet.dataset.noswipe = "1";
    sheet.setAttribute("role","dialog"); sheet.setAttribute("aria-label","Upgrade goal");
    const card = UI.h("div","goal-card");
    card.innerHTML = '<div class="ql-title">🎯 Upgrade goal</div><div class="ql-sub">'+escapeHTML(ex.name)+'. Hit it and the next step unlocks. You can always step back down.</div>';
    sheet.appendChild(card);

    const types = UI.h("div","tags goal-types");
    const body = UI.h("div","goal-body");
    typesFor(ex).forEach(t=>{
      const b = UI.h("button","tag", TYPES[t].label); b.type = "button"; b.setAttribute("aria-pressed", g.type===t);
      b.onclick = () => { g.type = t; if(t==="setsReps" && !g.sets) g.sets = 3;
        if(TYPES[t].time && g.target < 15) g.target = 60;
        types.querySelectorAll(".tag").forEach(x=>x.setAttribute("aria-pressed", x===b)); Juice.sfx("tap"); fields(); };
      types.appendChild(b);
    });
    card.append(UI.h("div","fl-q","What counts"), types, body);

    function fields(){
      body.innerHTML = "";
      const T = TYPES[g.type];
      if(g.type==="setsReps"){
        const row = UI.h("div","stp-pair");
        row.append(UI.stepper({label:"Sets", value:g.sets||3, min:1, max:20, onChange:v=>g.sets=v}).el,
                   UI.stepper({label:"Reps each", value:g.target, min:1, max:500, onChange:v=>g.target=v}).el);
        body.appendChild(row);
      } else if(T.time){
        const hint = UI.h("div","goal-hint", "= "+fmtTime(g.target));
        body.append(UI.stepper({label: T.label+" (seconds)", unit:"s", value:g.target, step:15, min:15, max:7200,
          onChange:v=>{ g.target = v; hint.textContent = "= "+fmtTime(v); }}).el, hint);
      } else {
        body.appendChild(UI.stepper({label:T.label, unit:"reps", value:g.target, step: g.type==="sessionReps" ? 5 : 1, min:1, max:2000, big:true, onChange:v=>g.target=v}).el);
      }
      if(usesWeight(ex)){
        const row = UI.h("div","stp-pair");
        row.append(UI.stepper({label: ex.bw ? "At added kg" : "At", unit:"kg", value:g.kg, step:stepOf(ex), min:0, max:500, decimals:2, onChange:v=>g.kg=v}).el,
                   UI.stepper({label:"Unlocks", unit:"kg", value:g.next, step:stepOf(ex), min:0, max:500, decimals:2, onChange:v=>g.next=v}).el);
        body.appendChild(row);
      }
      const txt = UI.h("input","goal-text"); txt.placeholder = "Or name the next step (e.g. standing rollouts)";
      txt.value = g.nextText||""; txt.oninput = () => g.nextText = txt.value.trim();
      txt.setAttribute("aria-label","Next step, in words");
      body.appendChild(txt);
      const conf = UI.h("div","tags");
      [[2,"Hit it in 2 workouts"],[1,"Hit it once"]].forEach(([n,l])=>{
        const b = UI.h("button","tag", l); b.type = "button"; b.setAttribute("aria-pressed", (g.confirm||2)===n);
        b.onclick = () => { g.confirm = n; conf.querySelectorAll(".tag").forEach(x=>x.setAttribute("aria-pressed", x===b)); Juice.sfx("tap"); };
        conf.appendChild(b);
      });
      body.append(UI.h("div","fl-q","Unlock after"), conf);
    }
    fields();

    const save_ = UI.h("button","pxbtn ql-wide primary",'<span class="face">Save goal</span>'); save_.type = "button";
    const del = UI.h("button","linkbtn","Remove goal"); del.type = "button"; del.hidden = !ex.goal;
    const cancel = UI.h("button","linkbtn","Cancel"); cancel.type = "button";
    const close = () => { Juice.anim(sheet, [{opacity:1},{opacity:0}], "snappy", {fill:"forwards"}).finished.then(()=>sheet.remove()); onDone && onDone(); };
    save_.onclick = () => {
      if(ex.goal && (ex.goal.type!==g.type || ex.goal.target!==g.target || ex.goal.kg!==g.kg)) g.hits = [];
      ex.goal = g; save(true); Juice.press(save_, "select", "success"); close();
    };
    del.onclick = () => { delete ex.goal; save(true); Juice.sfx("back"); close(); };
    cancel.onclick = () => { Juice.sfx("tap"); close(); };
    const btns = UI.h("div","goal-btns"); btns.append(save_, del, cancel);
    card.appendChild(btns);
    sheet.onclick = ev => { if(ev.target===sheet) cancel.onclick(); };
    host.appendChild(sheet);
    Juice.anim(card, [{transform:"translateY(40px)", opacity:0},{transform:"none", opacity:1}], "bouncy");
  }

  /* ---------- the unlock moment ---------- */
  function celebrate(ex, u, md){
    const pop = UI.h("div","streakpop upgradepop"); pop.setAttribute("role","status");
    const big = UI.h("canvas","px"), small = UI.h("canvas","px");
    const kind = Pixel.iconFor(ex)==="farmer" || Pixel.iconFor(ex)==="kettlebell" ? "kettlebell" : Pixel.iconFor(ex);
    Pixel.paint(small, Pixel.icon(kind, ex.color)); Pixel.paint(big, Pixel.icon(kind, ex.color));
    const icons = UI.h("div","up-icons"); icons.append(small, UI.h("span","up-arrow","→"), big);
    pop.append(UI.h("b",null,"Upgrade unlocked"), icons,
      UI.h("span",null, escapeHTML(u.text || (kgText(u.from)+" → "+kgText(u.to)))),
      UI.h("em",null, escapeHTML(Coach.line("upgrade", md, {next: u.text || kgText(u.to)}))));
    document.body.appendChild(pop);
    Juice.sfx("yay"); setTimeout(()=>Juice.sfx("ready"), 350); Juice.haptic("success");
    const r = pop.getBoundingClientRect();
    Juice.confetti(r.left + r.width/2, r.top + 20, ["#FFD23F","#FFFFFF", ex.color, "#3DDC97"], 60);
    Juice.anim(big, [{transform:"scale(.6)"},{transform:"scale(1.35)"},{transform:"scale(1.2)"}], "bouncy", {delay:250, fill:"forwards"});
    const a = pop.animate([{opacity:0, transform:"translate(-50%,-50%) scale(.4)"},{opacity:1, transform:"translate(-50%,-50%) scale(1.06)", offset:.08},
      {opacity:1, transform:"translate(-50%,-50%) scale(1)", offset:.14},{opacity:1, transform:"translate(-50%,-50%) scale(1)", offset:.9},
      {opacity:0, transform:"translate(-50%,-60%) scale(.9)"}], {duration:3400, easing:"ease-out"});
    a.onfinish = () => pop.remove(); pop.onclick = () => pop.remove();
  }

  return {TYPES, typesFor, defaults, progress, describe, barText, check, unlock, stepBack, startKg, usedStart, editor, celebrate, kgText, nextText};
})();
