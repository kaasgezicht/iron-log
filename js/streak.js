"use strict";
/* =======================================================
   STREAK
   A training day counts once you log 5+ reps (of anything)
   or 30+ seconds of timed work that day. The streak stays
   alive with at most one rest day in a row (train every
   other day or more). On a rough day (check-in 1-3) any
   logged set counts. Missing it never scolds: it just
   shows your best and invites a fresh start.
   ======================================================= */
const Streak = (() => {
  const MIN_REPS = 5, MIN_SEC = 30, GAP = 2; // GAP: days between training days (2 = one rest day)
  const dnum = iso => Math.round(new Date(iso+"T12:00:00").getTime()/864e5);

  const GENTLE = 3;  // check-in at or below this: any set counts that day
  const day = (t, k) => t[k] || (t[k] = {reps:0, sec:0, sets:0, gentle:false});
  function totals(){
    const t = {};
    state.entries.forEach(e=>{ const d = day(t, e.date); d.reps += totalReps(e); d.sec += totalSec(e); d.sets++; });
    (state.sessions||[]).forEach(s=>{ if(s.before!=null && s.before<=GENTLE) day(t, s.date).gentle = true; });
    return t;
  }
  const counts = d => !!d && ((d.gentle && d.sets>0) || d.reps >= MIN_REPS || d.sec >= MIN_SEC);
  function today(){
    const d = totals()[todayISO()] || {reps:0, sec:0, sets:0, gentle:false};
    return {counted: counts(d), reps:d.reps, sec:d.sec, gentle:d.gentle};
  }
  function compute(){
    const t = totals(), days = Object.keys(t).filter(k=>counts(t[k])).sort();
    if(!days.length) return {current:0, best:0, last:null, status:"none", since:null};
    let run = 1, best = 1;
    for(let i=1;i<days.length;i++){
      run = dnum(days[i]) - dnum(days[i-1]) <= GAP ? run+1 : 1;
      best = Math.max(best, run);
    }
    const last = days[days.length-1], since = dnum(todayISO()) - dnum(last);
    const alive = since <= GAP;
    const status = since<=0 ? "done" : since===1 ? "rest" : since===GAP ? "due" : "broken";
    return {current: alive ? run : 0, best, last, status, since};
  }

  /* ---------- pixel flame ---------- */
  const FLAME = [
    "...o....",
    "..oyo...",
    "..oyyo..",
    ".oyryo..",
    ".oyrryo.",
    "oyrrwryo",
    "oyrwwryo",
    "oyrwwryo",
    ".oyrryo.",
    "..oooo..",
  ];
  const HOT = {o:"#1B1F27", y:"#FFD23F", r:"#FF7A2F", w:"#FFF4C2"};
  const COLD = {o:"#1B1F27", y:"#C3CCD3", r:"#8B9AA6", w:"#E7ECEF"};
  function flame(canvas, cold){
    const b = new Pixel.Buf(8,10); Pixel.stamp(b, FLAME, cold ? COLD : HOT, 0, 0); Pixel.paint(canvas, b);
  }

  /* main page line */
  function render(el){
    const s = compute(), td = today();
    let txt;
    if(s.status==="none") txt = td.reps||td.sec ? progress(td)+" — keep going to start a streak" : "Log 5 reps to start a streak";
    else if(s.status==="done") txt = "<b>"+s.current+"</b> day streak · today counts!";
    else if(s.status==="rest") txt = "<b>"+s.current+"</b> day streak · rest day, train tomorrow to keep it";
    else if(s.status==="due") txt = "<b>"+s.current+"</b> day streak · train today, "+(td.gentle ? "any set counts" : "5 reps is enough"+(td.reps||td.sec ? " ("+progress(td)+")" : ""));
    else txt = "Best streak: <b>"+s.best+"</b> · 5 reps today starts a new one";
    el.innerHTML = '<canvas class="px flame" aria-hidden="true"></canvas><span>'+txt+'</span>';
    flame(el.firstChild, s.status==="broken" || s.status==="none");
    el.classList.toggle("due", s.status==="due");
  }
  const progress = td => td.sec && !td.reps ? Math.round(td.sec)+" of "+MIN_SEC+" s" : td.reps+" of "+MIN_REPS+" reps";

  /* the moment a day starts counting */
  function celebrate(){
    const s = compute();
    const pop = document.createElement("div");
    pop.className = "streakpop"; pop.setAttribute("role","status");
    pop.innerHTML = '<canvas class="px" aria-hidden="true"></canvas><b>Day counted!</b><span>'+
      (s.current>1 ? s.current+" day streak" : "Streak started")+'</span>';
    flame(pop.firstChild, false);
    document.body.appendChild(pop);
    Juice.sfx("yay"); Juice.haptic("success");
    const r = pop.getBoundingClientRect();
    Juice.confetti(r.left + r.width/2, r.top + r.height/2, ["#FFD23F","#FF7A2F","#FFF4C2","#FFFFFF"], 30);
    const a = pop.animate([{opacity:0, transform:"translate(-50%,-50%) scale(.4)"},{opacity:1, transform:"translate(-50%,-50%) scale(1.08)", offset:.12},
      {opacity:1, transform:"translate(-50%,-50%) scale(1)", offset:.2},{opacity:1, transform:"translate(-50%,-50%) scale(1)", offset:.85},
      {opacity:0, transform:"translate(-50%,-60%) scale(.9)"}], {duration: Juice.reduced() ? 1500 : 2000, easing:"ease-out"});
    a.onfinish = () => pop.remove();
    pop.onclick = () => pop.remove();
  }

  return {compute, today, render, celebrate, flame, MIN_REPS, MIN_SEC, GAP, GENTLE};
})();
