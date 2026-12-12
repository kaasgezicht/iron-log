"use strict";
/* =======================================================
   PAIN LOG
   A small pain during a workout is a signal: stop that
   exercise for today. The next time you pick it, the app
   asks for a 2-minute warm-up first and starts you lighter.
   The warning stays until you finish a workout with that
   exercise without logging pain again (or tap "It's fine now").
   state.injuries: [{id, date, t, ex, where, how, note, session, ok}]
   ======================================================= */
const Pain = (() => {
  const WHERE = ["Shoulder","Elbow","Wrist / hand","Neck","Upper back","Lower back","Hip","Knee","Ankle / foot","Other"];
  const HOW = {twinge:"Small twinge", pain:"Clear pain", sharp:"Sharp / stabbing"};
  const WARM = 120;     // seconds of warm-up before an exercise that hurt last time
  const list = () => state.injuries || (state.injuries = []);

  /* the injury that still asks for care on this exercise (newest first), or null */
  function active(ex){
    const id = ex && ex.id; if(!id) return null;
    const mine = list().filter(i=>i.ex===id && !i.ok).sort((a,b)=>b.t-a.t)[0];
    if(!mine) return null;
    // a later workout with this exercise and no new pain: it went fine, the warning ends
    const done = state.entries.some(e=>e.ex===id && e.t > mine.t && e.session && e.session!==mine.session &&
      (state.sessions||[]).some(s=>s.id===e.session && s.end));
    return done ? null : mine;
  }
  const today = inj => inj && inj.date===todayISO();

  function log(o){
    const inj = {id:uid(), date:todayISO(), t:Date.now(), ex:o.ex, where:o.where||"", how:o.how||"twinge", note:o.note||"", session:o.session||null, ok:false};
    list().push(inj); save(true);
    return inj;
  }
  function resolve(inj){ inj.ok = true; save(true); if(typeof renderAll==="function") renderAll(); }
  function describe(inj){
    return HOW[inj.how].toLowerCase()+(inj.where ? " · "+inj.where.toLowerCase() : "");
  }
  const whenText = inj => {
    const n = Math.round((new Date(todayISO()+"T12:00:00") - new Date(inj.date+"T12:00:00"))/864e5);
    return n===0 ? "today" : n===1 ? "yesterday" : n+" days ago";
  };

  /* ---------- the sheet: where, how bad, then stop the exercise ---------- */
  function sheet(ex, onStop){
    const wrap = UI.h("div","mz pn"); wrap.setAttribute("role","dialog"); wrap.setAttribute("aria-modal","true"); wrap.setAttribute("aria-label","Log pain");
    const card = UI.h("div","mz-card pn-card");
    card.innerHTML = '<div class="mz-head"><div><div class="mz-k">'+escapeHTML(ex.name)+'</div><h3>🩹 Something hurts?</h3></div>'+
      '<button type="button" class="mz-x" aria-label="Close">✕</button></div>'+
      '<p class="pn-lead">Good that you listen to it. Pain during an exercise means: stop <b>this exercise</b> for today. Other exercises are fine if they don\'t hurt.</p>'+
      '<div class="pn-h">Where?</div><div class="pn-chips" data-k="where">'+WHERE.map(w=>'<button type="button" class="pn-c" data-v="'+w+'">'+w+'</button>').join("")+'</div>'+
      '<div class="pn-h">How does it feel?</div><div class="pn-chips" data-k="how">'+Object.keys(HOW).map(k=>'<button type="button" class="pn-c'+(k==="twinge"?" on":"")+'" data-v="'+k+'">'+HOW[k]+'</button>').join("")+'</div>'+
      '<input class="pn-note" placeholder="Note (optional): e.g. at the bottom of the rep" maxlength="140">'+
      '<p class="pn-next">Next time you pick '+escapeHTML(ex.name.toLowerCase())+', you\'ll get a 2-minute warm-up first and a lighter start.</p>'+
      '<p class="pn-warn">Pain that stays sharp, swelling, numbness or tingling, or dark pee with severe muscle pain: see a doctor.</p>';
    const stop = UI.h("button","pxbtn ql-wide primary pn-stop",'<span class="face">Stop '+escapeHTML(ex.name)+' for today</span>'); stop.type = "button";
    card.appendChild(stop);
    wrap.appendChild(card); document.body.appendChild(wrap);
    const pick = {where:"", how:"twinge"};
    card.querySelectorAll(".pn-chips").forEach(g=>g.querySelectorAll(".pn-c").forEach(b=>b.onclick = () => {
      Juice.sfx("tap"); const k = g.dataset.k, on = !(b.classList.contains("on") && k==="where");
      g.querySelectorAll(".pn-c").forEach(x=>x.classList.remove("on"));
      if(on) b.classList.add("on"); pick[k] = on ? b.dataset.v : (k==="how" ? "twinge" : "");
      if(k==="how" && !on){ g.querySelector('[data-v="twinge"]').classList.add("on"); }
    }));
    const close = () => { document.removeEventListener("keydown", onKey); wrap.remove(); };
    const onKey = ev => { if(ev.key==="Escape") close(); };
    document.addEventListener("keydown", onKey);
    wrap.onclick = ev => { if(ev.target===wrap){ Juice.sfx("back"); close(); } };
    card.querySelector(".mz-x").onclick = () => { Juice.sfx("back"); close(); };
    stop.onclick = () => {
      const inj = log({ex:ex.id, where:pick.where, how:pick.how, note:card.querySelector(".pn-note").value.trim(), session:(Sessions.open()||{}).id});
      Juice.haptic("tap"); Juice.sfx("select");
      close();
      toast("Logged. "+ex.name+" is done for today.");
      onStop && onStop(inj);
    };
    if(!Juice.reduced()) Juice.anim(card, [{transform:"translateY(30px) scale(.96)", opacity:0},{transform:"none", opacity:1}], "bouncy");
    setTimeout(()=>card.querySelector(".mz-x").focus({preventScroll:true}), 30);
  }

  /* ---------- the warm-up card, shown before the first set when an exercise hurt last time ----------
     ex, inj, onFine */
  function card(ex, inj, onFine){
    const box = UI.h("div","pn-wu");
    const sameDay = today(inj);
    box.innerHTML = '<div class="pn-wh">🩹 '+(sameDay ? "This hurt earlier today" : "Easy does it")+'</div>'+
      '<p><b>'+escapeHTML(ex.name)+'</b> gave you '+escapeHTML(describe(inj))+' '+whenText(inj)+(inj.note ? ' ("'+escapeHTML(inj.note)+'")' : '')+'.</p>'+
      (sameDay ? '<p>Better skip it for the rest of today. Pick another exercise that doesn\'t hurt.</p>'
        : '<p><b>Warm up for 2 minutes first:</b> 1 minute of easy movement for that area (circles, swings, marching on the spot), then 1 minute of the exercise itself, very light or half range. Start lighter than last time and stop if it hurts again.</p>');
    const row = UI.h("div","pn-wbtns");
    const go = UI.h("button","pxbtn ql-wide primary",'<span class="face">▶ Start 2-minute warm-up</span>'); go.type = "button";
    const fine = UI.h("button","tag pn-fine","It's fine now"); fine.type = "button";
    if(!sameDay) row.appendChild(go);
    row.appendChild(fine); box.appendChild(row);
    go.onclick = () => {
      Juice.sfx("select");
      const t = UI.rest(WARM, () => toast("Warmed up. Go easy on the first set."), {title:"Warm-up · "+ex.name, body:"2 easy minutes before your first set"});
      t.el.querySelector(".rest-lbl").textContent = "Warm-up";
      go.replaceWith(t.el);
    };
    fine.onclick = () => { Juice.sfx("tap"); resolve(inj); box.remove(); onFine && onFine(); toast("Glad to hear it. Still: start light."); };
    return box;
  }

  /* for the recent workouts list */
  function ofSession(sid, date){
    return list().filter(i=>i.session ? i.session===sid : i.date===date);
  }

  return {WHERE, HOW, WARM, active, log, resolve, sheet, card, describe, ofSession, list};
})();
