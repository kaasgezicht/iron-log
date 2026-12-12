"use strict";
/* =======================================================
   MOTIVATION LAYER (PLAN.md section 4, session 7)
   Personal records, lifetime totals with fun comparisons,
   stickers, the "try a bit more?" suggestion and the Stats
   sheet (totals, mood chart, records, sticker book).
   Everything here only ever goes up: nothing is taken away.
   ======================================================= */
const Motiv = (() => {
  const S = () => state.settings;
  const repsOf = (ex, e) => ex && ex.uni && (e.repsL || e.repsR) ? Math.min(e.repsL, e.repsR) : totalReps(e);
  const secOf  = (ex, e) => ex && ex.uni && (e.secL || e.secR) ? Math.min(e.secL, e.secR) : totalSec(e);
  const vol = e => (e.weight||0) * totalReps(e);
  const kg = v => (+(+v).toFixed(2))+" kg";
  const big = v => Math.round(v).toLocaleString("en-US");
  const earlier = (a, b) => a.date < b.date || (a.date===b.date && (a.t||0) < (b.t||0));
  const max = (list, f) => list.reduce((m, x) => Math.max(m, f(x)), 0);

  /* ---------- personal records ----------
     A record needs something to beat: the first time you do an exercise is
     a "first", not a record. */
  function setPRs(e, pool){
    const ex = byId(e.ex); if(!ex) return [];
    const before = (pool || state.entries).filter(x => x.ex===e.ex && x.id!==e.id && earlier(x, e));
    if(!before.length) return [];
    const out = [];
    const r = repsOf(ex, e), t = secOf(ex, e);
    if(e.weight > 0 && e.weight > max(before, x=>x.weight||0)) out.push({k:"weight", ex, text:"heaviest "+ex.name.toLowerCase()+": "+kg(e.weight), short:"heaviest: "+kg(e.weight)});
    else if(r > 0){
      const same = before.filter(x => (x.weight||0) >= (e.weight||0) - 1e-6 && repsOf(ex, x) > 0);
      if(same.length && r > max(same, x=>repsOf(ex, x)))
        out.push({k:"reps", ex, text:"most reps in a set"+(e.weight ? " at "+kg(e.weight) : "")+": "+r, short:"most reps: "+r});
    }
    if(t > 0){
      const timed = before.filter(x => secOf(ex, x) > 0);
      if(timed.length && t > max(timed, x=>secOf(ex, x))) out.push({k:"time", ex, text:"longest "+ex.name.toLowerCase()+": "+fmtTime(Math.round(t)), short:"longest: "+fmtTime(Math.round(t))});
    }
    if(vol(e) > 0){
      const vs = before.filter(x => vol(x) > 0);
      if(vs.length && vol(e) > max(vs, vol)) out.push({k:"volume", ex, text:"best set: "+kg(e.weight)+" × "+totalReps(e)+" = "+big(vol(e))+" kg", short:"best set: "+big(vol(e))+" kg"});
    }
    return out;
  }

  /* workouts: entries grouped by session (classic-mode sets by day) */
  const groupKey = e => e.session || ("day:"+e.date);
  function groups(filter){
    const g = {};
    state.entries.forEach(e => { if(filter && !filter(e)) return; (g[groupKey(e)] = g[groupKey(e)] || []).push(e); });
    return g;
  }
  /* records for a whole workout: biggest workout per exercise, most reps overall */
  function sessionPRs(s){
    const sets = Sessions.setsOf(s); if(!sets.length) return [];
    const out = [], seen = {};
    // set records, judged against everything logged before each set; keep the last per kind
    sets.forEach(e => setPRs(e).forEach(p => { seen[p.ex.id+p.k] = p; }));
    Object.values(seen).forEach(p => out.push(p));
    const start = sets.reduce((m,e)=>Math.min(m, e.t||Infinity), Infinity);
    const isBefore = e => !sets.includes(e) && (e.t ? e.t < start : e.date <= s.date);
    const by = {}; sets.forEach(e => (by[e.ex] = by[e.ex] || []).push(e));
    Object.keys(by).forEach(id => {
      const ex = byId(id); if(!ex) return;
      const old = Object.values(groups(e => e.ex===id && isBefore(e)));
      if(!old.length) return;
      const now = by[id];
      const sum = (list, f) => list.reduce((a,e)=>a+f(e), 0);
      const R = sum(now, totalReps), K = sum(now, vol), T = sum(now, totalSec);
      if(R > 0 && R > max(old, g=>sum(g, totalReps))) out.push({k:"wReps", ex, text:"biggest "+ex.name.toLowerCase()+" workout: "+R+" reps", short:"workout: "+R+" reps"});
      if(K > 0 && K > max(old, g=>sum(g, vol))) out.push({k:"wKg", ex, text:"most kg moved in a workout ("+ex.name.toLowerCase()+"): "+big(K)+" kg", short:"workout: "+big(K)+" kg"});
      if(T > 0 && T > max(old, g=>sum(g, totalSec))) out.push({k:"wTime", ex, text:"most "+ex.name.toLowerCase()+" time in a workout: "+fmtTime(Math.round(T)), short:"workout: "+fmtTime(Math.round(T))});
    });
    const all = Object.values(groups(isBefore));
    const R = sets.reduce((a,e)=>a+totalReps(e), 0);
    if(all.length && R > 0 && R > max(all, g=>g.reduce((a,e)=>a+totalReps(e),0)))
      out.push({k:"sReps", ex:null, text:"most reps in one workout: "+R, short:"most reps in a workout: "+R});
    return out;
  }
  /* all-time bests per exercise, for the Stats sheet */
  function records(ex){
    const list = state.entries.filter(e => e.ex===ex.id); if(!list.length) return [];
    const out = [];
    const hw = max(list, e=>e.weight||0); if(hw) out.push(["Heaviest", kg(hw)]);
    const top = list.reduce((b,e)=> repsOf(ex,e) > (b ? repsOf(ex,b) : 0) ? e : b, null);
    if(top) out.push(["Most reps in a set", repsOf(ex, top)+(top.weight ? " at "+kg(top.weight) : "")]);
    const bv = list.reduce((b,e)=> vol(e) > (b ? vol(b) : 0) ? e : b, null);
    if(bv) out.push(["Best set", kg(bv.weight)+" × "+totalReps(bv)+" = "+big(vol(bv))+" kg"]);
    const lt = max(list, e=>secOf(ex, e)); if(lt) out.push(["Longest set", fmtTime(Math.round(lt))]);
    const gs = Object.values(groups(e => e.ex===ex.id));
    const wr = max(gs, g=>g.reduce((a,e)=>a+totalReps(e),0)); if(wr) out.push(["Biggest workout", wr+" reps"]);
    const wk = max(gs, g=>g.reduce((a,e)=>a+vol(e),0)); if(wk) out.push(["Most kg in a workout", big(wk)+" kg"]);
    const wt = max(gs, g=>g.reduce((a,e)=>a+totalSec(e),0)); if(wt && lt) out.push(["Most time in a workout", fmtTime(Math.round(wt))]);
    return out;
  }

  /* ---------- the trophy moment, right after logging a record set ---------- */
  function trophy(scene, pr, md){
    const t = UI.h("div","trophy"); t.setAttribute("role","status");
    const cv = UI.h("canvas","px"); Pixel.paint(cv, Pixel.icon("trophy", "#FFFFFF"));
    t.append(cv, UI.h("span", null, "<b>New record</b>"+escapeHTML(pr.short)));
    scene.appendChild(t);
    Juice.sfx("yay"); Juice.haptic("success");
    if(md!=="gentle" && Juice.fx().shake) Juice.shake(scene);
    const a = t.animate([{transform:"translate(-50%,-60px)", opacity:0},{transform:"translate(-50%,6px)", opacity:1, offset:.12},
      {transform:"translate(-50%,0)", opacity:1, offset:.18},{transform:"translate(-50%,0)", opacity:1, offset:.88},{transform:"translate(-50%,-10px)", opacity:0}],
      {duration: Juice.reduced() ? 2400 : 3600, easing:"ease-out"});
    a.onfinish = () => t.remove();
  }

  /* ---------- lifetime totals with fun comparisons ---------- */
  const CMP = {
    kg:   [[4,"a cat","🐈"],[30,"a big dog","🐕"],[75,"a person","🧍"],[250,"a piano","🎹"],[600,"a grizzly bear","🐻"],
           [1500,"a car","🚗"],[6000,"an elephant","🐘"],[12000,"a city bus","🚌"],[150000,"a blue whale","🐋"],[400000,"a jumbo jet","✈️"]],
    reps: [[294,"the Leaning Tower of Pisa's stairs","🏛️"],[1665,"the Eiffel Tower's stairs","🗼"],[2909,"the Burj Khalifa's stairs","🏙️"]],
    sec:  [[200,"a pop song","🎵"],[1320,"a sitcom episode","📺"],[5400,"a football match","⚽"],[41000,"all three Lord of the Rings films (extended)","💍"]],
    m:    [[105,"a football pitch","⚽"],[330,"the Eiffel Tower, tip to toe","🗼"],[2737,"the Golden Gate Bridge","🌉"],[42195,"a marathon","🏃"]],
  };
  function compare(kind, v){
    const list = CMP[kind]; if(!v || !list) return null;
    let it = list[0]; list.forEach(x => { if(v >= x[0]) it = x; });
    const n = v / it[0];
    const ns = n < 1 ? (n < .5 ? "almost half" : "more than half of") : n < 10 ? (+n.toFixed(1))+" ×" : Math.round(n)+" ×";
    return {emoji: it[2], text: ns+" "+it[1]};
  }
  function totals(){
    const E = state.entries;
    const workouts = Object.keys(groups()).length;
    const days = new Set(E.map(e=>e.date)).size;
    return {workouts, days,
      kg: E.reduce((a,e)=>a+vol(e), 0), reps: E.reduce((a,e)=>a+totalReps(e), 0),
      sec: E.reduce((a,e)=>a+totalSec(e), 0), m: E.reduce((a,e)=>a+(e.dist||0), 0)};
  }
  const fmtKg = v => v >= 10000 ? (+(v/1000).toFixed(1))+" t" : big(v)+" kg";
  const fmtLong = s => s >= 3600 ? Math.floor(s/3600)+" h "+Math.round(s%3600/60)+" min" : fmtTime(Math.round(s));
  const fmtM = m => m >= 1000 ? (+(m/1000).toFixed(2))+" km" : big(m)+" m";
  /* count a number up (0 → value, 600 ms ease-out); fmt formats each frame */
  function countUp(el, v, fmt){
    if(Juice.reduced() || !v){ el.textContent = fmt(v); return; }
    const t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0)/600), e = 1 - Math.pow(1-k, 3);
      el.textContent = fmt(v*e); if(k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------- stickers: reward behaviour, never expire ---------- */
  const STICKERS = [
    {id:"first",    e:"🌱", name:"First workout",    how:"Finish your first workout"},
    {id:"s10",      e:"🔟", name:"10 workouts",      how:"Finish 10 workouts"},
    {id:"s25",      e:"🥉", name:"25 workouts",      how:"Finish 25 workouts"},
    {id:"s50",      e:"🥈", name:"50 workouts",      how:"Finish 50 workouts"},
    {id:"s100",     e:"🥇", name:"100 workouts",     how:"Finish 100 workouts"},
    {id:"early",    e:"🐦", name:"Early bird",       how:"Train before 8:00"},
    {id:"owl",      e:"🦉", name:"Night owl",        how:"Train after 21:00"},
    {id:"weekend",  e:"🛡️", name:"Weekend warrior",  how:"Train on a Saturday or Sunday"},
    {id:"rough",    e:"🌧️", name:"Rough-day lifter", how:"Train on a day you checked in at 3 or lower"},
    {id:"lift",     e:"☀️", name:"Mood booster",     how:"Feel 2 or more points better after a workout"},
    {id:"comeback", e:"🏡", name:"Welcome back",     how:"Come back after a week or more away"},
    {id:"note",     e:"📝", name:"Note taker",       how:"Write a note on a set"},
    {id:"variety",  e:"🎨", name:"Variety pack",     how:"Do 3 different exercises in one workout"},
    {id:"goalweek", e:"✅", name:"Goal week",        how:"Reach your weekly goal"},
    {id:"streak7",  e:"🔥", name:"4-week streak",    how:"Hit your weekly goal 4 weeks in a row"},
    {id:"streak30", e:"🌋", name:"12-week streak",   how:"Hit your weekly goal 12 weeks in a row"},
    {id:"record",   e:"🏆", name:"Record breaker",   how:"Set a personal record"},
    {id:"levelup",  e:"⬆️", name:"Level up",         how:"Unlock an upgrade goal"},
  ];
  const got = () => S().stickers || (S().stickers = {});
  /* award stickers for a finished workout; returns the new ones */
  function award(s, prs){
    const sets = Sessions.setsOf(s); if(!sets.length) return [];
    const have = got(), fresh = [];
    const n = Object.keys(groups()).length;
    const start = new Date(s.start || Date.now()), hr = start.getHours(), dow = start.getDay();
    const prevDays = [...new Set(state.entries.filter(e=>e.date < s.date).map(e=>e.date))].sort();
    const lastDay = prevDays[prevDays.length-1];
    const gap = lastDay ? Math.round((new Date(s.date+"T12:00:00") - new Date(lastDay+"T12:00:00"))/864e5) : 0;
    const st = Streak.compute();
    const weekN = (typeof QL!=="undefined" && QL.weekDays) ? QL.weekDays() : 0;
    const test = {
      first: n >= 1, s10: n >= 10, s25: n >= 25, s50: n >= 50, s100: n >= 100,
      early: hr < 8, owl: hr >= 21, weekend: dow===0 || dow===6,
      rough: s.before!=null && s.before <= 3,
      lift: s.before!=null && s.after!=null && s.after - s.before >= 2,
      comeback: gap >= 7,
      note: sets.some(e => (e.note||"").trim()),
      variety: new Set(sets.map(e=>e.ex)).size >= 3,
      goalweek: weekN >= (S().weeklyGoal || 2),
      streak7: st.current >= 4, streak30: st.current >= 12,
      record: (prs||[]).length > 0,
      levelup: state.exercises.some(ex => (ex.upgrades||[]).some(u => u.date===s.date)),
    };
    STICKERS.forEach(k => { if(test[k.id] && !have[k.id]){ have[k.id] = s.date; fresh.push(k); } });
    if(fresh.length) save(true);
    return fresh;
  }
  function stickerEl(k, date){
    const d = UI.h("div","sticker"+(date ? "" : " locked"));
    d.innerHTML = '<span class="st-e" aria-hidden="true">'+k.e+'</span><b>'+escapeHTML(k.name)+'</b>'+
      (date ? '<small>'+escapeHTML(niceDate(date))+'</small>' : '');
    d.title = k.how;
    return d;
  }
  const niceDate = iso => new Date(iso+"T12:00:00").toLocaleDateString("en-GB", {day:"numeric", month:"short"});

  /* ---------- "Try a bit more next time?" (double progression) ----------
     Only when there is no upgrade goal, never on a gentle day, only after two
     workouts in a row where every set felt easy or good at the same numbers,
     at most one per workout, and "not yet" keeps it quiet for a week. */
  function suggestion(s){
    if(Coach.mode(s)==="gentle") return null;
    const sets = Sessions.setsOf(s), ids = [...new Set(sets.map(e=>e.ex))];
    for(const id of ids){
      const ex = byId(id); if(!ex || ex.goal || ex.tryNext) continue;
      if(ex.tryNo && (Date.now() - new Date(ex.tryNo+"T12:00:00")) < 7*864e5) continue;
      const gs = Object.values(groups(e => e.ex===id)).sort((a,b)=> (a[0].t||0) - (b[0].t||0) || (a[0].date < b[0].date ? -1 : 1));
      const last2 = gs.slice(-2);
      if(last2.length < 2 || !last2[1].includes(sets.find(e=>e.ex===id))) continue;
      const comfy = g => g.every(e => e.feel===1 || e.feel===2);
      const topOf = g => g.reduce((b,e)=> (repsOf(ex,e) + secOf(ex,e)) > (repsOf(ex,b) + secOf(ex,b)) ? e : b, g[0]);
      if(!last2.every(comfy)) continue;
      const a = topOf(last2[0]), b = topOf(last2[1]);
      if((a.weight||0)!==(b.weight||0)) continue;
      if(isTimed(ex)){
        const t = Math.round(secOf(ex, b)); if(Math.abs(Math.round(secOf(ex, a)) - t) > 3 || !t) continue;
        return {ex, next:{sec: t + 10}, text:"Try "+fmtTime(t+10)+" next time?", why: ex.name+" felt comfortable at "+fmtTime(t)+" twice."};
      }
      const r = repsOf(ex, b); if(!r || repsOf(ex, a)!==r) continue;
      const add = ex.bw ? 1 : 2;
      return {ex, next:{reps: r + add}, text:"Try "+(r+add)+" reps next time?", why: ex.name+" felt easy at "+r+" reps"+(b.weight ? " with "+kg(b.weight) : "")+" twice."};
    }
    return null;
  }
  function acceptTry(sg){ sg.ex.tryNext = sg.next; save(true); }
  function declineTry(sg){ sg.ex.tryNo = todayISO(); save(true); }
  /* a set reached the "try" number: the suggestion is done */
  function tryDone(ex, e){
    const tn = ex.tryNext; if(!tn) return;
    if((tn.reps && repsOf(ex, e) >= tn.reps) || (tn.sec && secOf(ex, e) >= tn.sec - .5)){ delete ex.tryNext; save(true); }
  }

  /* ---------- mood: before vs after ---------- */
  function moodData(){
    return (state.sessions||[]).filter(s => s.before!=null && s.after!=null).sort((a,b)=>a.start-b.start);
  }
  function moodLift(){
    const d = moodData(); if(!d.length) return null;
    const avg = l => l.reduce((a,s)=>a+(s.after-s.before),0)/l.length;
    const by = {gentle:[], steady:[], up:[]};
    d.forEach(s => by[Coach.modeOf(s.before)].push(s));
    return {n:d.length, avg:avg(d), by:Object.fromEntries(Object.entries(by).map(([k,l])=>[k, l.length ? {n:l.length, avg:avg(l)} : null]))};
  }
  const sign = v => (v>0 ? "+" : v<0 ? "−" : "±")+Math.abs(v).toFixed(1);

  /* dumbbell chart: one column per workout, amber = before, blue = after */
  function moodChart(){
    const d = moodData().slice(-14);
    const wrap = UI.h("div","mchart");
    if(d.length < 2){ wrap.innerHTML = '<p class="st-empty">Check in before and after a couple of workouts and your mood chart appears here.</p>'; return wrap; }
    const W = 320, H = 170, L = 26, R = 8, T = 10, B = 24;
    const x = i => L + (d.length===1 ? (W-L-R)/2 : i*(W-L-R)/(d.length-1));
    const y = v => T + (10 - v)*(H-T-B)/9;
    let g = '';
    [1,4,7,10].forEach(v => { g += '<line class="mc-grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text class="mc-ax" x="'+(L-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>'; });
    d.forEach((s,i) => {
      const up = s.after >= s.before;
      g += '<g class="mc-col" data-i="'+i+'" tabindex="0" role="img" aria-label="'+escapeHTML(niceDate(s.date))+': before '+s.before+', after '+s.after+'">'+
        '<rect class="mc-hit" x="'+(x(i)-11)+'" y="'+T+'" width="22" height="'+(H-T-B)+'"/>'+
        (s.after!==s.before ? '<line class="mc-link'+(up?"":" down")+'" x1="'+x(i)+'" x2="'+x(i)+'" y1="'+y(s.before)+'" y2="'+y(s.after)+'"/>' : '')+
        '<circle class="mc-b" cx="'+x(i)+'" cy="'+y(s.before)+'" r="5"/><circle class="mc-a" cx="'+x(i)+'" cy="'+y(s.after)+'" r="5"/></g>';
    });
    const first = d[0], last = d[d.length-1];
    g += '<text class="mc-ax" x="'+x(0)+'" y="'+(H-6)+'" text-anchor="start">'+escapeHTML(niceDate(first.date))+'</text>';
    g += '<text class="mc-ax" x="'+x(d.length-1)+'" y="'+(H-6)+'" text-anchor="end">'+escapeHTML(niceDate(last.date))+'</text>';
    wrap.innerHTML = '<div class="mc-legend"><span><i class="mc-dot b"></i>Before</span><span><i class="mc-dot a"></i>After</span></div>'+
      '<svg viewBox="0 0 '+W+' '+H+'" class="mc-svg" aria-label="Mood before and after your last '+d.length+' workouts">'+g+'</svg>'+
      '<div class="mc-tip" hidden></div>';
    const tip = wrap.querySelector(".mc-tip"), svg = wrap.querySelector("svg");
    const show = col => {
      const s = d[+col.dataset.i], r = col.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      svg.querySelectorAll(".mc-col").forEach(c=>c.classList.toggle("on", c===col));
      tip.innerHTML = '<b>'+escapeHTML(niceDate(s.date))+'</b> '+s.before+' → '+s.after+' <span>('+(s.after-s.before>=0?"+":"−")+Math.abs(s.after-s.before)+')</span>';
      tip.hidden = false;
      tip.style.left = Math.max(4, Math.min(w.width - 150, r.left - w.left + r.width/2 - 70))+"px";
    };
    svg.querySelectorAll(".mc-col").forEach(c => { c.addEventListener("pointerenter", ()=>show(c)); c.addEventListener("click", ()=>show(c)); c.addEventListener("focus", ()=>show(c)); });
    wrap.addEventListener("pointerleave", ()=>{ tip.hidden = true; svg.querySelectorAll(".mc-col").forEach(c=>c.classList.remove("on")); });
    // the same numbers as a table, for screen readers and anyone who prefers it
    const tb = UI.h("button","linkbtn mc-tablebtn","Show as table"); tb.type = "button";
    const table = UI.h("table","mc-table"); table.hidden = true;
    table.innerHTML = '<thead><tr><th>Date</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>'+
      d.slice().reverse().map(s=>'<tr><td>'+escapeHTML(niceDate(s.date))+'</td><td>'+s.before+'</td><td>'+s.after+'</td><td>'+(s.after-s.before>=0?"+":"−")+Math.abs(s.after-s.before)+'</td></tr>').join("")+'</tbody>';
    tb.onclick = () => { table.hidden = !table.hidden; tb.textContent = table.hidden ? "Show as table" : "Hide table"; Juice.sfx("tap"); };
    wrap.append(tb, table);
    return wrap;
  }

  /* ---------- the Stats sheet ---------- */
  function renderStats(box){
    box.innerHTML = "";
    const T = totals();
    const sec = (t) => { box.appendChild(UI.h("div","eyebrow prefsub", t)); };
    sec("Totals (they only go up)");
    const tiles = UI.h("div","st-tiles");
    const tile = (label, v, fmt, cmpKind) => {
      const t = UI.h("div","st-tile"), n = UI.h("b"), c = cmpKind ? compare(cmpKind, v) : null;
      t.append(UI.h("span", null, label), n);
      if(c) t.appendChild(UI.h("small", null, c.emoji+" "+escapeHTML(c.text)));
      tiles.appendChild(t); countUp(n, v, fmt);
    };
    tile("Workouts", T.workouts, v=>big(v)); tile("Training days", T.days, v=>big(v));
    if(T.kg) tile("Kg moved", T.kg, fmtKg, "kg");
    if(T.reps) tile("Reps", T.reps, v=>big(v), "reps");
    if(T.sec) tile("Time under work", T.sec, fmtLong, "sec");
    if(T.m) tile("Distance carried", T.m, fmtM, "m");
    box.appendChild(tiles);

    sec("Mood");
    const ml = moodLift();
    const hero = UI.h("div","st-hero");
    if(ml){
      hero.innerHTML = '<b>'+sign(ml.avg)+'</b><span>average change in mood from before to after a workout ('+ml.n+' workout'+(ml.n>1?"s":"")+')</span>';
      const parts = [["gentle","Rough days (1–3)"],["steady","Middle days (4–6)"],["up","Good days (7–10)"]]
        .filter(([k])=>ml.by[k]).map(([k,l])=>'<span>'+l+': <b>'+sign(ml.by[k].avg)+'</b> <small>('+ml.by[k].n+')</small></span>');
      if(parts.length > 1) hero.insertAdjacentHTML("beforeend", '<div class="st-split">'+parts.join("")+'</div>');
    } else hero.innerHTML = '<span>Check in before and after a workout to see how training affects your mood.</span>';
    box.append(hero, moodChart());

    sec("Personal records");
    const recs = UI.h("div","st-recs"); let anyRec = false;
    state.exercises.forEach(ex => {
      const r = records(ex); if(!r.length) return; anyRec = true;
      const d = UI.h("details","st-rec");
      d.innerHTML = '<summary><span class="dot" style="background:'+ex.color+'"></span>'+escapeHTML(ex.name)+'</summary><dl>'+
        r.map(([k,v])=>'<dt>'+k+'</dt><dd>'+escapeHTML(v)+'</dd>').join("")+'</dl>';
      recs.appendChild(d);
    });
    if(!anyRec) recs.innerHTML = '<p class="st-empty">Your records show up here after your first workout.</p>';
    box.appendChild(recs);

    sec("Sticker book");
    const have = got(), book = UI.h("div","st-book");
    STICKERS.filter(k=>have[k.id]).forEach(k => book.appendChild(stickerEl(k, have[k.id])));
    const left = STICKERS.filter(k=>!have[k.id]).length;
    if(!book.children.length) book.innerHTML = '<p class="st-empty">Stickers drop in now and then after a workout. They never expire.</p>';
    box.appendChild(book);
    if(left) box.appendChild(UI.h("p","st-more", left+" more sticker"+(left>1?"s":"")+" to discover"));
  }

  return {setPRs, sessionPRs, records, trophy, totals, compare, countUp, fmtKg, fmtLong, fmtM, STICKERS, award, stickerEl,
    suggestion, acceptTry, declineTry, tryDone, moodData, moodLift, moodChart, renderStats, sign};
})();
