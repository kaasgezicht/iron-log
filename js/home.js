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
  function renderProgress(){
    const box = el("h-progress"); if(!box) return;
    box.innerHTML = "";
    const used = state.exercises.filter(ex => state.entries.some(e=>e.ex===ex.id));
    box.appendChild(UI.h("div","h-title","Progress"));
    if(!used.length){ box.appendChild(UI.h("p","h-empty","Log your first set with the + button and your progress grows here.")); return; }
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
    // data: last 12 workouts with this exercise
    const W = workouts(e=>e.ex===ex.id).slice(-12);
    const pts = W.map(w => ({date:w.date, v:m.f(w.sets), n:w.sets.length}));
    const best = Math.max(...pts.map(p=>p.v)), last = pts[pts.length-1], first = pts[0];
    const head = UI.h("div","h-head");
    const trend = pts.length > 1 && first.v > 0 ? Math.round((last.v/first.v - 1)*100) : null;
    head.innerHTML = '<div><span>Last workout</span><b>'+escapeHTML(m.fmt(last.v))+'</b></div><div><span>Best</span><b>'+escapeHTML(m.fmt(best))+'</b></div>'+
      (trend!=null ? '<div><span>Since '+escapeHTML(shortDate(first.date))+'</span><b>'+(trend>=0?"+":"−")+Math.abs(trend)+'%</b></div>' : '');
    box.appendChild(head);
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

  /* ---------- recent workouts ---------- */
  let shown = 4;
  function renderRecent(){
    const box = el("h-recent"); if(!box) return;
    box.innerHTML = "";
    const all = workouts().reverse();
    box.appendChild(UI.h("div","h-title","Recent workouts"));
    if(!all.length){ box.appendChild(UI.h("p","h-empty","Nothing here yet. Your workouts show up here.")); return; }
    const list = UI.h("div","h-list");
    all.slice(0, shown).forEach(w => {
      const d = UI.h("details","h-work");
      const exs = {}; w.sets.forEach(e => (exs[e.ex] = exs[e.ex] || []).push(e));
      const mood = w.s && w.s.before!=null && w.s.after!=null
        ? '<span class="h-mood"><i style="background:'+Mood.COLORS[w.s.before-1]+'">'+w.s.before+'</i>→<i style="background:'+Mood.COLORS[w.s.after-1]+'">'+w.s.after+'</i></span>' : '';
      const dots = Object.keys(exs).map(id => { const ex = byId(id) || {color:"#888"}; return '<span class="dot" style="background:'+ex.color+'"></span>'; }).join("");
      d.innerHTML = '<summary><span class="h-date">'+escapeHTML(shortDate(w.date))+'</span><span class="h-dots">'+dots+'</span>'+
        '<span class="h-n">'+w.sets.length+' set'+(w.sets.length>1?"s":"")+'</span>'+mood+'</summary>';
      const body = UI.h("div","h-sets");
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
