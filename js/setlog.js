"use strict";
/* =======================================================
   SET LOG (main page)
   A grid: one row per workout (newest on top), one column
   per set. Each tile shows reps (big) and kg (small); the
   weight can change mid-workout, so it lives on every set.
   Colour = weight: one shade per bell, deeper = heavier,
   so a switch shows at a glance. ▲ = more than that set last time,
   ★ = best set ever. Right column: total reps + kg moved.
   Only kettlebell swings for now (EX).
   Design notes: rows are spaced further apart than columns
   (proximity groups a workout), no zebra stripes, one row
   height, tabular figures, numbers in the totals column
   right-aligned, colour encodes one thing only (weight).
   ======================================================= */
const SetLog = (() => {
  const EX = "kb";
  const PAGE = 5, MAXCOLS = 5;
  const WD = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  let shown = PAGE, seen = null, picked = null;
  const el = id => document.getElementById(id);
  const fmt = n => Math.round(n).toLocaleString("en-US");
  const kgTxt = v => (Math.round(v*10)/10)+" kg";

  function workouts(ex){
    const by = {};
    state.entries.forEach((e,i)=>{ if(e.ex===ex.id) (by[e.date] || (by[e.date] = [])).push({e,i}); });
    return Object.keys(by).sort().reverse().map(date=>{
      const sets = by[date].sort((a,b)=>(a.e.t||0)-(b.e.t||0) || a.i-b.i)
        .map(({e})=>({id:e.id, reps:totalReps(e), kg:e.weight||0}));
      const cnt = {}; sets.forEach(s=>cnt[s.kg] = (cnt[s.kg]||0)+1);
      const kg = +Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a] || b-a)[0];
      return {date, sets, kg, reps: sets.reduce((a,s)=>a+s.reps,0), vol: sets.reduce((a,s)=>a+s.reps*s.kg,0)};
    });
  }
  // beat last time: same set number, more reps at the same or more weight (or more weight, same reps)
  const beats = (s, p) => !!p && ((s.kg>=p.kg && s.reps>p.reps) || (s.kg>p.kg && s.reps>=p.reps));
  const score = s => s.kg ? s.kg*s.reps : s.reps;

  function dateLabel(iso){
    if(iso===todayISO()) return {main:"Today", sub:""};
    const d = new Date(iso+"T12:00:00");
    return {main: d.getDate()+" "+MON[d.getMonth()], sub: WD[d.getDay()]};
  }

  function render(){
    const box = el("h-sets"); if(!box) return;
    const ex = state.exercises.find(x=>x.id===EX);
    if(!ex){ box.hidden = true; return; }
    box.hidden = false;
    const all = workouts(ex);
    const live = !(typeof QL!=="undefined" && QL.isOpen && QL.isOpen());
    const ids = new Set(all.flatMap(w=>w.sets.map(s=>s.id)));
    const fresh = live && seen ? [...ids].filter(id=>!seen.has(id)) : [];
    const first = live && !seen;
    if(live) seen = ids;

    box.innerHTML = "";
    const title = UI.h("div","h-title sl-title");
    const ic = UI.h("canvas","px sl-icon"); ic.setAttribute("aria-hidden","true"); Pixel.paint(ic, Pixel.icon(Pixel.iconFor(ex), ex.color));
    title.append(ic, UI.h("span", null, "Sets · "+escapeHTML(ex.name)));
    box.appendChild(title);
    if(!all.length){ box.appendChild(UI.h("p","h-empty","No swings logged yet. Your sets will line up here, workout by workout.")); return; }

    const rows = all.slice(0, shown);
    const cols = Math.max(3, ...rows.map(w=>w.sets.length));
    // colour = weight: every bell you use gets its own shade (light = light bell, deep = heavy)
    const bells = [...new Set(all.flatMap(w=>w.sets.map(s=>s.kg)))].sort((a,b)=>a-b);
    const shade = kg => bells.length>1 ? Math.round(26 + bells.indexOf(kg)/(bells.length-1)*74) : 70;
    let best = null; all.forEach(w=>w.sets.forEach(s=>{ if(!best || score(s) > score(best)) best = s; })); // newest first, so ties keep the newest

    const wrap = UI.h("div","sl-wrap"+(cols>MAXCOLS ? " scroll" : ""));
    const grid = UI.h("div","sl-grid");
    grid.setAttribute("role","table"); grid.setAttribute("aria-label", "Sets of "+ex.name+", newest workout first");
    grid.style.setProperty("--cols", cols);
    grid.style.setProperty("--c", ex.color);
    // header
    const hr = UI.h("div","sl-row sl-head"); hr.setAttribute("role","row");
    hr.appendChild(cell("span","sl-h sl-dh","Date","columnheader"));
    for(let i=0;i<cols;i++) hr.appendChild(cell("span","sl-h", (i===0 ? "Set " : "")+(i+1), "columnheader"));
    hr.appendChild(cell("span","sl-h sl-th","Total","columnheader"));
    grid.appendChild(hr);

    rows.forEach((w, ri)=>{
      const prev = all[ri+1], L = dateLabel(w.date), today = w.date===todayISO();
      const r = UI.h("div","sl-row"+(today ? " today" : "")); r.setAttribute("role","row"); r.dataset.date = w.date;
      const dc = cell("div","sl-date",
        '<b>'+L.main+'</b>'+(L.sub ? '<small>'+L.sub+'</small>' : ''), "rowheader");
      r.appendChild(dc);
      for(let i=0;i<cols;i++){
        const s = w.sets[i];
        if(!s){ r.appendChild(cell("span","sl-empty","","cell")); continue; }
        const mix = shade(s.kg);
        const up = beats(s, prev && prev.sets[i]), star = s===best;
        const b = UI.h("button","sl-tile"+(up ? " up" : "")+(star ? " best" : "")+(mix>=70 ? " dark" : "")+(picked===s.id ? " on" : ""),
          '<b>'+s.reps+'</b>'+(s.kg ? '<small>'+(Math.round(s.kg*10)/10)+' kg</small>' : ''));
        b.type = "button"; b.dataset.id = s.id;
        b.style.setProperty("--mix", mix+"%");
        b.setAttribute("aria-label", "Set "+(i+1)+": "+s.reps+" reps"+(s.kg ? " at "+kgTxt(s.kg) : "")+(up ? ", more than last time" : "")+(star ? ", best set ever" : ""));
        b.onclick = () => { picked = picked===s.id ? null : s.id; Juice.sfx("tap"); Juice.haptic("tap"); detail(box, w, i, prev); box.querySelectorAll(".sl-tile").forEach(x=>x.classList.toggle("on", x.dataset.id===picked)); };
        const c = cell("span","sl-cell","","cell"); c.appendChild(b); r.appendChild(c);
      }
      r.appendChild(cell("div","sl-tot", '<b>'+w.reps+'</b><small>'+(w.vol ? fmt(w.vol)+" kg" : "reps")+'</small>', "cell"));
      grid.appendChild(r);
    });
    wrap.appendChild(grid);
    box.appendChild(wrap);
    box.appendChild(UI.h("div","sl-detail")).setAttribute("aria-live","polite");
    if(picked){ const w = rows.find(w=>w.sets.some(s=>s.id===picked)); if(w){ const i = w.sets.findIndex(s=>s.id===picked); detail(box, w, i, all[all.indexOf(w)+1]); } }

    const foot = UI.h("div","sl-foot");
    const sw = bells.filter(k=>k).slice(-5).map(k=>'<span class="sl-sw"><i style="--mix:'+shade(k)+'%"></i>'+(Math.round(k*10)/10)+'</span>').join('');
    foot.appendChild(UI.h("span","sl-legend",(sw ? sw+'<span>kg</span>' : '')+'<span class="sl-up">▲</span> beat last time <span class="sl-star">★</span> best'));
    if(all.length > PAGE){
      const more = UI.h("button","linkbtn sl-more", shown < all.length ? "Earlier ("+(all.length-shown)+") ▾" : "Fewer ▴"); more.type = "button";
      more.onclick = () => { shown = shown < all.length ? shown + PAGE : PAGE; Juice.sfx("tap"); render(); };
      foot.appendChild(more);
    }
    box.appendChild(foot);

    if(Juice.reduced()) return;
    if(first) intro(grid);
    else if(fresh.length) celebrate(grid, fresh);
  }
  function cell(tag, cls, html, role){ const c = UI.h(tag, cls, html); c.setAttribute("role", role); return c; }

  function detail(box, w, i, prev){
    const d = box.querySelector(".sl-detail"); if(!d) return;
    if(!picked){ d.innerHTML = ""; d.classList.remove("open"); return; }
    const s = w.sets[i], p = prev && prev.sets[i], L = dateLabel(w.date);
    let h = '<b>'+L.main+(L.sub ? " "+L.sub : "")+' · set '+(i+1)+'</b> '+s.reps+' reps'+(s.kg ? ' × '+kgTxt(s.kg)+' = '+fmt(s.kg*s.reps)+' kg' : '');
    if(p){
      const dr = s.reps - p.reps, dk = s.kg - p.kg;
      h += '<span class="sl-vs">last time '+p.reps+(p.kg ? ' × '+kgTxt(p.kg) : '')+
        (dk ? ' · '+(dk>0?'+':'')+kgTxt(dk) : '')+(dr ? ' · '+(dr>0?'+':'')+dr+' reps' : (dk ? '' : ' · same'))+'</span>';
    }
    d.innerHTML = h; d.classList.add("open");
  }

  /* opening the app: rows step in, tiles pop left to right */
  function intro(grid){
    grid.querySelectorAll(".sl-row:not(.sl-head)").forEach((r,ri)=>{
      r.animate([{opacity:0, transform:"translateY(-6px)"},{opacity:1, transform:"none"}], {duration:220, delay:ri*60, easing:"steps(4,end)", fill:"backwards"});
      r.querySelectorAll(".sl-tile").forEach((t,ci)=>t.animate([{transform:"scale(0)"},{transform:"scale(1.2)", offset:.6},{transform:"none"}],
        {duration:220, delay:ri*60+120+ci*40, easing:"steps(4,end)", fill:"backwards"}));
    });
  }
  /* a new set: the tile pops in; beating last time gets a little fanfare */
  function celebrate(grid, ids){
    ids.forEach((id, k)=>{
      const t = grid.querySelector('.sl-tile[data-id="'+id+'"]'); if(!t) return;
      const d = 250 + k*180;
      const row = t.closest(".sl-row");
      if(row && row.classList.contains("today") && row.querySelectorAll(".sl-tile").length===1)
        row.animate([{opacity:0, transform:"translateY(-10px)"},{opacity:1, transform:"none"}], {duration:260, easing:"steps(5,end)", fill:"backwards"});
      t.animate([{transform:"scale(0) rotate(-12deg)"},{transform:"scale(1.35) rotate(4deg)", offset:.55},{transform:"scale(.92)", offset:.8},{transform:"none"}],
        {duration:420, delay:d, easing:"steps(8,end)", fill:"backwards"});
      setTimeout(()=>{
        Juice.note(659, .05, "square", .04);
        if(t.classList.contains("up") || t.classList.contains("best")){
          setTimeout(()=>{ Juice.note(988, .05, "square", .04); Juice.note(1319, .08, "triangle", .04); Juice.haptic("select"); }, 120);
          const r = t.getBoundingClientRect();
          Juice.confetti(r.left + r.width/2, r.top + 4, t.classList.contains("best") ? ["#FFD23F","#FFE680","#FFFFFF"] : ["#3DDC97","#FFFFFF", getComputedStyle(t).getPropertyValue("--c").trim() || "#1F4FD8"], 14);
          t.classList.add("cheer"); setTimeout(()=>t.classList.remove("cheer"), 1200);
        }
      }, d+200);
    });
  }

  const _renderAll = renderAll;
  renderAll = function(){ _renderAll(); render(); };
  render();
  return {render, workouts};
})();
