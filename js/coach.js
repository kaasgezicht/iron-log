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
      hello: {
        gentle: ["Hi, I'm Pip! I'll train with you. Easy days count too."],
        steady: ["Hi, I'm Pip! Let's train together. Slow and steady."],
        up:     ["Hi, I'm Pip! Ready when you are!"],
      },
      goalHit: {
        gentle: ["Goal reached today. Nice and steady."],
        steady: ["Goal reached! {left} more workout like this and {next} is yours."],
        up:     ["Goal smashed! {left} more and {next} unlocks!"],
      },
      upgrade: {
        gentle: ["Upgrade unlocked: {next}. Whenever you feel like it."],
        steady: ["LEVEL UP! {next} unlocked!", "You earned it: {next} is unlocked."],
        up:     ["LEVEL UP! {next} unlocked! Let's go!"],
      },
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
        up:     ["Beat last time! Look at that.", "New best for this one. I'm impressed."],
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
  /* Juno: the sharp, calm coach. Dry wit, technique nerd, quietly proud. */
  LINES.juno = {
    hello: {
      gentle: ["Hi, I'm Juno. We'll keep it simple. Showing up is the work."],
      steady: ["Hi, I'm Juno. Good form, steady progress. Let's work."],
      up:     ["Hi, I'm Juno. Let's make today count."],
    },
    checkin: {
      gentle: ["Noted. Today we show up. Anything else is extra.", "Thanks for being straight with me. Easy pace today."],
      steady: ["Okay. Let's get some good reps in.", "Fine baseline. Let's build on it."],
      up:     ["Good. Let's use it.", "Feeling sharp? Then let's be sharp."],
    },
    pick: {
      gentle: ["Pick the one that feels most doable.", "Whatever you pick, it counts."],
      steady: ["What's first?", "Pick one. I'll watch your form."],
      up:     ["Pick something you like. We'll push it a little."],
    },
    first: {
      gentle: ["First set done on a hard day. That's the part most people skip.", "You started. That was the hardest decision today."],
      steady: ["{what}. Clean start.", "Good first set. Settle in."],
      up:     ["{what}. That looked easy.", "Strong opener. {what}."],
    },
    set: {
      gentle: ["Another one. Steady.", "Set {n}. Breathe, then decide."],
      steady: ["Set {n}. Same again?", "Good set. Hips did the work.", "{what}. Consistent."],
      up:     ["Set {n}. You're moving well today.", "{what}. Crisp."],
    },
    beat: {
      gentle: ["Another one. Steady."],
      steady: ["More than last time. Quietly better.", "Past last time. That's how it's done."],
      up:     ["New best for this one. Noted.", "Beat last time. Told you."],
    },
    restEnd: {
      gentle: ["Ready when you are. Or call it. Both are fine.", "No clock today. Go when it feels right."],
      steady: ["Ten seconds. Set your grip.", "Get set. Brace first."],
      up:     ["Time. Let's go.", "Up you get."],
    },
    wrap: {
      gentle: ["That was a lot for today. Stopping here is a smart call.", "You've done the work. Want to finish?"],
      steady: ["Two max sets. Rest longer, or finish strong.", "Max effort twice. Good time to call it."],
      up:     ["Two max sets. Rest longer, or finish strong.", "Max effort twice. Good time to call it."],
    },
    finishLead: {
      gentle: ["Rough one. You came anyway. That's the whole game."],
      steady: ["Solid session. Good work."],
      up:     ["Strong session. That's how it's done."],
    },
    finishUp: {
      gentle: ["Moving helped a little today. Worth remembering."],
      steady: ["Better than when you started. That's the training working."],
      up:     ["Even better now. Good."],
    },
    finishSame: {
      gentle: ["Steady. You still showed up."],
      steady: ["Same as before. The session still counts."],
      up:     ["Still good. Keep it."],
    },
    finishDown: {
      gentle: ["Not every session fixes the day. This one still counts.", "Thanks for being honest. Rest well."],
      steady: ["A bit lower. Probably tired. Rest well."],
      up:     ["A bit lower now. That happens. Rest well."],
    },
    goalHit: {
      gentle: ["Goal reached today. Steady work."],
      steady: ["Goal reached. {left} more like this and {next} is earned."],
      up:     ["Goal reached. {left} more, then {next}."],
    },
    upgrade: {
      gentle: ["{next} unlocked. No rush to use it."],
      steady: ["Earned it. {next} is yours.", "Upgrade: {next}. Same form, more weight."],
      up:     ["You earned {next}. Let's use it."],
    },
  };

  /* Miso: sassy, lazy, acts unimpressed, secretly your biggest fan. */
  LINES.miso = {
    hello: {
      gentle: ["I'm Miso. I nap a lot. You train a bit. We'll get along."],
      steady: ["I'm Miso. I'll supervise. From the couch."],
      up:     ["I'm Miso. Impress me. I dare you."],
    },
    checkin: {
      gentle: ["Same energy as me every day. We'll go slow.", "Bad day? Same. One set, then we lie down. Deal."],
      steady: ["Fine. Let's do some stuff, then snacks.", "Okay. Average day. Average cat. Let's go."],
      up:     ["Ugh, so energetic. Fine, show me.", "Look at you, all sparkly. Go on then."],
    },
    pick: {
      gentle: ["Pick the easiest one. I would."],
      steady: ["Pick something. I'll watch. Probably."],
      up:     ["Pick your favourite. I'm pretending not to care."],
    },
    first: {
      gentle: ["You moved. I respect that deeply.", "One set. On a day like this. I'm secretly proud."],
      steady: ["{what}. Not bad. For a human.", "First set. I barely napped through it."],
      up:     ["{what}. Okay, I'm watching now.", "Fine. That was good. Don't let it go to your head."],
    },
    set: {
      gentle: ["Another set. Then maybe a nap?", "Set {n}. Slow is a speed too."],
      steady: ["Set {n}. You're still going? Impressive.", "{what}. I'll allow it."],
      up:     ["Okay, show-off. Do another.", "Set {n}. I'm awake now."],
    },
    beat: {
      gentle: ["Another set. Then maybe a nap?"],
      steady: ["More than last time? Sneaky. I like it."],
      up:     ["Beat last time. I may purr. Don't tell anyone."],
    },
    restEnd: {
      gentle: ["Rest longer if you want. I always do.", "Go when you're ready. Or don't. Napping is valid."],
      steady: ["Break's almost over. Tragic.", "Up you get. I'll keep your spot warm."],
      up:     ["Again! I'm watching!", "Go go go. I'm cheering. Quietly."],
    },
    wrap: {
      gentle: ["That looked heavy. Nap time? I vote nap time.", "You did plenty. Let's curl up."],
      steady: ["Two max sets. Even I'm tired. Wrap up?", "Max twice. Time to stretch and lie down."],
      up:     ["Two max sets. Even I'm tired. Wrap up?", "Max twice. Time to stretch and lie down."],
    },
    finishLead: {
      gentle: ["You trained on a bad day. Cats don't do that. Respect."],
      steady: ["Workout done. Now the important part: snacks."],
      up:     ["Fine. That was great. I said it once."],
    },
    finishUp: {
      gentle: ["You feel a bit better? Told you moving helps. I mean, I didn't. But still."],
      steady: ["Better than before. Like after a good nap."],
      up:     ["Even better. Insufferable. I love it."],
    },
    finishSame: {
      gentle: ["Same as before. Still came. Good human."],
      steady: ["Same as before. Showing up still counts."],
      up:     ["Still good. Carry on."],
    },
    finishDown: {
      gentle: ["Some days are meh. Snack, nap, done.", "Thanks for telling me. Blanket and rest."],
      steady: ["A bit lower. Tired? Nap. Doctor's orders. I'm the doctor."],
      up:     ["Lower now. Probably tired. Nap recommended."],
    },
    goalHit: {
      gentle: ["Goal reached. Quietly. Like a cat."],
      steady: ["Goal reached. {left} more and you get {next}. I'll pretend to care."],
      up:     ["Goal reached! {left} more for {next}. I'm on the edge of my couch."],
    },
    upgrade: {
      gentle: ["{next} unlocked. It'll wait. Things wait."],
      steady: ["Fine. You can have {next}. I'll watch.", "{next} unlocked. I'm impressed. Don't tell anyone."],
      up:     ["{next} unlocked! Okay that's actually cool."],
    },
  };

  /* Bjørn: loud, masculine, loving. Swears WITH you, never AT you:
     at the weight, gravity, the day or the hype. Softer on gentle days. */
  LINES.bjorn = {
    hello: {
      gentle: ["I'm Bjørn. Some days the sea is rough. We row anyway, slow and steady."],
      steady: ["I'm Bjørn! We lift heavy things and we come back. That's the whole saga."],
      up:     ["I'M BJØRN! Let's lift some heavy fucking things!"],
    },
    checkin: {
      gentle: ["Rough seas today, friend. We row anyway, slow and steady.", "Heavy day. I hear you. We go easy."],
      steady: ["Good enough to sail. Let's go.", "Right. Grab the bell, friend."],
      up:     ["FUCK YEAH, a good day! Let's go!", "Strong winds! Let's sail!"],
    },
    pick: {
      gentle: ["Pick any. Every oar stroke counts."],
      steady: ["Pick your weapon, friend."],
      up:     ["PICK YOUR WEAPON! Valhalla is watching!"],
    },
    first: {
      gentle: ["THERE it is. Hardest fucking set of the day, done.", "You showed up on a rough day. That's a warrior thing."],
      steady: ["{what}! Good start, friend.", "First set down. The day is ours."],
      up:     ["FUCK YEAH! {what}! Odin saw that!", "{what}! Strong as an ox!"],
    },
    set: {
      gentle: ["Another one. Steady oars.", "Set {n}. Breathe, friend."],
      steady: ["Hell yes. Again!", "Set {n}. Good work.", "{what}. Solid."],
      up:     ["FUCK YEAH! Set {n}!", "{what}! Valhalla is taking notes!"],
    },
    beat: {
      gentle: ["Another one. Steady oars."],
      steady: ["More than last time! Gravity is losing.", "Beat last time. Damn right."],
      up:     ["NEW BEST! The gods are fucking jealous!", "Beat last time! SKÅL!"],
    },
    restEnd: {
      gentle: ["Take your time. The bell isn't going anywhere.", "Ready when you are. Or rest. Both are honourable."],
      steady: ["Ten seconds. Get your grip, friend.", "Back to the oars!"],
      up:     ["BACK TO BATTLE!", "Grab that fucking bell!"],
    },
    wrap: {
      gentle: ["That was heavy. A wise warrior rests. Finish up?", "You've fought enough today. Rest, friend."],
      steady: ["Two max sets! Even warriors rest. Wrap up?", "You gave everything. Time to feast and rest."],
      up:     ["Two max sets! Even warriors rest. Wrap up?", "You gave everything. Time to feast and rest."],
    },
    finishLead: {
      gentle: ["Heavy fucking day to show up on. And you did. Proud of you."],
      steady: ["Good work today, friend. SKÅL!"],
      up:     ["WHAT A FUCKING SESSION! SKÅL!"],
    },
    finishUp: {
      gentle: ["Feeling a bit better. That's the iron doing its work."],
      steady: ["Better than before! Lifting helps, friend."],
      up:     ["Even better now! FUCK YEAH!"],
    },
    finishSame: {
      gentle: ["Steady. You still sailed today."],
      steady: ["Same as before. A warrior still showed up."],
      up:     ["Still strong. Good."],
    },
    finishDown: {
      gentle: ["Some days the sea wins. You still sailed. Rest well.", "Thanks for being honest, friend. Rest. Eat. Sleep."],
      steady: ["A bit lower. Tired warriors need rest. Eat well tonight."],
      up:     ["Lower now? Even Thor gets tired. Rest well."],
    },
    goalHit: {
      gentle: ["Goal reached. Steady oars."],
      steady: ["GOAL! {left} more like this and {next} is yours!"],
      up:     ["GOAL FUCKING SMASHED! {left} more for {next}!"],
    },
    upgrade: {
      gentle: ["{next} unlocked. Whenever you're ready, friend."],
      steady: ["BY ODIN'S BEARD! {next} unlocked!", "Bring the bigger bell: {next}!"],
      up:     ["BY ODIN'S BEARD! Bring the bigger fucking bell! {next}!"],
    },
  };
  /* session 7: a personal record, the welcome after a long break, the session card sign-off */
  const MORE = {
    pip: {
      pr: {
        gentle: ["A new record. On a day like this. Wow."],
        steady: ["NEW RECORD! {pr}!", "That's a personal best: {pr}!"],
        up:     ["NEW RECORD! {pr}! You're on fire!"],
      },
      comeback: {
        gentle: ["Hey, you're back! I missed you. We'll keep it easy."],
        steady: ["Welcome back! No catching up needed. Today is day one again."],
        up:     ["You're back! Let's have some fun!"],
      },
      card: {
        gentle: ["You did it. Rest well."],
        steady: ["Good work today. See you next time!"],
        up:     ["What a session! See you next time!"],
      },
    },
    juno: {
      pr: {
        gentle: ["Personal best. On a hard day, too. Noted."],
        steady: ["Personal best: {pr}. Clean work.", "New record: {pr}. That's progress."],
        up:     ["Personal best: {pr}. Strong."],
      },
      comeback: {
        gentle: ["Good to see you. Start small. It all still counts."],
        steady: ["Welcome back. Strength comes back faster than you think."],
        up:     ["Welcome back. Let's pick up where we left off."],
      },
      card: {
        gentle: ["That counts. Rest up."],
        steady: ["Solid session. Recover well."],
        up:     ["Strong day. Recover well, come back sharp."],
      },
    },
    miso: {
      pr: {
        gentle: ["A record? Today? Fine. I'm impressed."],
        steady: ["New record: {pr}. I'm not purring. You're purring.", "{pr}. Okay, that was cool."],
        up:     ["NEW RECORD! {pr}! I knocked a glass off the table in celebration."],
      },
      comeback: {
        gentle: ["Oh, you're back. I kept your spot warm. Literally, I slept on it."],
        steady: ["Look who's back. I pretended not to notice. I noticed."],
        up:     ["You're back! I mean. Whatever. Let's go."],
      },
      card: {
        gentle: ["Good. Now we both nap."],
        steady: ["Acceptable work. Treats are in order."],
        up:     ["Fine. You were great. Don't let it go to your head."],
      },
    },
    bjorn: {
      pr: {
        gentle: ["A new record, on a heavy day. The skalds will sing of this."],
        steady: ["NEW RECORD! {pr}! SKÅL!", "{pr}! A personal best, by Odin!"],
        up:     ["NEW FUCKING RECORD! {pr}! VALHALLA!"],
      },
      comeback: {
        gentle: ["The longship waited for you, friend. We row slow today."],
        steady: ["The warrior returns! No shame in a long voyage. Welcome home."],
        up:     ["YOU'RE BACK! Let's lift some heavy things!"],
      },
      card: {
        gentle: ["You fought today. Rest by the fire, friend."],
        steady: ["Good battle! Eat, drink, rest. SKÅL!"],
        up:     ["WHAT A FUCKING DAY! SKÅL!"],
      },
    },
  };
  Object.keys(MORE).forEach(k=>Object.assign(LINES[k], MORE[k]));
  const NAMES = {pip:"Pip", juno:"Juno", miso:"Miso", bjorn:"Bjørn"};
  const MOMENTS = Object.keys(LINES.pip);
  /* "Viking swears" off: pixel grawlix instead */
  const censor = t => t.replace(/fuck/gi, w => w[0]==="F" ? "F#%K" : "f#%k");
  const BANNED = /\b(only|just|even|at least)\b|!!!/i;

  /* ---------- form tips: reminders, not corrections ----------
     Based on the EMG research in js/muscles.js (sources there).
     spot: body part to point at; at: phase of the exercise clip to pause on;
     m: muscles the tip is about (shown in the zoomed muscle view);
     cue: a good first reminder when you pick the exercise */
  const TIPS = {
    kettlebell: [
      {t:"It's a hinge, not a squat: hips back, shins nearly vertical.", spot:"hips", at:0, m:["bicepsFem","semiT","erectors"], cue:true},
      {t:"Snap your hips and squeeze your glutes at the top. That's where they work hardest.", spot:"hips", at:.42, m:["gluteMax"], cue:true},
      {t:"Stand tall at the top: a straight line, no leaning back.", spot:"hips", at:.42, m:["erectors","rectusAb"]},
      {t:"Feel it in your lower back more than your bum? Push your hips further back.", spot:"hips", at:0, m:["erectors","gluteMax"]},
      {t:"Hike the bell high between your thighs, wrists above your knees.", spot:"hips", at:0, m:["bicepsFem","semiT"]},
      {t:"Arms are ropes. Your hips throw the bell, your arms only guide it.", spot:"shoulders", at:.42, m:["lats","forearmFlex"], cue:true},
      {t:"Brace like someone's about to poke your belly, and breathe out sharply at the top.", spot:"core", at:.5, m:["rectusAb","extObl"]},
      {t:"One hand? Keep your shoulders square: your back works harder on the other side.", spot:"shoulders", at:.5, m:["erectors","extObl"]},
      {t:"Neck neutral, eyes a few metres ahead.", spot:"head", at:.24},
      {t:"Feel it at your sit bone or behind the knee rather than in the muscle? Keep the bell lighter for now.", spot:"hips", at:0, m:["bicepsFem","semiT"]},
      {t:"Two hands on the bell until 32 kg. One-handed swings add a twist your back has to handle.", spot:"hands", at:.42, m:["erectors","extObl"]},
      {t:"Lower back still taking over after you fix your hinge? One bell lighter for a week.", spot:"hips", at:0, m:["erectors","gluteMax"]},
      {t:"Grip slipping? End the set. Fighting a slipping bell strains your forearms and elbows.", spot:"hands", at:.42, m:["forearmFlex"]},
    ],
    pushup: [
      {t:"One straight line from head to heels.", spot:"core", at:0, m:["rectusAb","extObl"], cue:true},
      {t:"Squeeze your glutes and abs so your hips don't sag.", spot:"hips", at:.5, m:["rectusAb"]},
      {t:"Elbows about 45°, not flared out. Kinder to your shoulders.", spot:"shoulders", at:.5, m:["antDelt","pecMajor"], cue:true},
      {t:"At the top, push a little further and spread your shoulder blades: that wakes up the serratus.", spot:"shoulders", at:0, m:["serratus"]},
      {t:"Hands a bit closer together works your triceps more.", spot:"hands", at:.5, m:["triceps"]},
      {t:"Chest to the floor, then push the floor away.", spot:"shoulders", at:.5, m:["pecMajor"]},
    ],
    pullup: [
      {t:"Start from a dead hang, arms straight.", spot:"shoulders", at:0, m:["lats"], cue:true},
      {t:"Pull your shoulder blades down and back first, then bend the arms.", spot:"shoulders", at:.12, m:["midTrap","rhomboids"], cue:true},
      {t:"Drive your elbows down to your back pockets.", spot:"shoulders", at:.3, m:["lats","teresMajor"]},
      {t:"Overhand grip uses more of your mid back; palms toward you (chin-up) more biceps.", spot:"hands", at:.46, m:["midTrap","bicepsBrachii"]},
      {t:"Lower slowly, all the way down. The way down builds strength too.", spot:"shoulders", at:.72, m:["lats","bicepsBrachii","infraspinatus"]},
      {t:"No swinging: legs together, abs tight.", spot:"hips", at:.3, m:["rectusAb"]},
      {t:"Squeeze the bar hard. A strong grip makes the whole pull stronger.", spot:"hands", at:.46, m:["forearmFlex","brachiorad"]},
    ],
    abwheel: [
      {t:"Tuck your tailbone and round your lower back a little before you roll.", spot:"hips", at:.5, m:["rectusAb"], cue:true},
      {t:"If your lower back starts to arch, you've gone far enough.", spot:"hips", at:.5, m:["rectusAb","extObl"], cue:true},
      {t:"Only roll as far as you can come back from.", spot:"hands", at:.5, m:["rectusAb"]},
      {t:"Pull back with your abs, not by sticking your bum up.", spot:"core", at:.45, m:["rectusAb","extObl","intObl"]},
      {t:"Arms stay long: push the wheel away, shoulders over your hands at the start.", spot:"shoulders", at:.45, m:["lats","serratus","triceps"]},
      {t:"From your knees this is already one of the hardest ab exercises measured. No rush.", spot:"core", at:.5, m:["rectusAb","extObl","intObl"]},
      {t:"Breathe out on the way out.", spot:"head", at:.45},
    ],
    farmer: [
      {t:"Stand tall. Don't lean toward the bell, or away from it.", spot:"shoulders", at:0, m:["extObl","ql"], cue:true},
      {t:"The side without the bell does the work: keep it tight, like a wall.", spot:"core", at:0, m:["extObl","intObl","ql"], cue:true},
      {t:"Crush the handle.", spot:"hands", at:0, m:["forearmFlex","forearmExt"]},
      {t:"Shoulders level: shrug the bell side up a touch so it doesn't drop.", spot:"shoulders", at:.25, m:["upperTrap"]},
      {t:"Walk, don't stand: walking makes your back muscles work more.", spot:"feet", at:.25, m:["erectors","gluteMed"]},
      {t:"Same time on both hands, so both sides get the same work.", spot:"hands", at:0, m:["ql","extObl"]},
      {t:"Short, steady steps. Hips level.", spot:"feet", at:.25, m:["gluteMed"]},
      {t:"Same bell in both hands, so both sides get the same work.", spot:"hands", at:0, m:["forearmFlex","ql"]},
      {t:"Next weight when you can do 1:30 per hand, on two different days.", spot:"hands", at:0, m:["forearmFlex"]},
      {t:"Heavy swings tire your grip. Do farmer walks first, or on another day.", spot:"hands", at:0, m:["forearmFlex","forearmExt"]},
    ],
    squat: [
      {t:"Hold the bell at your chest, elbows pointing down.", spot:"hands", at:0, m:["bicepsBrachii","upperTrap"], cue:true},
      {t:"Sit down between your heels. Knees follow your toes.", spot:"knees", at:.5, m:["vastusLat","vastusMed","adductors"], cue:true},
      {t:"Chest up: the bell in front helps you stay upright.", spot:"shoulders", at:.5, m:["erectors","midTrap"]},
      {t:"Heels stay down, weight over the middle of your feet.", spot:"feet", at:.5, m:["soleus","vastusMed"]},
      {t:"Go as deep as you can with a flat back. Deeper works your glutes more.", spot:"hips", at:.5, m:["gluteMax","adductors"]},
      {t:"Push the floor away and squeeze your glutes to stand up.", spot:"feet", at:.5, m:["gluteMax","vastusLat","rectusFem"]},
    ],
    plank: [
      {t:"One straight line. Squeeze your glutes.", spot:"hips", at:0, m:["rectusAb"]},
      {t:"Shoulders over your hands, push the floor away.", spot:"shoulders", at:0, m:["serratus"]},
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
      {t:"Rest until you can talk normally again. For heavy sets that's 2 to 3 minutes.", spot:"head", at:null},
      {t:"Stop most sets with 1 or 2 good reps left. You grow about as much as going to failure, with less fatigue.", spot:"core", at:null},
    ],
    /* recovery & soreness (DOMS): shown during rest, more often when you tag a set "sore" */
    recovery: [
      {t:"Sore from last time? That's normal. Light work on sore muscles is fine and often eases it after the first minutes.", spot:"core", at:null, sore:true},
      {t:"Sore is OK. Sharp pain, a joint that hurts, or pain that gets worse as you go is not: stop that exercise.", spot:"shoulders", at:null, sore:true},
      {t:"Very sore? Go lighter today, or train the muscles that aren't sore. Soreness fades in 2 to 4 days.", spot:"core", at:null, sore:true},
      {t:"Soreness shrinks fast once your body knows an exercise. New exercise? Start easy the first week.", spot:"core", at:null, sore:true},
      {t:"Dark, cola-coloured pee with extreme muscle pain or swelling after a workout: see a doctor today. It's rare, but serious.", spot:"head", at:null, sore:true, warn:true},
      {t:"Good rest-day moves: a 20 to 30 minute walk, an easy bike ride or swim. You should still be able to chat.", spot:"feet", at:null},
      {t:"Sleep is your best recovery tool. Aim for 7 to 9 hours.", spot:"head", at:null},
      {t:"Pushing too hard looks like: weaker for a week or more, bad sleep, cranky, always tired, everything sore. Then take an easy week.", spot:"head", at:null},
      {t:"One bad workout is just a bad day. Several in a row is your body asking for rest.", spot:"head", at:null},
      {t:"Mood after training mostly down instead of up? That's a sign to ease off.", spot:"head", at:null},
      /* building back up after a break: tendons adapt slower than muscle (sources in README) */
      {t:"Soreness tells you the work was new, not that it worked. Mild is fine, but don't chase it.", spot:"core", at:null},
      {t:"Back after a break? Your muscles come back in weeks, your tendons take months. Let the weight lag behind what feels easy.", spot:"shoulders", at:null},
      {t:"Tendon check: next morning, any pain where a muscle attaches (sit bone, behind the knee, elbow)? Hold the weight there.", spot:"knees", at:null},
      {t:"Tendon pain often warms up and fades mid-workout, then comes back worse the next morning. The morning tells the truth.", spot:"head", at:null},
      {t:"Pain during a set is OK up to about 3 out of 10, as long as it's back to normal by the next morning.", spot:"core", at:null},
      {t:"More reps first, more weight later. Never both in the same week.", spot:"hands", at:null},
      {t:"Moved up a bell? Drop the total reps by about a third, then build them back up.", spot:"hands", at:null},
      {t:"Keep each week close to the last few. A sudden big week is what bites, not a steady climb.", spot:"feet", at:null},
      {t:"Missed a week? Step back a little. Don't make up for it in one go.", spot:"feet", at:null},
      {t:"Three steady sessions a week beat one huge one. Tendons like regular, not wild.", spot:"core", at:null},
      {t:"Ready for the next bell? 10 sets of 10, a set every minute, crisp snap and about 3 reps left. Three sessions in a row, and two weeks without tendon aches.", spot:"hips", at:null},
      {t:"Next bell means one size up: 20, 24, 28, 32. Skipping a size is the jump that bites.", spot:"hands", at:null},
      {t:"New bell? Start with 6 or 7 sets of 10, and add about one set a week until you're at 10 sets.", spot:"hands", at:null},
      {t:"A week or more since your last session? Keep today about as big as your last sessions, not three times bigger.", spot:"head", at:null},
      {t:"Lower back or tendon pain the next morning? Go one step back for a week. That's how you keep training.", spot:"hips", at:null},
    ],
  };
  /* built-in exercises know what they are; your own fall back to their icon */
  const KIND_TIPS = {kb_swing:"kettlebell", pushup:"pushup", pullup:"pullup", farmer_uni:"farmer", abwheel:"abwheel", goblet_squat:"squat"};
  function tipKind(ex){
    if(ex && ex.kind && KIND_TIPS[ex.kind]) return KIND_TIPS[ex.kind];
    const k = Pixel.iconFor(ex);
    if(k==="timer") return "plank";
    if(k==="dumbbell" && ex.type==="reps" && ex.bw) return "squat";
    if(k==="dumbbell" && ex.type!=="reps") return usesWeight(ex) ? "farmer" : "plank";
    return TIPS[k] ? k : "rest";
  }
  /* one setup reminder when you pick an exercise (before the first set) */
  function cue(ex){
    // tagged a set "sore" in the last 3 days: a word on training with soreness first
    const ago3 = new Date(Date.now()-3*864e5).toISOString().slice(0,10);
    const sore = (state.entries||[]).some(e=>e.date>=ago3 && (e.tags||[]).includes("sore"));
    if(sore && !used.has("cuesore")){ used.add("cuesore"); return pickFrom(TIPS.recovery.filter(t=>t.sore && !t.warn), "sore"); }
    const list = (TIPS[tipKind(ex)]||[]).filter(t=>t.cue);
    return list.length ? list[Math.floor(Math.random()*list.length)] : null;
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
    let t = list.length ? fill(pickFrom(list, moment+md), vars) : "";
    if(state.settings.vikingSwears===false) t = censor(t);
    return t;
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
    c.innerHTML = "<b>You've been feeling low for a while.</b><span>I see that. Thanks for telling me, and for still showing up.</span>";
    const x = UI.h("button","linkbtn","Okay"); x.type = "button";
    x.onclick = () => { Juice.anim(c, [{opacity:1},{opacity:0, transform:"scale(.95)"}], "snappy", {fill:"forwards"}).finished.then(()=>c.remove()); };
    c.appendChild(x);
    return c;
  }

  /* ---------- speech bubble with a typewriter and voice blips ---------- */
  const voiceOf = () => (Pixel.MASCOTS[mascot()] || Pixel.MASCOTS.pip).voice || {f:520, type:"square"};
  function say(bubble, text, md){
    bubble.hidden = false;
    clearInterval(bubble._t);
    const out = bubble.querySelector(".say-t") || bubble;
    if(Juice.reduced()){ out.textContent = text; return; }
    let i = 0; out.textContent = "";
    Juice.anim(bubble, [{transform:"scale(.85)", opacity:.4},{transform:"none", opacity:1}], "bouncy");
    const voice = state.settings.coachVoice!==false, V = voiceOf();
    bubble._t = setInterval(()=>{
      i += 2; out.textContent = text.slice(0, i);
      if(voice && i%4===0 && text[i-1]!==" ") Juice.note(V.f*(1+Math.random()*.3), .028, V.type, md==="gentle" ? .012 : .02);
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
    const kind = tipKind(ex), tips = (TIPS[kind]||[]).concat(TIPS.rest, TIPS.recovery);
    const sore = !!(o.entry && (o.entry.tags||[]).includes("sore"));
    let soreTold = false;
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
      const tip = sore && !soreTold ? (soreTold = true, pickFrom(TIPS.recovery.filter(t=>t.sore && !t.warn), "sore")) : pickFrom(tips, "tip"+kind);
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
      const g = o.goalHit;
      const first = o.wrap ? line("wrap", md)
        : g ? line("goalHit", md, {left: g.left, next: Goals.nextText(ex.goal, ex)})
        : o.pr ? line("pr", md, {pr: o.pr.short})
        : line(o.first ? "first" : o.beat ? "beat" : "set", md, vars);
      later(()=>say(bubble, first, md), 120);
      later(shadow, o.startDelay||0);
      const S = o.seconds;
      if(tipsOn && S >= 20) later(showTip, sore ? 3200 : Math.min(9000, Math.max(5000, S*1000*.3)));
      if(S >= 25) later(()=>{ clearTimeout(cycle); demo = true; pip.speed = 1; pip.freeze = null; pip.play(cfg.hold);
        if(spark) spark.hidden = true; bubble.classList.remove("tip"); say(bubble, line("restEnd", md), md); }, (S-10)*1000);
    }
    function stop(){
      timers.forEach(clearTimeout); clearTimeout(cycle); clearInterval(bubble._t);
      pip.speed = 1; pip.freeze = null; if(spark){ spark.remove(); spark = null; }
    }
    return {el:bubble, start, stop};
  }

  const name = () => NAMES[mascot()];
  return {NAMES, name, mascot, censor, voiceOf, MODES, modeOf, mode, line, finish, newSession, needsHelpCard, helpCard, rest, say, LINES, TIPS, BANNED, tipKind, cue};
})();
