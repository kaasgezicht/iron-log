"use strict";
/* =======================================================
   SESSIONS + MOOD CHECK-IN
   A session is one workout. Mood is asked (1-10, skippable)
   when it starts and again when it ends, so the effect of
   training on how you feel can be tracked over time.
   ======================================================= */
const Sessions = (() => {
  const STALE = 3*3600e3; // an open session goes stale after 3 h without sets
  const list = () => state.sessions || (state.sessions = []);
  const open = () => list().find(s=>!s.end) || null;
  const setsOf = s => s ? state.entries.filter(e=>e.session===s.id) : [];
  function lastActivity(s){ let t = s.start; setsOf(s).forEach(e=>{ if(e.t>t) t = e.t; }); return t; }
  const isStale = s => s.date!==todayISO() || Date.now()-lastActivity(s) > STALE;
  function remove(s){ state.sessions = list().filter(x=>x!==s); save(true); }
  /* Called on app start / dialog open. Drops empty stale sessions and
     returns a stale session that still needs its "after" check-in. */
  function stalePending(){
    const s = open(); if(!s || !isStale(s)) return null;
    if(!setsOf(s).length){ remove(s); return null; }
    return s;
  }
  function start(before){ if(typeof Coach!=="undefined") Coach.newSession(); const s = normalizeSession({date:todayISO(), start:Date.now(), before}); list().push(s); save(true); return s; }
  function finish(s, after){ if(!s) return; s.after = after; s.end = Date.now(); save(true); }
  return {open, setsOf, isStale, stalePending, start, finish, remove, lastActivity};
})();

const Mood = (() => {
  const LABELS = {1:"Really rough",2:"Rough",3:"Low",4:"Meh",5:"Okay",6:"Alright",7:"Good",8:"Really good",9:"Great",10:"Amazing"};
  const face = v => v<=2 ? "sad" : v<=4 ? "meh" : v<=6 ? "normal" : v<=8 ? "happy" : "happy";
  // cool → warm, never red: low scores aren't "bad"
  const COLORS = ["#7B6FD6","#7F7AD9","#6F8BE0","#5E9CE3","#4FAEDC","#45BBCB","#45C6B0","#4FCF93","#6DD579","#95D85E"];

  /* Builds the 1-10 picker. opts: {value, onPick(v)} → {el, get} */
  function picker(opts={}){
    let cur = opts.value || 0;
    const root = UI.h("div","mood"); root.dataset.noswipe = "1";
    root.setAttribute("role","radiogroup"); root.setAttribute("aria-label","Mood from 1 to 10");
    for(let v=1; v<=10; v++){
      const b = UI.h("button","pxbtn mood-b");
      b.type = "button"; b.setAttribute("role","radio"); b.setAttribute("aria-checked", v===cur);
      b.setAttribute("aria-label", v+": "+LABELS[v]);
      b.style.setProperty("--mc", COLORS[v-1]);
      b.innerHTML = '<span class="face">'+v+'</span>';
      b.onclick = () => {
        cur = v;
        root.querySelectorAll(".mood-b").forEach(x=>x.setAttribute("aria-checked", x===b));
        Juice.note(330*Math.pow(2, (v-1)/9), .08, "triangle", .07); Juice.haptic("select");
        Juice.anim(b, [{transform:"translateY(-5px) scale(1.12)"},{transform:"none"}], "bouncy");
        opts.onPick && opts.onPick(v);
      };
      root.appendChild(b);
    }
    return {el:root, get:()=>cur};
  }

  /* Text for the change from before to after: warm, never judgmental. */
  function deltaText(before, after){
    if(before==null || after==null) return "Thanks for checking in.";
    const d = after - before;
    if(d>=3) return "Wow, +"+d+"! Moving really helped today.";
    if(d>0) return "+"+d+" — a little lift. Nice.";
    if(d===0) return "Steady. Showing up still counts.";
    return "A bit lower than before. That's okay. Rest well, you still showed up.";
  }
  return {picker, LABELS, face, COLORS, deltaText};
})();
