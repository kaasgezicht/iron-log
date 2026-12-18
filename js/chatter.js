"use strict";
/* =======================================================
   CHATTER: tap your coach and they talk.
   On the main page and in the exercise picker (never mid-set).
   Four kinds of lines, all in the coach's own voice:
     · personality (jokes, opinions, little stories)
     · context (your real data: streak, last workout, records, time of day)
     · tips & fun facts (training and recovery)
     · poke reactions (tap fast and they react, escalating)
   Each tap also plays one of the coach's signature moves, and
   now and then they do a move on their own (idle life).
   ======================================================= */
const Chatter = (() => {
  const S = () => state.settings;

  /* ---------- the lines ---------- */
  const L = {
    pip: {
      talk: [
        "Did you know I do jumping jacks for fun? FOR FUN!",
        "My headband is red because red is the fastest colour. Science!",
        "I tried to count all my reps once. I got to 12 and then I saw a butterfly.",
        "Every day is leg day if you believe hard enough!",
        "I don't walk to the fridge. I sprint. Then I walk back because I'm tired.",
        "High five! ...You can't reach through the screen. I'll pretend. *slap*",
        "My favourite exercise? The next one!",
        "I named my kettlebell Kevin. Kevin is heavy but kind.",
        "Fun fact: I am 100% pixels and 0% excuses!",
        "Wanna see a backflip? Too late, I'm already doing it!",
        "I believe in you more than I believe in breakfast. And I LOVE breakfast.",
        "Small steps still count as steps! Tiny ones count double. That's my rule.",
      ],
      fact: [
        "Tip: sleep is where muscles get built. Training just sends the invitation!",
        "Drink some water! Your muscles are about 75% water. Mine are 75% enthusiasm.",
        "Warm up for 5 minutes and everything feels smoother. Like butter. Strong butter.",
        "Consistency beats intensity. Two easy workouts beat one heroic one!",
        "Protein with every meal helps you recover. Eggs, beans, yoghurt, yum!",
        "Breathing out on the hard part makes it a little easier. Whoosh!",
        "Muscle soreness two days later is normal. A short walk helps it go away!",
        "A rest day is part of training. Pip-approved!",
      ],
      ctx: {
        none:     ["Let's do our first workout together! Tap the big button!"],
        today:    ["We trained today! I'm still buzzing!", "Today counts! Look at that flame!"],
        streak:   ["{n} weeks in a row! That's {n} more than zero!", "Our streak is {n} weeks! I'm doing a happy dance inside."],
        since:    ["It's been {n} days! I missed you. Even 5 reps would be awesome!", "{n} days! I kept the floor warm for you."],
        best:     ["Your heaviest {ex} is {best}! I told everyone. Everyone is me.", "Remember when you did {best} on {ex}? Legendary!"],
        total:    ["You've moved {kg} in total. That's like {cmp}! WOW!"],
        week:     ["{w} of {g} days this week! We're on our way!", "Weekly goal done! Extra credit time!"],
        morning:  ["Good morning! Early workouts give you superpowers. Probably!"],
        evening:  ["Evening workout? Cosy! Not too wild before bed, okay?"],
        night:    ["It's late! Sleep is training too. Big gains happen in pyjamas."],
        moodUp:   ["Last time you felt better after training. That's my favourite stat!"],
        moodLow:  ["Last time was a heavy day. Whatever today is, I'm here."],
      },
      poke: [
        ["Hehe, that tickles!", "Boop! Boop back!"],
        ["Whoa... the room is spinning...", "Okay okay, I'm getting dizzy!"],
        ["I see three of you. All three are strong.", "*wobbles* I'm fine. I'm FINE."],
      ],
      moves: ["jacks", "flip", "bounce"], pokeMove: ["bounce", "dizzy", "dizzy"], idle: ["bounce", "jacks", "flip"],
    },

    juno: {
      talk: [
        "I don't do motivation. I do habits. Motivation shows up later, usually late.",
        "Good form is quiet. If it looks easy, you're doing it right.",
        "Yes, I braid my hair before every workout. No, I won't explain the system.",
        "I like boring workouts. Boring means it works.",
        "My coach once said 'just one more rep'. Seven years later, here we are.",
        "I keep a training log since I was fifteen. I'm proud you keep one too.",
        "Rest days aren't lazy. They're scheduled.",
        "I'm not strict. I'm specific.",
        "Strong is a skill. You practise it like anything else.",
        "Some days the bar flies. Some days it doesn't. Show up for both.",
        "I respect anyone who trains on a Monday morning. I respect myself a lot.",
      ],
      fact: [
        "Swings: it's a hip hinge, not a squat. Hips back, then snap forward.",
        "Grip tired before your legs? Farmer walks fix that. Ten metres at a time.",
        "Push-ups: hands under shoulders, body in one line. Squeeze your glutes.",
        "Add reps first, then weight. That's double progression. It's slow and it works.",
        "Two hard sets beat five sloppy ones.",
        "Eight hours of sleep does more than any supplement.",
        "Tempo tip: lower slowly, two seconds. Same weight, more strength.",
        "Track how you feel, not only what you lift. You already do. Good.",
      ],
      ctx: {
        none:     ["First workout? Start lighter than you think. We build from there."],
        today:    ["Done for today. Eat, sleep, repeat.", "Today's in the log. Good."],
        streak:   ["{n}-week streak. Consistency looks good on you.", "{n} weeks running. Keep it boring, keep it going."],
        since:    ["{n} days off. Strength fades slowly. Come back easy.", "It's been {n} days. Short session today? It still counts."],
        best:     ["Your best {ex}: {best}. Now let's make it look easy.", "{best} on {ex}. Solid. Next step when the form's clean."],
        total:    ["{kg} moved so far. That's {cmp}. Real work."],
        week:     ["{w} of {g} days this week. On plan.", "Weekly goal reached. Anything more is a bonus."],
        morning:  ["Morning session. Warm up a bit longer, your joints are still waking up."],
        evening:  ["Evening training is fine. Finish an hour before bed if you can."],
        night:    ["It's late. Recovery is the session tonight."],
        moodUp:   ["Your check-ins say training lifts your mood. Data doesn't lie."],
        moodLow:  ["Last check-in was low. Easy day is a smart day."],
      },
      poke: [
        ["Yes?", "Can I help you?"],
        ["Are we training or poking?", "I'm counting these as reps."],
        ["That's ten pokes. Now do ten real ones.", "*the look*"],
      ],
      moves: ["stretch", "flip"], pokeMove: ["flip", "look", "look"], idle: ["stretch", "flip"],
    },

    miso: {
      talk: [
        "I sleep sixteen hours a day. It's called recovery. Look it up.",
        "I don't do push-ups. I do push-downs. Mostly glasses off tables.",
        "You exercise voluntarily? Fascinating. Disgusting. Fascinating.",
        "My workout today: stretched once. Big stretch, though.",
        "I would cheer louder but I'm conserving energy for dinner.",
        "Fine. I'm a little proud of you. Don't make it weird.",
        "The kettlebell looks like a very heavy food bowl. I'm interested now.",
        "I'm not lazy. I'm in power-saving mode.",
        "If you need me, I'll be in the sunny spot. Supervising.",
        "Nine lives and I spend them all on naps. Zero regrets.",
        "You look strong today. That's not a compliment, it's an observation.",
      ],
      fact: [
        "Cats stretch after every nap. You should stretch after every workout. Copy me.",
        "Sleep is when muscles repair. I'm basically a bodybuilder.",
        "Stretching gently after training feels nice. Purr-level nice.",
        "Hydrate. I prefer the dripping tap, but a glass is fine for you.",
        "Rest between sets: 60 to 120 seconds. Or a nap. I'd go with the nap.",
        "Slow is fine. I stalk my prey slowly and I always win.",
        "Walking counts as movement. I walk to my bowl four times a day. Athlete.",
        "Too sore? Easy movement helps. Then lie down. Like me. Always like me.",
      ],
      ctx: {
        none:     ["You haven't trained yet. Same. Want to go first?"],
        today:    ["You trained today. I watched. From the couch. Supportively."],
        streak:   ["{n} weeks in a row. I've napped {n} weeks in a row too. Twins.", "A {n}-week streak. Impressive. For a human."],
        since:    ["{n} days off? I respect that. Now get up, I want to watch.", "{n} days. My last workout was longer ago. Want to win?"],
        best:     ["{best} on {ex}. That's at least six of me.", "Your best {ex} is {best}. I'd never lift that. I'd sit on it."],
        total:    ["You've moved {kg}. That's {cmp}. Or one very fat cat."],
        week:     ["{w} of {g} days this week. Keep going, I'll keep sitting.", "Weekly goal done. Treats for everyone. Mostly me."],
        morning:  ["It's morning. Why are we awake. Why."],
        evening:  ["Evening. My most active hour. I might bat at something."],
        night:    ["It's night. Hunting time for me. Sleeping time for you."],
        moodUp:   ["You felt better after training last time. I could've told you that."],
        moodLow:  ["Heavy day last time. Come sit. I'll allow one pet."],
      },
      poke: [
        ["Hm.", "Was that necessary?"],
        ["Do not.", "I'm warning you. Politely. For now."],
        ["HSSSSS. ...Fine. One more pet. Then leave.", "*tail swish of disapproval*"],
      ],
      moves: ["stretch", "lick", "nap"], pokeMove: ["lick", "hiss", "hiss"], idle: ["nap", "stretch", "lick", "nap"],
    },

    bjorn: {
      talk: [
        "In my village we lift rocks for fun. Then we name them. This one is Sven.",
        "My beard has its own beard. Both are strong.",
        "The horns on my helmet are not historically accurate. I don't fucking care, they look great.",
        "I once carried a goat up a mountain. The goat was not happy. I was VERY happy.",
        "Rowing a longship is the best back workout. You have a kettlebell. Close enough.",
        "My grandmother could swing a 32 kg bell. She is 91. She is terrifying.",
        "Valhalla has an open gym. Unlimited mead. No mirrors.",
        "A true warrior rests too! By a fire. With soup.",
        "Every rep is a battle. Every set is a saga. Every snack is a feast!",
        "I don't count calories. I count VICTORIES.",
        "When I flex, the seagulls go quiet.",
      ],
      fact: [
        "Brace like you're about to get punched in the belly by a troll. Then swing!",
        "Eat enough protein, warrior! Meat, fish, eggs, beans. Feast on it!",
        "Sleep like a bear in winter. That's when the strength grows.",
        "Your grip is your oath. Farmer walks make it unbreakable.",
        "Breathe out hard on the effort. A battle cry helps. Neighbours may disagree.",
        "Heavy is good, but form is king. Even kings must bow to form.",
        "Rest two minutes between heavy sets. Even warriors catch their breath.",
        "Cold water after training? Vikings swear by it. Literally. They swear a lot.",
      ],
      ctx: {
        none:     ["A new warrior! Your saga begins with ONE rep! Let's fucking go!"],
        today:    ["You fought today! Tonight we feast!", "Battle won today! SKÅL!"],
        streak:   ["{n} weeks in a row! The gods are watching, and they're impressed!", "A {n}-week streak! That's a proper fucking saga!"],
        since:    ["{n} days since your last battle! The longship misses its rower!", "{n} days! No shame, warrior. Today we row again, slow."],
        best:     ["{best} on {ex}! That's a fucking trophy lift!", "Your best {ex} is {best}! The skalds will sing of it!"],
        total:    ["{kg} moved in total! That's {cmp}! By Odin!"],
        week:     ["{w} of {g} raids this week! Onward!", "Weekly goal conquered! MEAD FOR EVERYONE!"],
        morning:  ["Morning! The sun rises, and so do we! Mostly slowly."],
        evening:  ["Evening training! Lift, then feast, then sleep like a bear!"],
        night:    ["It's night, warrior. Even Thor sleeps. Probably."],
        moodUp:   ["Training lifted your spirit last time! That's real strength!"],
        moodLow:  ["Last battle was a heavy one. Sit by my fire, friend. No rush."],
      },
      poke: [
        ["HA! You poke like a viking!", "Is that a challenge?!"],
        ["HARDER! NO WAIT—", "You dare poke Bjørn?! I respect it!"],
        ["BY ODIN, ENOUGH! Save it for the fucking kettlebell!", "*pounds chest* I AM UNPOKEABLE!"],
      ],
      moves: ["flex", "pound", "skal"], pokeMove: ["pound", "flex", "pound"], idle: ["flex", "skal", "pound"],
    },
  };

  /* ---------- context: what's true right now ---------- */
  const DAY = 864e5;
  function context(){
    const out = [];
    const E = state.entries;
    if(!E.length){ out.push(["none", {}]); return out; }
    const st = Streak.compute(), today = todayISO();
    if(E.some(e=>e.date===today)) out.push(["today", {}]);
    if(st.current >= 2) out.push(["streak", {n: st.current}]);
    if(st.last){ const n = Math.round((new Date(today+"T12:00:00") - new Date(st.last+"T12:00:00"))/DAY); if(n >= 3) out.push(["since", {n}]); }
    // heaviest lift ever, and which exercise
    let top = null; E.forEach(e => { if(e.weight > 0 && (!top || e.weight > top.weight)) top = e; });
    if(top && byId(top.ex)) out.push(["best", {ex: byId(top.ex).name.toLowerCase(), best: (+top.weight.toFixed(2))+" kg"}]);
    const T = Motiv.totals(); const c = Motiv.compare("kg", T.kg);
    if(T.kg >= 500 && c) out.push(["total", {kg: Motiv.fmtKg(T.kg), cmp: c.text}]);
    const w = QL.weekDays(), g = S().weeklyGoal || 2;
    if(w > 0) out.push(["week", {w, g, i: w >= g ? 1 : 0}]);
    const h = new Date().getHours();
    out.push([h >= 5 && h < 11 ? "morning" : h >= 18 && h < 23 ? "evening" : h >= 23 || h < 5 ? "night" : null, {}]);
    const last = (state.sessions||[]).filter(s=>s.after!=null).sort((a,b)=>b.start-a.start)[0];
    if(last && last.before!=null && last.after > last.before) out.push(["moodUp", {}]);
    else if(last && last.after <= 3) out.push(["moodLow", {}]);
    return out.filter(x=>x[0]);
  }
  const fill = (t, v) => t.replace(/\{(\w+)\}/g, (m,k) => v[k]!=null ? v[k] : "");

  /* no repeats until a list is used up */
  const bags = {};
  function draw(key, list){
    let b = bags[key];
    if(!b || !b.length){ b = bags[key] = list.map((_,i)=>i).sort(()=>Math.random()-.5); }
    return list[b.pop()];
  }
  function pickLine(k){
    const M = L[k], r = Math.random();
    if(r < .38){
      const ctx = context(); const [key, vars] = ctx[Math.floor(Math.random()*ctx.length)] || ["none", {}];
      const list = M.ctx[key] || M.ctx.none;
      // week: first line = still going, second = goal reached
      const line = key==="week" ? list[Math.min(list.length-1, vars.i)] : draw(k+key, list);
      return fill(line, vars);
    }
    if(r < .72) return draw(k+"talk", M.talk);
    return draw(k+"fact", M.fact);
  }

  /* ---------- moves ---------- */
  function playMove(ctl, k, name, quiet){
    const mv = (Pixel.MOVES[k] || {})[name]; if(!mv) return;
    if(Juice.reduced()){ ctl.play(mv.clip, {once:true, loops:1, then:"idle"}); return; }
    ctl.play(mv.clip, {once:true, loops:mv.loops, then:"idle"});
    const clip = Pixel.CLIPS[mv.clip], dur = clip.dur * mv.loops;
    if(mv.spin) ctl.canvas.animate([{transform:"none"},{transform:"none", offset:.28},{transform:"translateY(-10px) rotate(-180deg)", offset:.5},
      {transform:"rotate(-360deg)", offset:.72},{transform:"rotate(-360deg)"}], {duration: clip.dur, easing:"linear"});
    if(mv.zzz) zzz(ctl.canvas, dur);
    if(mv.shout) setTimeout(() => { const r = ctl.canvas.getBoundingClientRect(); UI.floater(mv.shout, r.left + r.width/2, r.top + 6, "#C9A227"); if(!quiet) Juice.sfx("yay"); }, clip.dur*.62);
  }
  function zzz(canvas, dur){
    const host = canvas.parentNode; host.classList.add("coach-host");
    [0,1,2].forEach(i => setTimeout(() => {
      if(!canvas.isConnected) return;
      const z = UI.h("span","zzz", i===2 ? "Z" : "z"); host.appendChild(z);
      z.animate([{opacity:0, transform:"translate(0,0) scale(.6)"},{opacity:1, offset:.2},{opacity:0, transform:"translate(14px,-28px) scale(1.2)"}],
        {duration:1600, easing:"ease-out"}).onfinish = () => z.remove();
    }, 300 + i*Math.min(700, dur/4)));
  }

  /* ---------- attach to a mascot on screen ---------- */
  const live = [];
  function attach(ctl, o){
    live.push(ctl);
    const cv = ctl.canvas, bubble = o.bubble;
    const target = o.target || cv;
    target.classList.add("coach-tap");
    if(target.tagName!=="BUTTON"){ target.setAttribute("role","button"); target.tabIndex = 0; }
    const label = () => target.setAttribute("aria-label", "Talk to "+Coach.name());
    label();
    let pokes = 0, lastTap = 0, hideT = null;
    function speak(text){
      text = Coach.censor && S().vikingSwears===false ? Coach.censor(text) : text;
      Coach.say(bubble, text, "steady");
      clearTimeout(hideT);
      if(o.autoHide) hideT = setTimeout(() => { if(bubble.isConnected) Juice.anim(bubble, [{opacity:1},{opacity:0}], "snappy", {fill:"forwards"}).finished.then(()=>{ bubble.hidden = true; bubble.getAnimations().forEach(a=>a.cancel()); }); }, 7000);
    }
    function tap(ev){
      if(ev) ev.stopPropagation();
      const k = Coach.mascot(), M = L[k], now = performance.now();
      pokes = now - lastTap < 1300 ? pokes + 1 : 1; lastTap = now;
      label();
      Juice.haptic("tap");
      Juice.anim(target, [{transform:"scale(.92)"},{transform:"none"}], "bouncy");
      // fast taps: escalating reactions (4+, 7+, 10+)
      const stage = pokes >= 10 ? 2 : pokes >= 7 ? 1 : pokes >= 4 ? 0 : -1;
      if(stage >= 0){
        if(pokes===4 || pokes===7 || pokes===10){ speak(draw(k+"poke"+stage, M.poke[stage])); playMove(ctl, k, M.pokeMove[stage]); }
        if(pokes >= 10) pokes = 0;
        Juice.note(300 + pokes*60, .05, "square", .03);
        return;
      }
      if(pokes > 1) return;                       // 2nd and 3rd quick tap: just the squish
      speak(pickLine(k));
      playMove(ctl, k, M.moves[Math.floor(Math.random()*M.moves.length)]);
    }
    target.addEventListener("click", tap);
    target.addEventListener("keydown", ev => { if(ev.key==="Enter" || ev.key===" "){ ev.preventDefault(); tap(); } });

    /* idle life: every 12-22 s, a signature move (respects "Idle animations") */
    let timer = null;
    const visible = () => { const r = cv.getBoundingClientRect(); return cv.isConnected && r.width && r.bottom > 0 && r.top < innerHeight && !cv.closest("[hidden]"); };
    function schedule(){
      clearTimeout(timer);
      timer = setTimeout(() => {
        if(!cv.isConnected) return;
        if(Juice.fx().idle && !Juice.reduced() && document.visibilityState==="visible" && visible() && ctl.clip==="idle"){
          const k = Coach.mascot(), list = L[k].idle;
          playMove(ctl, k, list[Math.floor(Math.random()*list.length)], true);   // idle: silent, only a tap makes sound
          ctl.idleMoves = (ctl.idleMoves||0) + 1;
        }
        schedule();
      }, 12000 + Math.random()*10000);
    }
    schedule();
    return {tap};
  }

  return {attach, L, context, pickLine, live};
})();
