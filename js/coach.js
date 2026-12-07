"use strict";
/* =======================================================
   COACH: what the mascot says, and how the app adapts to
   the mental check-in (see PLAN.md 4e and 4g).

   Modes, from the check-in score at the start of a workout:
     gentle (1-3)  the win is being here: no targets, longer
                   rest, softer juice, stopping is always fine
     steady (4-6, or skipped)
     up     (7-10) playful, a bit more juice

   Copy rules (checked by tests/coach.test.js for gentle):
   celebrate the decision, not the number; never "only",
   "just", "even", "at least"; no "!!!"; the friend test.
   ======================================================= */
const Coach = (() => {
  const MODES = ["gentle","steady","up"];
  const modeOf = v => v==null ? "steady" : v<=3 ? "gentle" : v>=7 ? "up" : "steady";
  const mode = s => modeOf(s ? s.before : null);

  /* ---------- line bank: mascot → moment → mode → lines ----------
     {what} = the set ("24 kg × 15"), {n} = set number,
     {before}/{after} = check-in scores. */
  const LINES = {
    pip: {
      checkin: {
        gentle: ["Thanks for telling me. We'll keep it easy today.",
                 "Okay. Heavy day. We go slow, and you can stop any time.",
                 "Got it. No targets today. Showing up is the whole plan."],
        steady: ["Okay! Let's get moving.", "Good to see you. Let's go.", "Solid. Let's see what today brings."],
        up:     ["Ooh, good day! Let's make it fun.", "Love that. Let's ride that energy.", "Nice! Might be a day to try something new."],
      },
      pick: {
        gentle: ["Pick whatever feels doable. No targets today.", "Anything counts today. Pick one."],
        steady: ["What are we doing first?", "Pick one and let's go."],
        up:     ["Feeling good? Pick your favourite and let's go!", "Big energy. What's first?"],
      },
      first: {
        gentle: ["You did it. That first set on a hard day is the hardest one.",
                 "First set done. The hard part is behind you.",
                 "You showed up on a tough day and moved. That counts."],
        steady: ["First set in the bag! {what}.", "{what}. Nice start!", "And we're rolling. {what}."],
        up:     ["{what}! Strong start!", "Look at you go. {what} to open.", "First set: {what}. Today's a good one."],
      },
      set: {
        gentle: ["Another set. Nice and steady.", "That's set {n}. Take your time.", "Good. Breathe, there's no rush."],
        steady: ["Set {n} done. {what}.", "Another one in the bag!", "Clean set. Same again?"],
        up:     ["Set {n}! You're flying today.", "{what}. Smooth!", "Again? Again!"],
      },
      beat: {
        gentle: ["Another set. Nice and steady."],
        steady: ["One more than last time. Sneaky progress.", "Past last time. Nice."],
        up:     ["Beat last time! Look at that.", "New best for this one. Pip is impressed."],
      },
      restEnd: {
        gentle: ["Whenever you're ready. Or call it a day, both are good.", "Ready when you are. No rush."],
        steady: ["Almost time. Shake it out.", "Get ready, next set soon."],
        up:     ["Time's nearly up. Let's go again!", "Ready? Let's go!"],
      },
      wrap: {
        gentle: ["That one felt like a lot. Calling it here is a strong choice.",
                 "You've done plenty for a day like this. Want to finish up?"],
        steady: ["Two max sets in a row. A longer rest, or finish on a high?", "That was max effort. Rest longer or wrap up. Both are smart."],
        up:     ["Two max sets in a row. A longer rest, or finish on a high?", "That was max effort. Rest longer or wrap up. Both are smart."],
      },
      finishLead: {
        gentle: ["You came on a hard day. That's the part that builds the habit."],
        steady: ["Showed up. That's the hard part."],
        up:     ["What a session."],
      },
      finishUp: {
        gentle: ["Moving helped a bit today.", "A little lighter than when you came in. Glad you came."],
        steady: ["Nice lift. Moving helps.", "Up from where you started. That's the training working."],
        up:     ["A good day got better!", "Even more good mood. Love that."],
      },
      finishSame: {
        gentle: ["Steady. Thanks for showing up today."],
        steady: ["Same as before. Showing up still counts."],
        up:     ["Still flying. Nice."],
      },
      finishDown: {
        gentle: ["Thanks for being honest. Training doesn't fix every day. You still showed up.",
                 "Some days are like that. Rest well. You came, and that matters."],
        steady: ["A bit lower than before. That's okay. Rest well, you still showed up."],
        up:     ["A bit lower now. Maybe tired? Rest well, you did good work."],
      },
    },
  };
  const MOMENTS = Object.keys(LINES.pip);
  const BANNED = /\b(only|just|even|at least)\b|!!!/i;

  /* ---------- form tips: reminders, not corrections ----------
     spot: body part to point at; at: phase of the exercise clip to pause on */
  const TIPS = {
    kettlebell: [
      {t:"Brace like someone's about to poke your belly.", spot:"core", at:.5},
      {t:"It's a hinge, not a squat: hips back, shins nearly vertical.", spot:"hips", at:0},
      {t:"Snap your hips and squeeze your glutes at the top.", spot:"hips", at:.42},
      {t:"Arms are ropes. Let your hips do the work.", spot:"shoulders", at:.42},
      {t:"Hike the bell high between your thighs.", spot:"hips", at:0},
      {t:"Breathe out sharply at the top.", spot:"head", at:.5},
      {t:"Let the bell float. Don't lift it with your arms.", spot:"hands", at:.5},
      {t:"Neck neutral, eyes a few metres ahead.", spot:"head", at:.24},
    ],
    pushup: [
      {t:"One straight line from head to heels.", spot:"core", at:0},
      {t:"Squeeze your glutes and abs so your hips don't sag.", spot:"hips", at:.5},
      {t:"Hands under your shoulders.", spot:"hands", at:0},
      {t:"Elbows about 45°, not flared out.", spot:"shoulders", at:.5},
      {t:"Chest to the floor, then push the floor away.", spot:"shoulders", at:.5},
    ],
    pullup: [
      {t:"Start from a dead hang.", spot:"shoulders", at:0},
      {t:"Pull your shoulders down first.", spot:"shoulders", at:.12},
      {t:"Chest to the bar.", spot:"core", at:.46},
      {t:"Lower slowly, all the way down.", spot:"shoulders", at:.72},
      {t:"No swinging. Keep it controlled.", spot:"hips", at:.3},
    ],
    abwheel: [
      {t:"Tuck your tailbone, round your lower back a little.", spot:"hips", at:.5},
      {t:"Never let your hips sag.", spot:"hips", at:.5},
      {t:"Only roll as far as you can come back from.", spot:"hands", at:.5},
      {t:"Breathe out on the way out.", spot:"head", at:.45},
    ],
    farmer: [
      {t:"Stand tall. Don't lean toward the bell.", spot:"shoulders", at:0},
      {t:"Brace your sides like a wall.", spot:"core", at:0},
      {t:"Crush the handle.", spot:"hands", at:0},
      {t:"Shoulders level.", spot:"shoulders", at:.25},
      {t:"Short, steady steps.", spot:"feet", at:.25},
    ],
    squat: [
      {t:"Feet planted, knees follow your toes.", spot:"knees", at:.5},
      {t:"Chest up.", spot:"shoulders", at:.5},
      {t:"Push the floor away to stand up.", spot:"feet", at:.5},
    ],
    plank: [
      {t:"One straight line. Squeeze your glutes.", spot:"hips", at:0},
      {t:"Shoulders over your hands, push the floor away.", spot:"shoulders", at:0},
      {t:"Breathe slowly, don't hold your breath.", spot:"head", at:0},
    ],
    dumbbell: [
      {t:"Elbows pinned to your sides.", spot:"shoulders", at:.42},
      {t:"Lower slowly, no swinging.", spot:"core", at:.78},
    ],
    rest: [
      {t:"Breathe in for 4, out for 6.", spot:"head", at:null},
      {t:"Shake out your grip.", spot:"hands", at:null},
      {t:"A sip of water?", spot:"head", at:null},
    ],
  };
  function tipKind(ex){
    const k = Pixel.iconFor(ex);
    if(k==="timer") return "plank";
    if(k==="dumbbell" && ex.type==="reps" && ex.bw) return "squat";
    if(k==="dumbbell" && ex.type!=="reps") return usesWeight(ex) ? "farmer" : "plank";
    return TIPS[k] ? k : "rest";
  }

  /* ---------- picking lines (no repeats within a session) ---------- */
  const used = new Set();
  const mascot = () => (state.settings.mascot && LINES[state.settings.mascot]) ? state.settings.mascot : "pip";
  const fill = (t, v={}) => t.replace(/\{(\w+)\}/g, (m,k)=> v[k]!=null ? v[k] : "");
  function pickFrom(list, key){
    const fresh = list.filter(x=>!used.has(key+(x.t||x)));
    const pool = fresh.length ? fresh : list;
    const x = pool[Math.floor(Math.random()*pool.length)];
    used.add(key+(x.t||x));
    return x;
  }
  function line(moment, md="steady", vars){
    const bank = (LINES[mascot()][moment] || LINES.pip[moment] || {});
    const list = bank[md] || bank.steady || [];
    return list.length ? fill(pickFrom(list, moment+md), vars) : "";
  }
  function newSession(){ used.clear(); }

  function finish(s){
    const md = mode(s);
    if(s.before==null || s.after==null) return "Thanks for checking in.";
    const d = s.after - s.before;
    return line(d>0 ? "finishUp" : d===0 ? "finishSame" : "finishDown", md, {before:s.before, after:s.after});
  }

  /* repeated very low check-ins: a quiet, once-in-two-weeks card */
  function needsHelpCard(){
    const since = Date.now() - 14*864e5, S = state.settings;
    if(S.helpShown && Date.now() - S.helpShown < 14*864e5) return false;
    let low = 0;
    (state.sessions||[]).forEach(s=>{ if((s.end||s.start) >= since){ if(s.before!=null && s.before<=2) low++; if(s.after!=null && s.after<=2) low++; } });
    return low >= 3;
  }
  function helpCard(){
    state.settings.helpShown = Date.now(); save(true);
    const c = UI.h("div","help-card");
    c.innerHTML = "<b>Rough stretch lately.</b><span>Talking to someone you trust, your GP or a local helpline can help too. "+
      "I'm a training buddy, not a therapist, but I'm glad you keep showing up.</span>";
    const x = UI.h("button","linkbtn","Okay"); x.type = "button";
    x.onclick = () => { Juice.anim(c, [{opacity:1},{opacity:0, transform:"scale(.95)"}], "snappy", {fill:"forwards"}).finished.then(()=>c.remove()); };
    c.appendChild(x);
    return c;
  }

  /* ---------- speech bubble with a typewriter and voice blips ---------- */
  const VOICE = {pip: 520};
  function say(bubble, text, md){
    bubble.hidden = false;
    clearInterval(bubble._t);
    const out = bubble.querySelector(".say-t") || bubble;
    if(Juice.reduced()){ out.textContent = text; return; }
    let i = 0; out.textContent = "";
    Juice.anim(bubble, [{transform:"scale(.85)", opacity:.4},{transform:"none", opacity:1}], "bouncy");
    const voice = state.settings.coachVoice!==false, base = VOICE[mascot()] || 520;
    bubble._t = setInterval(()=>{
      i += 2; out.textContent = text.slice(0, i);
      if(voice && i%4===0 && text[i-1]!==" ") Juice.note(base*(1+Math.random()*.3), .028, "square", md==="gentle" ? .012 : .02);
      if(i>=text.length){ clearInterval(bubble._t); out.textContent = text; }
    }, 24);
  }

  /* ---------- the rest-time coach ----------
     o: {F, cfg, ex, entry, seconds, md, first, beat, wrap, startDelay}
     Pip does slow shadow reps and breathes, talks in three beats
     (reaction → form tip → ready), and points at body parts. */
  function rest(o){
    const {F, cfg, ex, md} = o, pip = F.pip;
    const bubble = UI.h("div","say", '<span class="say-t"></span>');
    bubble.setAttribute("role","status"); bubble.hidden = true;
    const tipsOn = state.settings.coachTips!==false;
    const kind = tipKind(ex), tips = (TIPS[kind]||[]).concat(TIPS.rest);
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(()=>{ if(bubble.isConnected) fn(); else stop(); }, ms));
    let cycle = null, demo = false, spark = null;

    function shadow(){
      if(demo || !bubble.isConnected) return;
      const clip = Pixel.CLIPS[cfg.work]; if(!clip) return;
      pip.speed = .6;
      pip.play(cfg.work, {once:true, loops:2, then:cfg.hold});
      cycle = setTimeout(()=>{ pip.speed = 1; pip.play(cfg.hold); cycle = setTimeout(shadow, 2600); }, clip.dur*2/.6);
    }
    function point(tip){
      if(!spark){ spark = UI.h("span","spark","✦"); spark.setAttribute("aria-hidden","true"); F.cv.parentNode.appendChild(spark); }
      const p = pip.spot(tip.spot), cv = F.cv, sc = cv.getBoundingClientRect(), host = cv.parentNode.getBoundingClientRect();
      const k = sc.width / (cv.width || 40);
      spark.style.left = (sc.left - host.left + p.x*k)+"px"; spark.style.top = (sc.top - host.top + p.y*k)+"px";
      spark.hidden = false;
      Juice.anim(spark, [{transform:"translate(-50%,-50%) scale(0) rotate(-45deg)"},{transform:"translate(-50%,-50%) scale(1) rotate(0)"}], "bouncy");
    }
    function showTip(){
      const tip = pickFrom(tips, "tip"+kind);
      say(bubble, "💡 "+tip.t, md);
      bubble.classList.add("tip");
      if(tip.at==null || Juice.reduced() || !Pixel.CLIPS[cfg.work]) return;
      demo = true; clearTimeout(cycle);
      pip.speed = 1; pip.play(cfg.work); pip.freeze = tip.at; pip.redraw();
      point(tip);
      later(()=>{ demo = false; pip.freeze = null; if(spark) spark.hidden = true; shadow(); }, 2800);
    }
    bubble.onclick = () => { if(tipsOn){ Juice.sfx("tap"); showTip(); } };

    function start(){
      const vars = {what: QL.describe(o.entry, ex), n: F.sessSets().length};
      const first = o.wrap ? line("wrap", md) : line(o.first ? "first" : o.beat ? "beat" : "set", md, vars);
      later(()=>say(bubble, first, md), 120);
      later(shadow, o.startDelay||0);
      const S = o.seconds;
      if(tipsOn && S >= 20) later(showTip, Math.min(9000, Math.max(5000, S*1000*.3)));
      if(S >= 25) later(()=>{ clearTimeout(cycle); demo = true; pip.speed = 1; pip.freeze = null; pip.play(cfg.hold);
        if(spark) spark.hidden = true; bubble.classList.remove("tip"); say(bubble, line("restEnd", md), md); }, (S-10)*1000);
    }
    function stop(){
      timers.forEach(clearTimeout); clearTimeout(cycle); clearInterval(bubble._t);
      pip.speed = 1; pip.freeze = null; if(spark){ spark.remove(); spark = null; }
    }
    return {el:bubble, start, stop};
  }

  return {MODES, modeOf, mode, line, finish, newSession, needsHelpCard, helpCard, rest, say, LINES, TIPS, BANNED, tipKind};
})();
