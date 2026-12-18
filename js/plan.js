"use strict";
/* =======================================================
   TODAY'S ADVICE (the day after a training day)
   When you open the picker and you trained yesterday, a card
   says which two exercises fit today and why.

   How it decides (research, see SOURCES):
   · Every exercise loads body regions (from its researched
     muscle profile in muscles.js: 2 = main, 1 = helps).
   · A region needs time before it's trained hard again.
     Lower-body, hinge and eccentric/lengthened work (hips,
     thighs, lower back) recovers slower: ~72 h. Upper body,
     trunk and grip: ~48 h (Sousa et al. 2024; ACSM 48 h).
     Fatigue fades linearly over that time; a "sore" tag adds
     to it; a pain log takes the exercise out completely.
   · An exercise is "ready" when its main regions are mostly
     recovered. Among ready ones, the longest-not-done comes
     first (training a muscle ~2×/week beats 1×: Schoenfeld
     2016; total weekly volume matters most: Colquhoun 2018).
   · Two exercises shouldn't compete: no shared main region,
     and not both taxing grip or the lower back (both are
     limiters that fail first and spoil the next lift).
   · Order: explosive/technical first, then big multi-joint,
     then core and carries last (NSCA exercise order).
   All 15 pairs of the six built-in exercises are scored
   every time; custom exercises join if you ticked muscles.
   ======================================================= */
const Plan = (() => {
  const H = 3600e3;
  /* region → recovery hours */
  const REGION = {
    hips:     {n:"hips",            h:72, m:["gluteMax","gluteMed","adductors"]},
    front:    {n:"front thighs",    h:72, m:["vastusLat","vastusMed","rectusFem"]},
    back:     {n:"hamstrings",      h:72, m:["bicepsFem","semiT"]},
    lowback:  {n:"lower back",      h:72, m:["erectors","ql"]},
    push:     {n:"chest & triceps", h:48, m:["pecMajor","antDelt","triceps","serratus"]},
    pull:     {n:"back & biceps",   h:48, m:["lats","teresMajor","rhomboids","midTrap","postDelt","infraspinatus","bicepsBrachii","brachialis"]},
    grip:     {n:"grip",            h:48, m:["forearmFlex","forearmExt","brachiorad"]},
    trunk:    {n:"abs & sides",     h:48, m:["rectusAb","extObl","intObl"]},
    traps:    {n:"upper traps",     h:48, m:["upperTrap"]},
    calves:   {n:"calves",          h:48, m:["gastroc","soleus","tibialis"]},
  };
  const OF = {}; Object.entries(REGION).forEach(([r, x]) => x.m.forEach(m => OF[m] = r));
  /* limiters: shared even as helpers they spoil the second exercise */
  const LIMIT = ["grip", "lowback"];
  /* NSCA order: power → multi-joint lower → multi-joint upper → core / carry */
  const ORDER = {hinge:0, squat:1, pull:2, push:3, core:4, carry:5};
  const SOURCES = [
    ["Sousa et al. 2024, recovery between sessions", "https://pubmed.ncbi.nlm.nih.gov/38689583/"],
    ["Schoenfeld et al. 2016, training frequency", "https://pubmed.ncbi.nlm.nih.gov/27102172/"],
    ["Colquhoun et al. 2018, volume over frequency", "https://pubmed.ncbi.nlm.nih.gov/29324578/"],
    ["NSCA exercise order (HPRC)", "https://www.hprc-online.org/physical-fitness/training-performance/choosing-right-exercises-optimize-your-resistance-training"],
  ];

  const isoOf = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const yesterday = now => { const d = new Date(now); d.setDate(d.getDate()-1); return isoOf(d); };
  const timeOf = e => e.t || new Date(e.date+"T18:00:00").getTime();

  /* region loads of an exercise: {region: 2 main | 1 helps} */
  function loads(ex){
    const p = Muscles.profile(ex); if(!p) return null;
    const out = {};
    Object.entries(p.m).forEach(([m, v]) => { const r = OF[m]; if(r) out[r] = Math.max(out[r]||0, v); });
    return out;
  }

  /* fatigue per region right now: 0 (fresh) … 2+ (just trained hard) */
  function fatigue(now, exs){
    const f = {}, why = {};
    const recent = state.entries.filter(e => now - timeOf(e) < 72*H && now >= timeOf(e) - H);
    exs.forEach(ex => {
      const sets = recent.filter(e => e.ex === ex.id); if(!sets.length) return;
      const L = loads(ex); if(!L) return;
      const lastT = Math.max(...sets.map(timeOf)), hrs = (now - lastT)/H;
      const dose = Math.min(1, sets.length/3);                   // 1–2 sets: lighter dose
      const sore = sets.some(e => (e.tags||[]).includes("sore"));
      Object.entries(L).forEach(([r, v]) => {
        const left = Math.max(0, 1 - hrs/REGION[r].h);
        const x = v * dose * left + (sore && v===2 ? .6*left : 0);
        if(x > (f[r]||0)){ f[r] = x; why[r] = {ex, hrs, sore}; }
      });
    });
    return {f, why};
  }

  /* days since an exercise was done (never: 99) */
  function daysSince(ex, now){
    const last = state.entries.filter(e => e.ex === ex.id).reduce((a, e) => Math.max(a, timeOf(e)), 0);
    return last ? Math.floor((now - last)/(24*H)) : 99;
  }

  /* the whole decision, pure on state: returns null when there's nothing to say */
  function compute(now){
    now = now || Date.now();
    const exs = state.exercises.filter(ex => loads(ex));
    const {f, why} = fatigue(now, exs);
    const hurt = ex => typeof Pain !== "undefined" && Pain.active(ex);
    const cand = exs.map(ex => {
      const L = loads(ex), p = Muscles.profile(ex);
      // readiness: worst main region counts fully, helpers by half
      let worst = 0, block = null;
      Object.entries(L).forEach(([r, v]) => {
        const x = (f[r]||0) * (v===2 ? 1 : .5);
        if(x > worst){ worst = x; block = r; }
      });
      return {ex, L, pattern:p.pattern, days:daysSince(ex, now), worst, block,
        hurt: !!hurt(ex), ready: worst < .75 && !hurt(ex)};
    });
    const ready = cand.filter(c => c.ready);
    // every pair of ready exercises
    const pairs = [];
    for(let i=0;i<ready.length;i++) for(let j=i+1;j<ready.length;j++){
      const a = ready[i], b = ready[j];
      const mainClash = Object.keys(a.L).filter(r => a.L[r]===2 && b.L[r]===2);
      const limitClash = LIMIT.filter(r => a.L[r] && b.L[r] && (a.L[r]===2 || b.L[r]===2));
      const sameP = a.pattern && a.pattern === b.pattern;
      if(mainClash.length || sameP) continue;
      const need = x => Math.min(x.days, 7) - x.worst*3;
      const score = need(a) + need(b) - limitClash.length*4;
      pairs.push({a, b, score, limitClash});
    }
    pairs.sort((p, q) => q.score - p.score);
    const best = pairs[0] || null;
    const ordered = best ? [best.a, best.b].sort((x, y) => (ORDER[x.pattern] ?? 9) - (ORDER[y.pattern] ?? 9)) : (ready.length ? [ready.sort((x,y)=>y.days-x.days)[0]] : []);
    // what to leave today, and why
    const avoid = cand.filter(c => !c.ready).map(c => {
      if(c.hurt) return {ex:c.ex, why:"pain logged", hrs:0};
      const w = why[c.block] || {}, R = REGION[c.block];
      return {ex:c.ex, region:R.n, need:R.h, hrs:Math.round(w.hrs||0), from:w.ex, sore:w.sore};
    });
    return {pick:ordered, pair:best, avoid, cand, fatigue:f, why};
  }

  /* ---------- the card in the picker ---------- */
  const ago = d => d >= 99 ? "not done yet" : d === 0 ? "today" : d === 1 ? "yesterday" : d+" days ago";
  function card(onStart){
    const now = Date.now(), y = yesterday(now);
    if(!state.entries.some(e => e.date === y)) return null;          // only the day after training
    const r = compute(now);
    const box = UI.h("div","pl-card"); box.setAttribute("role","note");
    const pick = r.pick.map(c => c.ex);
    if(!pick.length){
      box.innerHTML = '<div class="pl-k">Today</div><b class="pl-t">Rest or go very light</b>'+
        '<p>Everything you can do here is still recovering from yesterday. A walk or 5 easy reps keep your streak; tomorrow you\'re fresh again.</p>';
    } else {
      const names = pick.map(ex => '<span class="pl-ex" style="--c:'+escapeHTML(ex.color||"#888")+'">'+escapeHTML(ex.name)+'</span>').join(' + ');
      const lines = [];
      r.pick.forEach(c => lines.push(escapeHTML(c.ex.name)+": "+(c.worst < .2 ? "fully rested" : "mostly rested")+", last "+ago(c.days)+"."));
      // the most useful "not today": yesterday's work first
      r.avoid.slice().sort((a, b) => (a.hrs||99) - (b.hrs||99)).slice(0, 2).forEach(a => {
        if(a.why) lines.push(escapeHTML(a.ex.name)+": skip, pain logged.");
        else lines.push(escapeHTML(a.ex.name)+": not today. Your "+a.region+(a.from && a.from.id!==a.ex.id ? " (worked by "+escapeHTML(a.from.name.toLowerCase())+")" : "")+
          (a.sore ? " felt sore and" : "")+" need"+(/s$/.test(a.region) ? "" : "s")+" about "+a.need+" h, it's been "+a.hrs+" h.");
      });
      if(pick.length===2) lines.push("Order: "+escapeHTML(pick[0].name)+" first"+(r.pick[0].pattern==="hinge" ? " (explosive, needs fresh form)" : r.pick[0].pattern==="squat" ? " (big lift, needs fresh legs)" : "")+
        ". Alternate sets if you like: they use different muscles.");
      // a helper limiter still tired from yesterday: expect a little less, that's fine
      r.pick.forEach(c => LIMIT.forEach(x => {
        const w = r.why[x];
        if(c.L[x] && (r.fatigue[x]||0) >= .8 && w && w.ex.id !== c.ex.id)
          lines.push("Your "+REGION[x].n+" still feels yesterday's "+escapeHTML(w.ex.name.toLowerCase())+": "+escapeHTML(c.ex.name.toLowerCase())+" may give a few reps less today. That's fine.");
      }));
      if(r.pair && r.pair.limitClash.length) lines.push("Both use your "+r.pair.limitClash.map(x=>REGION[x].n).join(" and ")+": keep the second one a bit lighter.");
      box.innerHTML = '<div class="pl-k">Today</div><b class="pl-t">'+names+'</b><ul>'+lines.map(l => '<li>'+l+'</li>').join("")+'</ul>';
      const go = UI.h("button","pxbtn ql-wide primary pl-go",'<span class="face">Start with '+escapeHTML(pick[0].name)+'</span>'); go.type = "button";
      go.onclick = () => onStart(pick[0]);
      box.appendChild(go);
    }
    const src = UI.h("details","pl-src");
    src.innerHTML = '<summary>Why this advice?</summary><p>Lower-body, hinge and lower-back work needs about 72 h before training it hard again; chest, back, arms, abs and grip about 48 h. '+
      'Two exercises that need the same main muscles, or both tire your grip or lower back, aren\'t paired. Explosive and big lifts go first, core and carries last.</p>'+
      SOURCES.map(([t, u]) => '<a href="'+u+'" target="_blank" rel="noopener">'+t+'</a>').join("");
    box.appendChild(src);
    record(r, pick);
    return box;
  }

  /* ---------- kept in your data (and backup), so a later review can see advice vs. what you did ---------- */
  function record(r, pick){
    const today = todayISO();
    state.advice = state.advice || [];
    if(state.advice.some(a => a.date === today)) return;      // once a day: the first advice counts
    state.advice.push({date:today, t:Date.now(), pick:pick.map(ex => ex.id),
      avoid:r.avoid.map(a => ({ex:a.ex.id, why:a.why || (a.region+" "+a.hrs+"/"+a.need+" h")}))});
    if(state.advice.length > 400) state.advice = state.advice.slice(-400);
    save(true);
  }

  return {compute, card, loads, REGION, SOURCES};
})();
