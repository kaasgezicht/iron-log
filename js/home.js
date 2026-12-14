"use strict";
/* =======================================================
   HOME (pixel main page, below the + button)
   · backup reminder (monthly, only when there's something new)
   · progress per exercise: pixel bars, one per workout
   · recent workouts, tap to see (and fix) the sets
   The old chart, history table and data card only show in
   classic mode.
   ======================================================= */
const Home = (() => {
  const S = () => state.settings;
  const el = id => document.getElementById(id);
  const DAY = 864e5, BACKUP_EVERY = 30*DAY, SNOOZE = 7*DAY;
  const big = v => Math.round(v).toLocaleString("en-US");
  const kg = v => (+(+v).toFixed(2))+" kg";
  const repsOf = (ex, e) => ex && ex.uni && (e.repsL || e.repsR) ? Math.min(e.repsL, e.repsR) : totalReps(e);
  const secOf  = (ex, e) => ex && ex.uni && (e.secL || e.secR) ? Math.min(e.secL, e.secR) : totalSec(e);
  const entryTime = e => e.t || new Date(e.date+"T12:00:00").getTime();
  const shortDate = iso => {
    const d = Math.round((new Date(todayISO()+"T12:00:00") - new Date(iso+"T12:00:00"))/DAY);
    if(d===0) return "Today"; if(d===1) return "Yesterday";
    return new Date(iso+"T12:00:00").toLocaleDateString("en-GB", {weekday:"short", day:"numeric", month:"short"});
  };

  /* workouts = sets grouped by session (classic-mode sets by day), oldest first */
  function workouts(filter){
    const g = {};
    state.entries.forEach(e => { if(filter && !filter(e)) return; const k = e.session || "day:"+e.date; (g[k] = g[k] || []).push(e); });
    return Object.entries(g).map(([k, sets]) => {
      sets.sort((a,b)=>entryTime(a)-entryTime(b));
      const s = (state.sessions||[]).find(x=>x.id===k);
      return {key:k, sets, s, date: sets[0].date, t: entryTime(sets[sets.length-1])};
    }).sort((a,b)=>a.t-b.t);
  }

  /* ---------- backup reminder ---------- */
  function needsBackup(){
    if(!state.entries.length) return false;
    const now = Date.now(), last = S().lastBackup || 0;
    if(S().backupSnooze && now < S().backupSnooze) return false;
    const newest = Math.max(...state.entries.map(entryTime));
    if(last && newest <= last) return false;                       // nothing new since the last backup
    const since = last || Math.min(...state.entries.map(entryTime)); // never backed up: count from the first set
    return now - since >= BACKUP_EVERY;
  }
  const ago = t => { const d = Math.floor((Date.now()-t)/DAY); return d<=0 ? "today" : d===1 ? "yesterday" : d+" days ago"; };
  function renderNudge(){
    const box = el("bk-nudge"); if(!box) return;
    syncBackupNote();
    if(!needsBackup()){ box.hidden = true; return; }
    const n = state.entries.length;
    box.hidden = false;
    box.innerHTML = '<div class="bk-icon" aria-hidden="true">💾</div><div class="bk-txt"><b>Keep your workouts safe</b>'+
      '<span>Your '+big(n)+' sets only live on this phone. '+(S().lastBackup ? "Last backup "+ago(S().lastBackup)+"." : "You haven't made a backup yet.")+'</span></div>';
    const row = UI.h("div","bk-btns");
    const yes = UI.h("button","pxbtn primary bk-yes",'<span class="face">Back up now</span>'), later = UI.h("button","linkbtn","Later");
    yes.type = later.type = "button";
    yes.onclick = () => { Juice.press(yes, "select", "success"); backup(); };
    later.onclick = () => { S().backupSnooze = Date.now() + SNOOZE; save(true); Juice.sfx("tap");
      Juice.anim(box, [{opacity:1},{opacity:0, transform:"translateY(-8px)"}], "snappy", {fill:"forwards"}).finished.then(()=>{ box.hidden = true; box.getAnimations().forEach(a=>a.cancel()); }); };
    row.append(yes, later); box.appendChild(row);
  }
  function syncBackupNote(){
    const n = el("p-lastbackup"); if(!n) return;
    n.textContent = S().lastBackup ? "Last backup: "+ago(S().lastBackup)+". The backup file lands in your downloads; keep a copy somewhere safe (Drive, e-mail)."
                                   : "No backup yet. Your data only lives in this browser: back it up now and then.";
  }

  /* ---------- progress: pixel bars per workout ---------- */
  function metricsFor(ex){
    const sum = f => sets => sets.reduce((a,e)=>a+f(e), 0);
    const mx = f => sets => sets.reduce((a,e)=>Math.max(a, f(e)), 0);
    const anyKg = state.entries.some(e=>e.ex===ex.id && e.weight>0);
    const M = [];
    if(isTimed(ex)){
      M.push({id:"time", label:"Time", f:sum(e=>totalSec(e)), fmt:v=>fmtTime(Math.round(v))});
      M.push({id:"longest", label:"Longest set", f:mx(e=>secOf(ex,e)), fmt:v=>fmtTime(Math.round(v))});
      if(anyKg) M.push({id:"heavy", label:"Heaviest", f:mx(e=>e.weight||0), fmt:kg});
      if(state.entries.some(e=>e.ex===ex.id && e.dist>0)) M.push({id:"dist", label:"Distance", f:sum(e=>e.dist||0), fmt:v=>big(v)+" m"});
    } else if(ex.bw){
      M.push({id:"reps", label:"Reps", f:sum(totalReps), fmt:big});
      M.push({id:"best", label:"Best set", f:mx(e=>repsOf(ex,e)), fmt:v=>big(v)+" reps"});
      if(anyKg) M.push({id:"heavy", label:"Added kg", f:mx(e=>e.weight||0), fmt:v=>"+"+kg(v)});
    } else {
      if(anyKg) M.push({id:"vol", label:"Kg moved", f:sum(e=>(e.weight||0)*totalReps(e)), fmt:v=>big(v)+" kg"});
      M.push({id:"reps", label:"Reps", f:sum(totalReps), fmt:big});
      if(anyKg) M.push({id:"heavy", label:"Heaviest", f:mx(e=>e.weight||0), fmt:kg});
    }
    return M;
  }
  /* ---------- week view (default): every exercise per day, Monday to Sunday ---------- */
  let wkOff = 0;      // 0 = this week, 1 = last week, …
  const WDN = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const MON3 = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const isoOf = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const kgS = v => (+(+v).toFixed(2))+"";
  /* one exercise on one day: the headline (totals) and the sets, grouped by weight */
  function daySummary(ex, sets){
    const timed = ex.type!=="reps";
    const reps = sets.reduce((a,e)=>a+totalReps(e),0), sec = sets.reduce((a,e)=>a+totalSec(e),0);
    const dist = sets.reduce((a,e)=>a+(e.dist||0),0), vol = sets.reduce((a,e)=>a+(e.weight||0)*totalReps(e),0);
    const tot = [sets.length+" set"+(sets.length>1?"s":"")];
    if(timed) tot.push(fmtTime(sec)); else tot.push(reps+" reps");
    if(dist) tot.push(big(dist)+" m");
    if(!timed && vol) tot.push(big(vol)+" kg moved");
    // the sets in order, a new group each time the weight changes: "8 kg × 16, 20 → 20 kg × 15, 20"
    const one = e => timed ? (ex.uni && (e.secL||e.secR) ? fmtTime(e.secL)+"/"+fmtTime(e.secR) : fmtTime(totalSec(e)))
                           : (ex.uni && (e.repsL||e.repsR) ? e.repsL+"/"+e.repsR : String(totalReps(e)));
    const groups = [];
    sets.forEach(e => { const g = groups[groups.length-1];
      if(g && g.kg===(e.weight||0)) g.v.push(one(e)); else groups.push({kg:e.weight||0, v:[one(e)]}); });
    const detail = groups.map(g => (g.kg ? '<b>'+kgS(g.kg)+' kg</b> × '+g.v.join(", ") : g.v.join(", ")+(timed ? "" : " reps"))).join(' <span class="wk-arrow">→</span> ');
    return {tot: tot.join(" · "), detail, reps, sec, vol, dist};
  }
  function renderWeek(box){
    const today = todayISO(), t = new Date(today+"T12:00:00");
    const mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay()+6)%7) - 7*wkOff);
    const days = [...Array(7)].map((_,i)=>{ const d = new Date(mon); d.setDate(mon.getDate()+i); return d; });
    const first = state.entries.reduce((a,e)=>!a || e.date<a ? e.date : a, null);
    const canBack = first && first < isoOf(mon);
    // navigation
    const nav = UI.h("div","wk-nav"); nav.dataset.noswipe = "1";
    const prev = UI.h("button","h-kb wk-btn","‹"), next = UI.h("button","h-kb wk-btn","›");
    [prev,next].forEach(b=>b.type="button");
    prev.setAttribute("aria-label","Previous week"); next.setAttribute("aria-label","Next week");
    prev.disabled = !canBack; next.disabled = wkOff===0;
    prev.onclick = () => { wkOff++; Juice.sfx("tap"); renderProgress(); };
    next.onclick = () => { wkOff = Math.max(0, wkOff-1); Juice.sfx("tap"); renderProgress(); };
    const a = days[0], z = days[6];
    const range = a.getMonth()===z.getMonth() ? a.getDate()+"–"+z.getDate()+" "+MON3[z.getMonth()] : a.getDate()+" "+MON3[a.getMonth()]+" – "+z.getDate()+" "+MON3[z.getMonth()];
    nav.append(prev, UI.h("div","wk-lbl",'<b>'+(wkOff===0 ? "This week" : wkOff===1 ? "Last week" : wkOff+" weeks ago")+'</b><span>'+range+'</span>'), next);
    box.appendChild(nav);
    // the days
    const list = UI.h("div","wk-days");
    let tDays = 0, tSets = 0, tVol = 0, tSec = 0, tReps = 0;
    days.forEach((d,i)=>{
      const iso = isoOf(d), es = state.entries.filter(e=>e.date===iso).sort((p,q)=>(p.t||0)-(q.t||0));
      const row = UI.h("div","wk-day"+(iso===today ? " today" : "")+(es.length ? "" : " off")+(iso>today ? " future" : ""));
      row.appendChild(UI.h("div","wk-date",'<b>'+WDN[i]+'</b><span>'+d.getDate()+'</span>'));
      const body = UI.h("div","wk-body");
      if(!es.length) body.appendChild(UI.h("span","wk-none", iso===today ? "today" : iso>today ? "" : "rest"));
      else {
        tDays++;
        const order = [];
        es.forEach(e=>{ if(!order.includes(e.ex)) order.push(e.ex); });
        order.forEach(id=>{
          const ex = byId(id) || {id, name:"(deleted exercise)", type:"reps", color:"#888"};
          const sets = es.filter(e=>e.ex===id), sm = daySummary(ex, sets);
          tSets += sets.length; tVol += sm.vol; tSec += sm.sec; if(ex.type==="reps") tReps += sm.reps;
          const it = UI.h("button","wk-ex"); it.type = "button"; it.setAttribute("aria-expanded","false");
          it.style.setProperty("--c", ex.color||"#888");
          it.innerHTML = '<span class="wk-sw"></span><span class="wk-main"><span class="wk-name">'+escapeHTML(ex.name)+'</span>'+
            '<span class="wk-tot">'+escapeHTML(sm.tot)+'</span><span class="wk-sets">'+sm.detail+'</span></span>';
          // tap: every set with how it felt, tags and notes
          const more = UI.h("div","wk-more"); more.hidden = true; more.style.setProperty("--c", ex.color||"#888");
          more.innerHTML = sets.map((e,n)=>{
            const f = UI.FEELS.find(x=>x.v===e.feel);
            const extra = [f ? f.label : "", ...(e.tags||[])].filter(Boolean).join(" · ");
            return '<div class="wk-set"><span class="wk-n">'+(n+1)+'</span><b>'+escapeHTML(QL.describe(e, ex) || "")+'</b>'+
              (extra ? '<span>'+escapeHTML(extra)+'</span>' : '')+(e.note ? '<em>“'+escapeHTML(e.note)+'”</em>' : '')+'</div>';
          }).join("");
          it.onclick = () => { more.hidden = !more.hidden; it.setAttribute("aria-expanded", String(!more.hidden)); Juice.sfx("tick"); };
          body.append(it, more);
        });
      }
      row.appendChild(body);
      list.appendChild(row);
    });
    box.appendChild(list);
    const goal = S().weeklyGoal || 2;
    const foot = [tDays+" day"+(tDays===1?"":"s")+" (goal "+goal+")", tSets+" set"+(tSets===1?"":"s")];
    if(tReps) foot.push(big(tReps)+" reps");
    if(tVol) foot.push(big(tVol)+" kg moved");
    if(tSec) foot.push(fmtTime(tSec)+" under work");
    box.appendChild(UI.h("div","wk-foot", tSets ? "Week: "+foot.join(" · ") : (wkOff===0 ? "Nothing logged yet this week. Tap + to start." : "Nothing logged this week.")));
  }

  function renderProgress(){
    const box = el("h-progress"); if(!box) return;
    box.innerHTML = "";
    const used = state.exercises.filter(ex => state.entries.some(e=>e.ex===ex.id));
    box.appendChild(UI.h("div","h-title h-titlerow","<span>Progress</span>"));
    if(!used.length){ box.appendChild(UI.h("p","h-empty","Log your first set with the + button and your progress grows here.")); return; }
    // view: the week (default) or the charts per exercise
    const view = S().homeView==="charts" ? "charts" : "week";
    const vs = UI.h("div","h-seg wk-view"); vs.setAttribute("role","radiogroup"); vs.setAttribute("aria-label","View");
    [["week","Week"],["charts","Charts"]].forEach(([k,l])=>{
      const b = UI.h("button","tag", l); b.type = "button"; b.setAttribute("role","radio"); b.setAttribute("aria-checked", k===view);
      b.onclick = () => { S().homeView = k; save(true); Juice.sfx("tap"); renderProgress(); };
      vs.appendChild(b);
    });
    box.firstChild.appendChild(vs);
    if(view==="week"){ renderWeek(box); return; }
    let ex = used.find(x=>x.id===S().homeEx) || used[0];
    // exercise chips
    const chips = UI.h("div","h-chips"); chips.dataset.noswipe = "1";
    used.forEach(x => {
      const b = UI.h("button","h-chip"); b.type = "button"; b.setAttribute("aria-pressed", x===ex);
      const cv = UI.h("canvas","px"); Pixel.drawIcon(cv, x);
      b.append(cv, UI.h("span", null, escapeHTML(x.name)));
      b.onclick = () => { S().homeEx = x.id; delete S().homeMetric; save(true); Juice.sfx("select"); Juice.haptic("select"); renderProgress(); };
      chips.appendChild(b);
    });
    box.appendChild(chips);
    // metric toggle
    const M = metricsFor(ex), m = M.find(x=>x.id===S().homeMetric) || M[0];
    const seg = UI.h("div","h-seg"); seg.setAttribute("role","radiogroup"); seg.setAttribute("aria-label","What to show");
    M.forEach(x => {
      const b = UI.h("button","tag", x.label); b.type = "button"; b.setAttribute("role","radio"); b.setAttribute("aria-checked", x===m);
      b.onclick = () => { S().homeMetric = x.id; save(true); Juice.sfx("tap"); renderProgress(); };
      seg.appendChild(b);
    });
    box.appendChild(seg);
    // chart type: pixel line (default, last 30 workouts) or bars (last 12)
    const kind = S().homeChart==="bars" ? "bars" : "line";
    const sw = UI.h("div","h-kind"); sw.setAttribute("role","radiogroup"); sw.setAttribute("aria-label","Chart type");
    [["line","Line","M0 6L2 4L4 5L7 1"],["bars","Bars","M0 7V4H2V7M3 7V1H5V7M6 7V3H8V7"]].forEach(([k,l,d])=>{
      const b = UI.h("button","h-kb", '<svg viewBox="0 0 8 8" aria-hidden="true"><path d="'+d+'"/></svg>'); b.type = "button";
      b.setAttribute("role","radio"); b.setAttribute("aria-checked", k===kind); b.setAttribute("aria-label", l+" chart");
      b.onclick = () => { S().homeChart = k; save(true); Juice.sfx("tap"); renderProgress(); };
      sw.appendChild(b);
    });
    box.firstChild.appendChild(sw);
    const W = workouts(e=>e.ex===ex.id).slice(kind==="line" ? -30 : -12);
    const pts = W.map(w => ({date:w.date, v:m.f(w.sets), n:w.sets.length}));
    const best = Math.max(...pts.map(p=>p.v)), last = pts[pts.length-1], first = pts[0];
    const head = UI.h("div","h-head");
    const trend = pts.length > 1 && first.v > 0 ? Math.round((last.v/first.v - 1)*100) : null;
    head.innerHTML = '<div><span>Last workout</span><b>'+escapeHTML(m.fmt(last.v))+'</b></div><div><span>Best</span><b>'+escapeHTML(m.fmt(best))+'</b></div>'+
      (trend!=null ? '<div><span>Since '+escapeHTML(shortDate(first.date))+'</span><b>'+(trend>=0?"+":"−")+Math.abs(trend)+'%</b></div>' : '');
    box.appendChild(head);
    if(kind==="line"){
      box.appendChild(lineChart(ex, m, pts));
      if(pts.length < 3) box.appendChild(UI.h("p","h-empty", "One dot per workout. A few more and you'll see the trend."));
      return;
    }
    // the bars
    const chart = UI.h("div","h-chart"); chart.style.setProperty("--c", ex.color);
    chart.setAttribute("role","img"); chart.setAttribute("aria-label", ex.name+", "+m.label.toLowerCase()+" per workout, last "+pts.length+": "+pts.map(p=>m.fmt(p.v)).join(", "));
    const bars = UI.h("div","h-bars"), tip = UI.h("div","h-tip"); tip.hidden = true;
    const H = 120, STEP = 4;
    pts.forEach((p,i) => {
      const h = best ? Math.max(STEP, Math.round(p.v/best*H/STEP)*STEP) : STEP;
      const col = UI.h("button","h-col"); col.type = "button";
      col.setAttribute("aria-label", shortDate(p.date)+": "+m.fmt(p.v));
      const bar = UI.h("i","h-bar"+(p.v===best ? " best" : "")); bar.style.height = h+"px";
      col.appendChild(bar);
      if(i===pts.length-1 || (p.v===best && i===pts.findIndex(q=>q.v===best))) col.appendChild(UI.h("b","h-val", escapeHTML(m.fmt(p.v))));
      col.onclick = () => {
        bars.querySelectorAll(".h-col").forEach(c=>c.classList.toggle("on", c===col));
        tip.innerHTML = '<b>'+escapeHTML(shortDate(p.date))+'</b> '+escapeHTML(m.fmt(p.v))+' <span>· '+p.n+' set'+(p.n>1?"s":"")+'</span>';
        tip.hidden = false; Juice.sfx("tick");
        const r = col.getBoundingClientRect(), cr = chart.getBoundingClientRect();
        tip.style.left = Math.max(0, Math.min(cr.width - 170, r.left - cr.left + r.width/2 - 85))+"px";
      };
      bars.appendChild(col);
      if(!Juice.reduced()) bar.animate([{height:"0px"},{height:h+"px"}], {duration:420, delay:i*35, easing:"steps(6,end)", fill:"backwards"});
    });
    const axis = UI.h("div","h-axis", '<span>'+escapeHTML(shortDate(first.date))+'</span><span>'+(pts.length>1 ? escapeHTML(shortDate(last.date)) : "")+'</span>');
    chart.append(tip, bars, axis);
    box.appendChild(chart);
    if(pts.length < 3) box.appendChild(UI.h("p","h-empty", "One bar per workout. A few more and you'll see the trend."));
  }

  /* ---------- pixel line chart ----------
     Drawn on a low-resolution canvas (1 art pixel = 2 css pixels) so it is
     real pixel art: a 2-pixel line, a dithered fill, square dots, a gold
     star on the best workout and a dashed gold "record line" that steps up
     at every new best. Tap anywhere to inspect the nearest workout. */
  function lineChart(ex, m, pts){
    const wrap = UI.h("div","h-chart h-line");
    wrap.setAttribute("role","img");
    wrap.setAttribute("aria-label", ex.name+", "+m.label.toLowerCase()+" per workout, last "+pts.length+": "+pts.map(p=>m.fmt(p.v)).join(", "));
    const cv = UI.h("canvas","px h-lc"), tip = UI.h("div","h-tip"); tip.hidden = true;
    const labels = UI.h("div","h-ylab");
    const axis = UI.h("div","h-axis", '<span>'+escapeHTML(shortDate(pts[0].date))+'</span><span>'+(pts.length>1 ? escapeHTML(shortDate(pts[pts.length-1].date)) : "")+'</span>');
    wrap.append(tip, labels, cv, axis);
    let sel = -1, geo = null, prog = 1;

    function layout(){
      const cssW = Math.max(200, wrap.clientWidth || 320), K = 2;
      const Wd = Math.floor(cssW / K), Hd = 74;
      cv.width = Wd; cv.height = Hd; cv.style.width = Wd*K+"px"; cv.style.height = Hd*K+"px";
      const vals = pts.map(p=>p.v), hi = Math.max(...vals), lo0 = Math.min(...vals);
      const span = Math.max(hi - lo0, hi*.1 || 1), lo = Math.max(0, lo0 - span*.25), top = hi + span*.12;
      const L = 3, R = Wd - 5, T = 7, B = Hd - 4;
      const X = i => pts.length===1 ? Math.round((L+R)/2) : Math.round(L + i*(R-L)/(pts.length-1));
      const Y = v => Math.round(B - (v - lo)/(top - lo || 1)*(B - T));
      geo = {Wd, Hd, K, L, R, T, B, X, Y, lo, top};
      labels.innerHTML = '<span>'+escapeHTML(m.fmt(hi))+'</span><span>'+escapeHTML(m.fmt(lo))+'</span>';
      labels.firstChild.style.top = (Y(hi)*K - 7)+"px"; labels.lastChild.style.top = (B*K - 7)+"px";
    }
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888";
    function draw(){
      const {Wd, Hd, L, R, T, B, X, Y} = geo, g = cv.getContext("2d");
      g.clearRect(0,0,Wd,Hd);
      const px = (x,y,c) => { g.fillStyle = c; g.fillRect(x,y,1,1); };
      const line = (x0,y0,x1,y1,f) => { // Bresenham
        const dx = Math.abs(x1-x0), dy = -Math.abs(y1-y0), sx = x0<x1?1:-1, sy = y0<y1?1:-1; let e = dx+dy;
        for(;;){ f(x0,y0); if(x0===x1 && y0===y1) break; const e2 = 2*e; if(e2>=dy){ e+=dy; x0+=sx; } if(e2<=dx){ e+=dx; y0+=sy; } }
      };
      const ink = css("--px-line"), rule = css("--rule"), col = ex.color, dark = Pixel.shade(col, -.35), gold = "#FFD23F";
      // dotted grid: four rows
      for(let k=0;k<4;k++){ const y = Math.round(T + k*(B-T)/3); for(let x=L; x<=R; x+=3) px(x, y, rule); }
      const cut = Math.round(L + (R-L)*prog);                      // reveal animation
      // the line path as y per column
      const ys = new Array(Wd).fill(null);
      for(let i=1;i<pts.length;i++) line(X(i-1),Y(pts[i-1].v),X(i),Y(pts[i].v),(x,y)=>{ if(ys[x]==null || y<ys[x]) ys[x] = y; });
      if(pts.length===1) ys[X(0)] = Y(pts[0].v);
      // dithered fill under the line (checkerboard = 50 % tone)
      g.globalAlpha = .45;
      for(let x=L; x<=Math.min(R,cut); x++) if(ys[x]!=null) for(let y=ys[x]+2; y<=B; y++) if((x+y)%2===0) px(x,y,col);
      g.globalAlpha = 1;
      // record line: running best, dashed gold, steps up at each new best
      let best = -Infinity;
      for(let i=0;i<pts.length;i++){
        if(pts[i].v > best) best = pts[i].v;
        const x0 = X(i), x1 = i<pts.length-1 ? X(i+1) : R, y = Y(best);
        for(let x=x0; x<=Math.min(x1,cut); x++) if(x%4<2) px(x, y, gold);
      }
      // the line, 2 pixels thick (colour on top, darker underneath)
      for(let i=1;i<pts.length;i++) line(X(i-1),Y(pts[i-1].v),X(i),Y(pts[i].v),(x,y)=>{ if(x<=cut){ px(x,y+1,dark); } });
      for(let i=1;i<pts.length;i++) line(X(i-1),Y(pts[i-1].v),X(i),Y(pts[i].v),(x,y)=>{ if(x<=cut) px(x,y,col); });
      // selection: dotted crosshair
      if(sel>=0){ const x = X(sel); for(let y=T-4; y<=B; y+=2) px(x,y,ink); }
      // dots (3×3 with outline), the best gets a gold star
      const hi = Math.max(...pts.map(p=>p.v)), bi = pts.findIndex(p=>p.v===hi);
      pts.forEach((p,i) => {
        const x = X(i), y = Y(p.v); if(x>cut) return;
        const big = i===sel || i===pts.length-1;
        const r = big ? 2 : 1;
        g.fillStyle = ink; g.fillRect(x-r-1, y-r-1, 2*r+3, 2*r+3);
        g.fillStyle = i===pts.length-1 ? "#FFFFFF" : col; g.fillRect(x-r, y-r, 2*r+1, 2*r+1);
        if(i===pts.length-1){ g.fillStyle = col; g.fillRect(x-r+1, y-r+1, 2*r-1, 2*r-1); }
      });
      if(bi>=0 && X(bi)<=cut){
        const x = X(bi), y = Y(hi) - 5;
        const star = ["..#..",".###.","#####",".###.","#.#.#"];
        star.forEach((row,j)=>[...row].forEach((c,k)=>{ if(c==="#") px(x-2+k, y-4+j, gold); }));
      }
      // baseline
      g.fillStyle = ink; g.fillRect(L-2, B+1, R-L+5, 2);
    }
    function pick(clientX){
      const r = cv.getBoundingClientRect(), x = (clientX - r.left) / geo.K;
      let bi = 0, bd = Infinity; pts.forEach((p,i)=>{ const d = Math.abs(geo.X(i) - x); if(d < bd){ bd = d; bi = i; } });
      if(bi!==sel){ sel = bi; Juice.sfx("tick"); Juice.haptic("tap"); }
      const p = pts[sel];
      tip.innerHTML = '<b>'+escapeHTML(shortDate(p.date))+'</b> '+escapeHTML(m.fmt(p.v))+' <span>· '+p.n+' set'+(p.n>1?"s":"")+'</span>';
      tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(wrap.clientWidth - 170, geo.X(sel)*geo.K - 85))+"px";
      draw();
    }
    cv.addEventListener("pointerdown", ev => { cv.setPointerCapture(ev.pointerId); pick(ev.clientX); });
    cv.addEventListener("pointermove", ev => { if(ev.buttons || ev.pointerType==="mouse") pick(ev.clientX); });
    cv.dataset.noswipe = "1";
    // draw once it's in the page (we need its width), then reveal left to right in pixel steps
    requestAnimationFrame(() => {
      layout();
      if(Juice.reduced()){ prog = 1; draw(); return; }
      const t0 = performance.now();
      const step = now => { prog = Math.min(1, Math.floor((now - t0)/700*12)/12); draw(); if(prog < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    let rw = 0;
    new ResizeObserver(() => { if(!wrap.isConnected || !geo) return; const w = wrap.clientWidth; if(w!==rw){ rw = w; layout(); draw(); } }).observe(wrap);
    return wrap;
  }

  /* ---------- recent workouts ---------- */
  let shown = 4;
  function renderRecent(){
    const box = el("h-recent"); if(!box) return;
    box.innerHTML = "";
    const all = workouts().reverse();
    box.appendChild(UI.h("div","h-title","Recent workouts"));
    if(!all.length){ box.appendChild(UI.h("p","h-empty","Nothing here yet. Your workouts show up here.")); return; }
    const list = UI.h("div","h-list");
    // two workouts on one day: show when each started, so "Today" and "Today" can be told apart
    const perDay = {}; all.forEach(w => perDay[w.date] = (perDay[w.date]||0)+1);
    const startOf = w => (w.s && w.s.start) || Math.min(...w.sets.map(e=>e.t||Infinity));
    const hhmm = t => isFinite(t) ? new Date(t).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : "";
    all.slice(0, shown).forEach(w => {
      const d = UI.h("details","h-work");
      const exs = {}; w.sets.forEach(e => (exs[e.ex] = exs[e.ex] || []).push(e));
      const mood = w.s && w.s.before!=null && w.s.after!=null
        ? '<span class="h-mood"><i style="background:'+Mood.COLORS[w.s.before-1]+'">'+w.s.before+'</i>→<i style="background:'+Mood.COLORS[w.s.after-1]+'">'+w.s.after+'</i></span>' : '';
      const dots = Object.keys(exs).map(id => { const ex = byId(id) || {color:"#888"}; return '<span class="dot" style="background:'+ex.color+'"></span>'; }).join("");
      d.innerHTML = '<summary><span class="h-date">'+escapeHTML(shortDate(w.date))+(perDay[w.date]>1 && hhmm(startOf(w)) ? ' <small class="h-time">'+hhmm(startOf(w))+'</small>' : '')+'</span><span class="h-dots">'+dots+'</span>'+
        (typeof Pain!=="undefined" && Pain.ofSession(w.s && w.s.id, w.date).length ? '<span class="h-painic" title="Pain logged">🩹</span>' : '')+
        '<span class="h-n">'+w.sets.length+' set'+(w.sets.length>1?"s":"")+'</span>'+mood+'</summary>';
      const body = UI.h("div","h-sets");
      const pains = typeof Pain!=="undefined" ? Pain.ofSession(w.s && w.s.id, w.date) : [];
      pains.forEach(i => { const ex = byId(i.ex) || {name:"Exercise"};
        body.appendChild(UI.h("div","h-pain", '🩹 <b>'+escapeHTML(ex.name)+'</b>: '+escapeHTML(Pain.describe(i))+(i.note ? ' <em>'+escapeHTML(i.note)+'</em>' : ''))); });
      Object.keys(exs).forEach(id => {
        const ex = byId(id) || {name:"Exercise", color:"#888"};
        body.appendChild(UI.h("div","h-ex", '<span class="dot" style="background:'+ex.color+'"></span>'+escapeHTML(ex.name)));
        exs[id].forEach((e,i) => {
          const r = UI.h("div","h-set");
          r.innerHTML = '<span class="h-i">'+(i+1)+'</span><span class="h-d">'+escapeHTML(byId(id) ? QL.describe(e, ex) : "")+
            (e.note ? ' <em>'+escapeHTML(e.note)+'</em>' : '')+'</span>';
          const del = UI.h("button","del","×"); del.type = "button"; del.setAttribute("aria-label","Delete this set");
          del.onclick = () => {
            if(!confirm("Delete this set? ("+QL.describe(e, ex)+")")) return;
            state.entries = state.entries.filter(x=>x.id!==e.id); save(true); renderAll(); toast("Set deleted");
          };
          r.appendChild(del); body.appendChild(r);
        });
      });
      d.appendChild(body);
      d.addEventListener("toggle", () => { if(d.open){ Juice.sfx("tap"); Juice.anim(body, [{opacity:0, transform:"translateY(-6px)"},{opacity:1, transform:"none"}], "snappy"); } });
      list.appendChild(d);
    });
    box.appendChild(list);
    if(all.length > shown){
      const more = UI.h("button","linkbtn h-more","Show more"); more.type = "button";
      more.onclick = () => { shown += 6; Juice.sfx("tap"); renderRecent(); };
      box.appendChild(more);
    }
  }

  function render(){ renderNudge(); renderProgress(); renderRecent(); }
  const _renderAll = renderAll;
  renderAll = function(){ _renderAll(); render(); };
  render();
  return {render, renderNudge, syncBackupNote, needsBackup, workouts};
})();
