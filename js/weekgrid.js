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
    const byDay = {};
    state.entries.forEach(e=>{ const d = byDay[e.date] || (byDay[e.date] = {}); d[e.ex] = (d[e.ex]||0) + 1; });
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
      if(c.color) return '<i class="wg-pip on'+(c.order>g ? " bonus" : "")+'" style="--c:'+c.color+'"></i>';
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

  /* full grid (main page) */
  function render(root){
    const list = weeks(), g = goal(), s = streak(list);
    const shown = expanded ? list : list.slice(-SHOW);
    const hidden = list.length - shown.length;
    let h = headHTML();
    if(list.length > SHOW) h += '<button class="wg-more" type="button" aria-expanded="'+expanded+'">'+
      (expanded ? "Show fewer weeks ▴" : "Earlier weeks ("+hidden+") ▾")+'</button>';
    h += '<div class="wg-rows" role="list">'+shown.map(w=>rowHTML(w, g)).join("")+'</div>';
    const cur = list[list.length-1];
    h += '<div class="wg-foot">'+
      (s ? '<span class="wg-streak'+(s>=2 ? " hot" : "")+'"><b>'+s+'</b> '+(s===1 ? "week" : "weeks")+' in a row</span>'
         : '<span class="wg-streak">'+(cur.n ? "Clear this week to start a run" : "Train "+g+" days to clear the week")+'</span>')+
      '<span class="wg-goal">Goal <b>'+g+'</b> days/week</span></div>';
    root.innerHTML = h;
    root.classList.add("wg");
    paintTrophies(root);
    const more = root.querySelector(".wg-more");
    if(more) more.onclick = () => { expanded = !expanded; Juice.sfx("tap"); render(root); };
    return {list, g, cur};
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
  function celebrate(root, hooks){
    const list = weeks(), cur = list[list.length-1], g = goal();
    state.settings.weekCleared = cur.mon; save(true);
    const row = root.querySelector('.wg-row.now'); if(!row) return;
    const fill = row.querySelector(".wg-fill"), end = row.querySelector(".wg-end");
    const fromPct = Math.min(1, (Math.min(cur.n, g)-1)/g)*100;
    if(Juice.reduced()){ sparkle(row, hooks, true); return; }
    // look like an unfinished week, then grow to full in pixel steps
    row.classList.remove("done"); row.classList.add("cur", "wg-charging");
    end.style.visibility = "hidden";
    const a = fill.animate([{width: fromPct+"%"},{width:"100%"}], {duration:650, easing:"steps(8, end)", fill:"backwards", delay:150});
    Juice.sfx("ready");
    a.finished.catch(()=>{}).then(()=>{
      row.classList.remove("cur", "wg-charging"); row.classList.add("done", "wg-flash");
      end.style.visibility = "";
      Juice.anim(end, [{transform:"scale(0) rotate(-20deg)"},{transform:"scale(1.5) rotate(8deg)"},{transform:"none"}], "bouncy");
      Juice.anim(row, [{transform:"scale(1)"},{transform:"scale(1.04)"},{transform:"none"}], "bouncy");
      setTimeout(()=>row.classList.remove("wg-flash"), 900);
      sparkle(row, hooks, false);
    });
  }
  function sparkle(row, hooks, calm){
    const r = row.querySelector(".wg-track").getBoundingClientRect();
    if(!calm){
      Juice.confetti(r.right - 8, r.top + r.height/2, ["#FFD23F","#FFE680","#FF7A2F","#FFFFFF"], 46);
      Juice.confetti(r.left + r.width/2, r.top, ["#FFD23F","#5B8CFF","#3DDC97","#FFFFFF"], 26);
      UI.floater("WEEK CLEARED!", r.left + r.width/2, r.top - 12, "#E8A400");
      Juice.shake && Juice.shake(document.getElementById("ql-hero"), 4);
    }
    Juice.sfx("yay"); Juice.haptic("success");
    if(hooks && hooks.cheer) hooks.cheer();
  }

  return {render, mini, weeks, streak, shouldCelebrate, celebrate, trainedDays};
})();
