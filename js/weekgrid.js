"use strict";
/* =======================================================
   WEEK GRID
   One row per week (Mon-Sun), newest at the bottom. A pip
   on every day you trained, coloured by that day's main
   exercise. Behind the pips the row is a progress bar that
   fills trained / goal. A full week turns gold and gets a
   trophy; gold weeks in a row are linked by a chain.
   The first time a week is cleared it gets one big
   celebration on the main page; after that it stays calm.
   ======================================================= */
const WeekGrid = (() => {
  const DAYS = ["M","T","W","T","F","S","S"];
  const SHOW = 5;                 // rows before "earlier weeks"
  const MAX = 26;                 // never more than half a year
  const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  let expanded = false;

  const goal = () => state.settings.weeklyGoal || 2;
  const at = iso => new Date(iso+"T12:00:00");
  const iso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const addDays = (s, n) => { const d = at(s); d.setDate(d.getDate()+n); return iso(d); };
  const monday = s => addDays(s, -((at(s).getDay()+6)%7));

  /* every trained day → colour of its main exercise (the one with the most sets) */
  function trainedDays(){
    const byDay = {}, ok = new Set(Streak.countedDays());   // same rule as the streak: 5 reps / 30 s (any set on a rough day)
    state.entries.forEach(e=>{ if(!ok.has(e.date)) return; const d = byDay[e.date] || (byDay[e.date] = {}); d[e.ex] = (d[e.ex]||0) + 1; });
    const out = {};
    Object.keys(byDay).forEach(day=>{
      const top = Object.entries(byDay[day]).sort((a,b)=>b[1]-a[1])[0][0];
      const ex = state.exercises.find(x=>x.id===top);
      out[day] = ex && ex.color || "#5B8CFF";
    });
    return out;
  }

  /* weeks from the first entry up to this one, oldest first */
  function weeks(){
    const days = trainedDays(), today = todayISO(), g = goal();
    const first = Object.keys(days).sort()[0];
    const thisMon = monday(today);
    let start = first ? monday(first) : thisMon;
    if(start > thisMon) start = thisMon;
    const list = [];
    for(let m = start; m <= thisMon; m = addDays(m, 7)){
      const cells = [];
      let n = 0;
      for(let i=0;i<7;i++){
        const d = addDays(m, i), c = days[d];
        if(c && d <= today) n++;
        cells.push({date:d, color: d<=today ? c : null, order: c && d<=today ? n : 0,
          today: d===today, future: d>today});
      }
      list.push({mon:m, cells, n, done: n>=g, cur: m===thisMon});
    }
    // gold weeks in a row: the chain
    for(let i=1;i<list.length;i++) list[i].linked = list[i].done && list[i-1].done;
    return list.slice(-MAX);
  }

  /* weeks in a row with the goal: up to the current week, which only counts once it's cleared */
  function streak(list){
    list = list || weeks();
    let i = list.length-1, s = 0;
    if(list[i] && list[i].cur && !list[i].done) i--;
    for(; i>=0 && list[i].done; i--) s++;
    return s;
  }

  function label(w){
    if(w.cur) return "This week";
    const d = at(w.mon), last = w.mon===monday(addDays(todayISO(), -7));
    return last ? "Last week" : d.getDate()+" "+MON[d.getMonth()];
  }

  function rowHTML(w, g){
    const pct = Math.min(1, w.n/g)*100;
    const cls = "wg-row "+(w.done ? "done" : w.cur ? "cur" : "miss")+(w.cur ? " now" : "")+(w.linked ? " linked" : "");
    const pips = w.cells.map(c=>{
      if(c.color) return '<i class="wg-pip on'+(c.order>g ? " bonus" : "")+'" data-d="'+c.date+'" style="--c:'+c.color+'"></i>';
      if(c.today) return '<i class="wg-pip today"></i>';
      if(c.future) return '<i class="wg-pip future"></i>';
      return '<i class="wg-pip off"></i>';
    }).join("");
    const aria = label(w)+": "+w.n+" of "+g+" days"+(w.done ? ", goal reached" : "");
    const end = w.done ? '<canvas class="px wg-trophy" width="20" height="20" aria-hidden="true"></canvas>'
      : '<span class="wg-frac"><b>'+w.n+'</b>/'+g+'</span>';
    return '<div class="'+cls+'" role="listitem" aria-label="'+escapeHTML(aria)+'" data-mon="'+w.mon+'">'+
      '<span class="wg-lbl">'+label(w)+'</span>'+
      '<div class="wg-track"><div class="wg-fill" style="width:'+pct+'%"></div><div class="wg-pips" aria-hidden="true">'+pips+'</div></div>'+
      '<span class="wg-end">'+end+'</span></div>';
  }

  function headHTML(){
    const t = (at(todayISO()).getDay()+6)%7;
    return '<div class="wg-head" aria-hidden="true"><span></span><div>'+
      DAYS.map((d,i)=>'<span'+(i===t ? ' class="t"' : '')+'>'+d+'</span>').join("")+'</div><span></span></div>';
  }

  function paintTrophies(root){
    root.querySelectorAll(".wg-trophy").forEach(cv=>Pixel.paint(cv, Pixel.icon("trophy", "#FF7A2F")));
  }

  function footHTML(s, cur, g){
    return '<div class="wg-foot">'+
      (s ? '<span class="wg-streak'+(s>=2 ? " hot" : "")+'"><b>'+s+'</b> '+(s===1 ? "week" : "weeks")+' in a row</span>'
         : '<span class="wg-streak">'+(cur.n ? "Clear this week to start a run" : "Train "+g+" days to clear the week")+'</span>')+
      '<span class="wg-goal">Goal <b>'+g+'</b> days/week</span></div>';
  }

  /* What the person last saw (this week's trained days). Each render compares
     against it and animates only what is new. live:false = the log dialog
     covers the page; then we draw the end state and keep the news for later. */
  let seen = null, run = 0;
  const wait = ms => new Promise(r=>setTimeout(r, ms));

  /* full grid (main page) */
  function render(root, o={}){
    const list = weeks(), g = goal(), s = streak(list), cur = list[list.length-1];
    const live = o.live !== false, still = Juice.reduced();
    const curDays = cur.cells.filter(c=>c.color).map(c=>c.date);
    const fresh = live && seen && seen.mon===cur.mon ? curDays.filter(d=>!seen.days.has(d)) : [];
    const pending = live && cur.done && state.settings.weekCleared !== cur.mon;
    const first = live && !seen;
    if(live) seen = {mon:cur.mon, days:new Set(curDays)};
    const token = ++run;

    const shown = expanded ? list : list.slice(-SHOW);
    const hidden = list.length - shown.length;
    let h = headHTML();
    if(list.length > SHOW) h += '<button class="wg-more" type="button" aria-expanded="'+expanded+'">'+
      (expanded ? "Show fewer weeks ▴" : "Earlier weeks ("+hidden+") ▾")+'</button>';
    h += '<div class="wg-rows" role="list">'+shown.map(w=>rowHTML(w, g)).join("")+'</div>';
    h += footHTML(pending && !still ? streak(list.slice(0,-1)) : s, cur, g);
    root.innerHTML = h;
    root.classList.add("wg");
    paintTrophies(root);
    const more = root.querySelector(".wg-more");
    if(more) more.onclick = () => { expanded = !expanded; Juice.sfx("tap"); render(root, o); if(!Juice.reduced()) intro(root, true); };

    const row = root.querySelector(".wg-row.now");
    const p = {row, fresh, g, cur, s, pending, prevN: cur.n - fresh.length, cheer: o.cheer, root, token};
    if(still){
      if(pending){ state.settings.weekCleared = cur.mon; save(true); setTimeout(()=>sparkle(row, o, true), o.wait||0); }
      return {list, g, cur};
    }
    // freeze the row in its "before" look until the animation catches it up
    if(row && (fresh.length || pending)){
      fresh.forEach(d=>{ const pip = row.querySelector('.wg-pip[data-d="'+d+'"]'); if(pip) pip.style.opacity = "0"; });
      row.querySelector(".wg-fill").style.width = Math.min(1, p.prevN/g)*100+"%";
      if(pending){ row.classList.remove("done"); row.classList.add("cur", "wg-pending"); }
    }
    if(first){ intro(root); if(pending) setTimeout(()=>play(p), 900); }
    else if(fresh.length || pending) setTimeout(()=>play(p), o.wait||0);
    return {list, g, cur};
  }

  /* opening the app: rows slide in top to bottom, bars fill, pips pop */
  function intro(root, quiet){
    root.querySelectorAll(".wg-row").forEach((r,i)=>{
      const d = i*70;
      r.animate([{opacity:0, transform:"translateX(-10px)"},{opacity:1, transform:"none"}], {duration:240, delay:d, easing:"steps(4,end)", fill:"backwards"});
      const f = r.querySelector(".wg-fill");
      f.animate([{width:"0%"},{width:f.style.width}], {duration:360, delay:d+100, easing:"steps(6,end)", fill:"backwards"});
      r.querySelectorAll(".wg-pip.on").forEach((pip,j)=>pip.animate([{transform:"scale(0)"},{transform:"scale(1.35)", offset:.6},{transform:"none"}],
        {duration:240, delay:d+180+j*45, easing:"steps(4,end)", fill:"backwards"}));
      const t = r.querySelector(".wg-trophy");
      if(t) t.animate([{transform:"scale(0)"},{transform:"scale(1.3)", offset:.6},{transform:"none"}], {duration:260, delay:d+420, easing:"steps(4,end)", fill:"backwards"});
    });
  }

  /* a new training day: the pip drops into its slot, the bar steps forward */
  function dropPip(pip){
    if(!pip) return;
    pip.style.opacity = "";
    pip.animate([{transform:"translateY(-34px)", opacity:0},{transform:"translateY(0) scale(1.35,.65)", opacity:1, offset:.55},
      {transform:"translateY(-5px) scale(.9,1.12)", offset:.78},{transform:"none"}], {duration:440, easing:"steps(11,end)"});
    setTimeout(()=>{
      Juice.note(523, .05, "square", .045); Juice.note(1046, .04, "triangle", .03); Juice.haptic("tap");
      const r = pip.getBoundingClientRect(), c = getComputedStyle(pip).getPropertyValue("--c").trim() || "#5B8CFF";
      Juice.confetti(r.left + r.width/2, r.bottom - 2, [c, "#FFFFFF", Pixel.shade(c, .4)], 10);
    }, 240);
  }
  const SCALE = [392,440,494,523,587,659,698,784,880,988,1047,1175,1319];
  function stepFill(row, from, to, steps, dt, note0){
    const fill = row.querySelector(".wg-fill");
    row.classList.add("wg-moving");
    return new Promise(res=>{
      let i = 0;
      const tick = () => {
        i++; fill.style.width = (from + (to-from)*i/steps)*100+"%";
        Juice.note(SCALE[Math.min(SCALE.length-1, note0+i)], .05, "square", .03);
        if(i<steps) setTimeout(tick, dt); else { row.classList.remove("wg-moving"); res(); }
      };
      setTimeout(tick, dt);
    });
  }

  async function play(p){
    const {row, g, cur} = p;
    if(!row || !row.isConnected) return;
    for(const d of p.fresh){ dropPip(row.querySelector('.wg-pip[data-d="'+d+'"]')); await wait(300); }
    if(p.token!==run) return;
    const from = Math.min(1, p.prevN/g);
    if(!p.pending){
      if(p.fresh.length) await stepFill(row, from, Math.min(1, cur.n/g), 4*p.fresh.length, 55, 0);
      return;
    }
    await celebrate(p);
  }

  /* one row for this week (session card) */
  function mini(root){
    const list = weeks(), g = goal();
    root.classList.add("wg", "wg-mini");
    root.innerHTML = headHTML()+'<div class="wg-rows" role="list">'+rowHTML(list[list.length-1], g)+'</div>';
    paintTrophies(root);
  }

  /* ---------- the once-per-week celebration ---------- */
  function shouldCelebrate(){
    const list = weeks(), cur = list[list.length-1];
    return cur && cur.done && state.settings.weekCleared !== cur.mon;
  }
  async function celebrate(p){
    const {row, g, cur, root} = p;
    state.settings.weekCleared = cur.mon; save(true);
    // 1. the bar charges up: 8 pixel steps, each a higher note
    row.classList.add("wg-charging");
    await stepFill(row, Math.min(1, p.prevN/g), 1, 8, 80, 3);
    if(!row.isConnected) return;
    // 2. flash → gold, the trophy pops in, confetti, the coach cheers
    row.classList.remove("cur", "wg-charging"); row.classList.add("done", "wg-flash");
    const end = row.querySelector(".wg-end");
    end.style.visibility = "visible";
    Juice.anim(end, [{transform:"scale(0) rotate(-25deg)"},{transform:"scale(1.6) rotate(10deg)"},{transform:"none"}], "bouncy");
    Juice.anim(row, [{transform:"scale(1)"},{transform:"scale(1.04)"},{transform:"none"}], "bouncy");
    setTimeout(()=>row.classList.remove("wg-flash"), 900);
    sparkle(row, p, false);
    await wait(550);
    // 3. the chain link to last week snaps shut
    row.classList.remove("wg-pending");
    if(row.classList.contains("linked")){
      ["::before","::after"].forEach((pe,i)=>{ try{
        row.animate([{transform:"scaleY(0)", opacity:0},{transform:"scaleY(1.5)", opacity:1, offset:.6},{transform:"none", opacity:1}],
          {pseudoElement:pe, duration:260, delay:i*110, easing:"steps(5,end)", fill:"backwards"});
      }catch(e){} });
      setTimeout(()=>Juice.note(1760, .035, "square", .04), 150);
      setTimeout(()=>Juice.note(2349, .05, "square", .04), 260);
      await wait(420);
    }
    // 4. the streak number counts up
    const foot = root.querySelector(".wg-foot");
    if(!foot) return;
    foot.outerHTML = footHTML(p.s, cur, g);
    const b = root.querySelector(".wg-streak b");
    if(b){
      Juice.countTo(b, p.s, 420);
      for(let i=0;i<Math.min(p.s, 8);i++) setTimeout(()=>Juice.note(SCALE[Math.min(12, 5+i)], .03, "triangle", .03), i*420/Math.min(p.s,8));
      setTimeout(()=>{ Juice.anim(b, [{transform:"scale(1.8)"},{transform:"none"}], "bouncy"); Juice.note(1568, .08, "triangle", .05); }, 440);
    }
  }
  function sparkle(row, hooks, calm){
    const r = row.querySelector(".wg-track").getBoundingClientRect();
    if(!calm){
      Juice.confetti(r.right - 8, r.top + r.height/2, ["#FFD23F","#FFE680","#FF7A2F","#FFFFFF"], 46);
      Juice.confetti(r.left + r.width/2, r.top, ["#FFD23F","#5B8CFF","#3DDC97","#FFFFFF"], 26);
      UI.floater("WEEK CLEARED!", r.left + r.width/2, r.top - 12, "#FFD23F");
      const fl = document.body.lastElementChild;
      if(fl && fl.classList.contains("floater")) fl.style.textShadow = "2px 0 0 #1B1F27,-2px 0 0 #1B1F27,0 2px 0 #1B1F27,0 -2px 0 #1B1F27,2px 2px 0 #1B1F27";
      Juice.shake && Juice.shake(document.getElementById("ql-hero"), 4);
    }
    Juice.sfx("yay"); Juice.haptic("success");
    if(hooks && hooks.cheer) hooks.cheer();
  }

  return {render, mini, weeks, streak, shouldCelebrate, trainedDays};
})();
