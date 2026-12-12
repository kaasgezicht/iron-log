"use strict";
/* =======================================================
   STREAK (weekly)
   A training day counts once you log 5+ reps (of anything)
   or 30+ seconds of timed work that day (on a rough day,
   check-in 1-3, any set counts). A week counts when you
   train on as many days as your weekly goal. The streak is
   the number of weeks in a row that counted, so rest days
   never break it: 48 hours off is fine. This week stays
   open until Sunday and only adds to the streak once its
   goal is reached. Missing it never scolds: it just shows
   your best and invites a fresh start.
   ======================================================= */
const Streak = (() => {
  const MIN_REPS = 5, MIN_SEC = 30;
  const dnum = iso => Math.round(new Date(iso+"T12:00:00").getTime()/864e5);
  const goal = () => state.settings.weeklyGoal || 2;
  // Monday of the week, as a day number (1970-01-01 was a Thursday)
  const monOf = n => n - ((n + 3) % 7);

  const GENTLE = 3;  // check-in at or below this: any set counts that day
  const day = (t, k) => t[k] || (t[k] = {reps:0, sec:0, sets:0, gentle:false});
  function totals(){
    const t = {};
    state.entries.forEach(e=>{ const d = day(t, e.date); d.reps += totalReps(e); d.sec += totalSec(e); d.sets++; });
    (state.sessions||[]).forEach(s=>{ if(s.before!=null && s.before<=GENTLE) day(t, s.date).gentle = true; });
    return t;
  }
  const counts = d => !!d && ((d.gentle && d.sets>0) || d.reps >= MIN_REPS || d.sec >= MIN_SEC);
  /* the days that count, for the week grid too */
  function countedDays(){ const t = totals(); return Object.keys(t).filter(k=>counts(t[k])); }
  function today(){
    const d = totals()[todayISO()] || {reps:0, sec:0, sets:0, gentle:false};
    return {counted: counts(d), reps:d.reps, sec:d.sec, gentle:d.gentle};
  }
  /* {current, best (weeks), last (last counted day), since (days), week (days this week), goal, left (days left this week incl. today),
      need (days still needed), status: none | done (this week's goal met) | on (alive, week in progress) | due (alive, every day left is needed) | missed (this week can't make it) | broken} */
  function compute(){
    const days = countedDays().sort(), g = goal(), now = dnum(todayISO()), thisMon = monOf(now);
    const perWeek = {}; days.forEach(d=>{ const m = monOf(dnum(d)); perWeek[m] = (perWeek[m]||0)+1; });
    const week = perWeek[thisMon]||0, left = 7 - (now - thisMon), need = Math.max(0, g - week);
    const last = days.length ? days[days.length-1] : null, since = last ? now - dnum(last) : null;
    // best: longest run of goal weeks
    let best = 0, run = 0, prev = null;
    Object.keys(perWeek).map(Number).sort((a,b)=>a-b).forEach(m=>{
      if(perWeek[m] < g){ run = 0; prev = m; return; }
      run = prev!=null && m-prev===7 && run ? run+1 : 1; prev = m; best = Math.max(best, run);
    });
    // current: weeks in a row up to last week, plus this week once it's met
    let current = 0;
    for(let m = thisMon-7; (perWeek[m]||0) >= g; m -= 7) current++;
    const alive = current > 0;
    if(week >= g) current++;
    best = Math.max(best, current);
    // days still free to train this week: today only if it hasn't counted yet
    const trainedToday = days.length && days[days.length-1]===todayISO(), free = left - (trainedToday ? 1 : 0);
    const status = !days.length ? "none" : week >= g ? "done" : !alive ? "broken" : need > free ? "missed" : need===free && !trainedToday ? "due" : "on";
    return {current, best, last, since, week, goal:g, left, free, need, status};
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
  const wk = n => n+"-week";
  const dd = n => n+" day"+(n===1 ? "" : "s");
  function render(el){
    const s = compute(), td = today();
    let txt;
    if(s.status==="none") txt = td.reps||td.sec ? progress(td)+" to count today" : "Train "+dd(s.goal)+" this week to start a streak";
    else if(s.status==="done") txt = "<b>"+wk(s.current)+"</b> streak · this week's done!";
    else if(s.status==="on") txt = "<b>"+wk(s.current)+"</b> streak · "+s.week+" of "+s.goal+" days this week"+(td.counted ? "" : ", rest days are fine");
    else if(s.status==="due") txt = "<b>"+wk(s.current)+"</b> streak · train today"+(s.need>1 ? " and every day left" : "")+" to keep it ("+(td.gentle ? "any set counts" : "5 reps is enough")+")";
    else if(s.status==="missed") txt = "<b>"+wk(s.current)+"</b> streak ends this week · a new one starts Monday";
    else txt = (s.best ? "Best: <b>"+wk(s.best)+"</b> streak · " : "")+s.week+" of "+s.goal+" days this week starts a new one";
    el.innerHTML = '<canvas class="px flame" aria-hidden="true"></canvas><span>'+txt+'</span>';
    flame(el.firstChild, s.status==="broken" || s.status==="none" || s.status==="missed");
    el.classList.toggle("due", s.status==="due");
  }
  const progress = td => td.sec && !td.reps ? Math.round(td.sec)+" of "+MIN_SEC+" s" : td.reps+" of "+MIN_REPS+" reps";

  /* the moment a day starts counting */
  function celebrate(){
    const s = compute();
    const pop = document.createElement("div");
    pop.className = "streakpop"; pop.setAttribute("role","status");
    pop.innerHTML = '<canvas class="px" aria-hidden="true"></canvas><b>Day counted!</b><span>'+
      (s.status==="done" ? (s.current>1 ? "Week done · "+s.current+" week streak" : "Week done · streak started") : s.week+" of "+s.goal+" days this week")+'</span>';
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

  return {compute, today, countedDays, render, celebrate, flame, MIN_REPS, MIN_SEC, GENTLE};
})();
