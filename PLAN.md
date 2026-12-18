# SPORTON: "Quick Log" plan

(The app was called Iron Log until session 3; internal storage keys still use `ironlog`.)

A big **+** button that opens a full-screen, game-like flow for logging a set.
This document is the shared brief for every build session. Read it before you
write code.

---

## 0. Status at a glance

**Built (sessions 0–2)**
- ✅ + button, full-screen dialog (circle reveal, ✕, Esc, back gesture), exercise
  picker, spring slide, swipe back, first-run "Hi, I'm Pip!" goal picker.
- ✅ Settings sheet: weekly goal, sounds, vibration, confetti, shake, idle
  animations, classic mode, training reminders. All saved automatically.
- ✅ Mental check-in 1–10 before and after a workout, stale-session prompt.
- ✅ Flow A (weight × reps) with steppers, odometer digits, "same as last time".
- ✅ Flow B (bodyweight) with the tap-per-rep pad, ghost of last time, +weight, L/R.
- ✅ Shared log → reward → rest timer → next set loop, feel faces, tags, notes.
- ✅ Pip with side and front rigs; animations: kettlebell swing, curl, push-up,
  pull-up, ab wheel, squat, idle, wave, cheer.
- ✅ Flow C (stopwatch) with START/STOP, per-hand timing and "switch hands",
  countdown mode, ±5 s, kg and distance; one-handed farmer walk animation.
- ✅ Training-day streak (5 reps or 30 s, one rest day allowed; any set on a
  1–3 check-in day), "Day counted!".
- ✅ Reminder notifications after 2 days without training (07:00–21:00).
- ✅ Mood-aware coaching (gentle / steady / up) and the rest-time coach with
  form tips, for Pip (4e, 4g).
- ✅ Renamed to **SPORTON**.
- ✅ Installable PWA, offline, hosted on GitHub Pages (repo must be public and
  Pages switched on by hand).

- ✅ **Upgrade goals per exercise** with goal bar, editor, hit-twice rule,
  unlock moment and "↺ back to N kg" (4f, session 5).
- ✅ **Mascot cast:** Pip, Juno, Miso and Bjørn with their own sprites,
  voices and line banks; picker on first launch and in Settings; "Viking
  swears" switch (4h, session 6).
- ✅ `kgStep` ("Weight step") in the exercise editor.
- ✅ **Motivation layer** (session 7): personal records with a trophy, session
  card, lifetime totals with fun comparisons, stickers, Stats sheet with the
  mood chart, comeback welcome, "try a bit more next time?".

**Still to build**
- ⬜ Smaller leftovers: adding a feel rating to
  the set you just logged while resting, long-press to reset the tap pad,
  per-rep blocks in Flow A, PR trophy.
- ⬜ Polish: accessibility pass, slow-phone performance, sound balance, copy pass.

---

## 1. Design principles

1. **One tap is the normal case.** When you open an exercise, its values are
   already filled in from last time. Repeating last time's set is a win, and
   logging it takes one tap: **LOG SET**.
2. **Reward showing up, not the line going up.** The biggest celebrations go to
   consistency: sessions this week, weeks in a row, total work ever done.
   PRs are nice extras, not the main event.
3. **Never punish.** Nothing turns red when you lift less. A missed week pauses
   progress but doesn't reset it. Rest days count as part of the plan. Lower
   numbers are shown in neutral colours.
4. **Juicy but quick.** Every tap gets an answer in under 100 ms. Animations
   last 150–400 ms and never block the next tap. You can always tap through a
   celebration.
5. **A game, not a spreadsheet.** Big numbers, steppers instead of text fields,
   pixel-art objects that react to what you enter, sound and haptics
   (all optional).
6. **Comments are welcome but never required.** A one-tap "how did it feel"
   rating, quick tag chips, and a pencil button for free text.

---

## 2. The storyboard

### Frame 0: Main page

```
┌──────────────────────────────┐
│ SPORTON           ☾  ⚙       │
│                              │
│          ╔══════╗            │
│          ║  ✚   ║  ← big pixel-art + button, gently "breathing"
│          ╚══════╝            │
│   ▣▣▣▢  3 of 4 this week     │  ← weekly ring/pips: consistency first
│                              │
│  (existing log form, timers, │
│   chart, history stay below) │
└──────────────────────────────┘
```

- The **+** is a chunky 8-bit button with a 2 px pixel shadow. It scales
  gently (1.00 → 1.03) every 3 s while idle, which you can turn off.
- Pressing it squishes it (scale 0.92, shadow disappears = "pressed in"),
  plays a short blip and, on Android, a 10 ms vibration.

### Frame 1: The dialog opens (the "portal")

- The full-screen dialog **grows out of the + button** as a circle
  (`clip-path: circle()` from the button's centre, 320 ms, spring easing).
- The background dims. An **X** at the top right (large, 48 × 48 tap target)
  closes it, and so do the phone's **back gesture** and **Esc**. On close the
  dialog shrinks back into the button.

### Frame 2: Choose your exercise ("pick your quest")

```
┌──────────────────────────────┐
│ CHOOSE YOUR WORKOUT        ✕ │
│                              │
│ ┌──────────┐  ┌──────────┐   │
│ │  ▟█▙     │  │  ┌┐  ┌┐  │   │  ← pixel sprite per exercise
│ │  ███ KB  │  │  PUSH UP │   │
│ │ last: 24 │  │ last: 15 │   │  ← tiny hint of last time
│ │ kg × 15  │  │ reps  ✓  │   │  ← ✓ = already done today
│ └──────────┘  └──────────┘   │
│ ┌──────────┐  ┌──────────┐   │
│ │ PULL UP  │  │ FARMER   │   │
│ └──────────┘  └──────────┘   │
│ ┌──────────┐                 │
│ │ AB WHEEL │                 │
│ └──────────┘                 │
└──────────────────────────────┘
```

- The cards come in one after another, 30 ms apart, popping from 0.9 to 1.0.
- Each card uses the exercise's own colour and a 16 × 16 pixel sprite.
  Exercises you made yourself get a generic dumbbell sprite tinted in
  their colour.
- Cards for exercises already done today get a small ✓ badge, so you can see
  at a glance what's left.

### Frame 3: The slide

- Tapping a card presses it in (squish), then the screen **slides sideways**.
  The picker moves left and the input screen comes in from the right
  (`translateX`, 380 ms, spring with a slight overshoot).
- **Shared element:** the card's sprite flies into the input screen's header
  (View Transitions API, with a fallback that animates its position directly
  for browsers without it). This sells the feeling that you're "entering" the
  exercise.
- A **‹ back** arrow (or swiping right) slides back to the picker.
- Quality rules: only `transform` and `opacity` are animated, `will-change` is
  set on the moving track during the slide, and the frame rate is checked on
  a mid-range Android phone.

### Frame 4: Enter the set (depends on the flow type, see section 3)

Every flow uses the same layout:

```
┌──────────────────────────────┐
│ ‹  KETTLEBELL SWINGS       ✕ │
│      ●●○○  set 3             │  ← set pips for today
├──────────────────────────────┤
│                              │
│   [ pixel scene that reacts  │
│     to the numbers below ]   │
│                              │
│   ┌─┐   24 kg   ┌─┐          │  ← big steppers
│   │−│           │+│          │
│   └─┘   15 reps └─┘          │
│                              │
│   😌  🙂  😤  🥵              │  ← how did it feel (optional)
│   [tempo] [great form] [✎]   │  ← quick tags + free note
│                              │
│ ╔══════════════════════════╗ │
│ ║        LOG SET  ✓        ║ │  ← huge, thumb zone
│ ╚══════════════════════════╝ │
└──────────────────────────────┘
```

Number input, not a spreadsheet:
- **Big steppers.** Tap − or + for one step. Hold for auto-repeat that speeds
  up. **Drag the number** sideways to scrub it like a dial, with a haptic
  tick on each step.
- Tapping the number itself opens the number keypad, for big jumps.
- When a number changes, its digits **roll like an odometer**.
- Sensible steps: kg goes up by 0.5/1/2/4 depending on the equipment
  (default 1 kg, set per exercise), reps by 1, time by 5 s.
- When the values differ from last time, a small "↺ same as last time" chip
  appears that resets them.

### Frame 5: Log it (the reward moment)

When you tap **LOG SET**:
1. The button squishes, blips and vibrates (0 ms).
2. A **pixel confetti** burst comes out of the button, using the exercise's
   colour and white, about 40 square particles with gravity, falling for
   600 ms.
3. The next **set pip** fills in with a pop: ●●●○.
4. A floating "+360 kg moved" (or "+15 reps", "+0:45") rises and fades out.
5. If it's a PR, a bigger but short moment: a small pixel trophy drops in with
   a two-note chime, and the screen shakes once (shake is optional).
   It never gets in the way of the next set.

### Frame 6: Rest and the next set

- The input screen turns into the **rest screen** right away. A pixel
  hourglass or ring counts down the exercise's rest time, and a soft beep
  plays at zero (optional).
- The values for the next set are already filled in. Tapping **NEXT SET**
  (or simply logging again) skips the rest.
- While resting you can still add a feel rating or note to the set you just
  logged. "It got heavy at the end" belongs to that set.
- **DONE** goes to the session card (frame 7). **‹** goes back to pick a
  different exercise in the same session.

### Frame 7: The session card (when the dialog closes after logging)

```
┌──────────────────────────────┐
│        ★ SESSION DONE ★      │
│   [pixel character flexing]  │
│                              │
│   Kettlebell  4 sets  60 reps│
│   Push ups    3 sets  45 reps│
│                              │
│   ▣▣▣▣  4 of 4 this week!    │  ← the main reward
│   🔥 week 6 in a row          │
│   Total moved ever: 12.4 t   │
│   ≈ "two elephants" 🐘 (pixel)│  ← cumulative, so it always grows
│                              │
│   💡 Kettlebell felt easy     │  ← gentle, optional suggestion
│      twice. Try 16 reps next │
│      time? [sure] [not yet]  │
│                              │
│ ╔══════════════════════════╗ │
│ ║          NICE            ║ │
│ ╚══════════════════════════╝ │
└──────────────────────────────┘
```

- The card counts up its numbers (0 → value in 600 ms, ease-out).
- Now and then a **pixel sticker** drops in ("Rainy-day lifter",
  "Early bird", "10 sessions"). These reward behaviour, are added to a sticker
  book, and never take anything away.

---

## 3. The three flow types

Each exercise is shown with exactly **one flow**, chosen from its existing
settings:

| Flow | Chosen when | Default exercises |
|---|---|---|
| **A. Weighted reps** | `type = reps` and not `bw` | Kettlebell swings |
| **B. Bodyweight reps** | `type = reps` and `bw` | Push ups, Pull ups, Ab wheel |
| **C. Timed / carry** | `type = time` or `weight_time` | Farmer walks (and planks etc.) |

`uni` (left and right separately) is a **modifier** each flow supports, not a
separate flow: the screen shows an **L | R** toggle and logs both sides as one set.

### Flow A: Weighted reps (kg × reps)

- **Pixel scene:** a pixel kettlebell or barbell. Its **size or plate count
  grows as the kg goes up**, through tiers of sprites (for example
  ≤8 / ≤16 / ≤24 / ≤32 / 32+ kg). The kg step makes the sprite bounce.
- Two steppers: **kg** and **reps**.
- Below the reps, little pixel blocks (one per rep) stack up as reps go up,
  so you see the set build.
- L/R: two rep steppers side by side with **L** and **R** badges.

### Flow B: Bodyweight reps

- **Pixel scene:** a small pixel character doing the movement
  (2–3 frame sprite animation: push up, pull up, ab rollout).
- **Rep counter mode (the fun part):** a giant number with a **TAP +1** area
  that covers half the screen. Do a rep, tap the screen (or nose-tap it
  during push ups!). Every tap makes the character do one rep and the number
  pop. Long-press resets. The usual stepper is there too, if you prefer.
- **Added weight** is hidden behind a small "+ add weight" chip (vest, belt).
  Bodyweight-only stays clean.
- With "count bodyweight" on, the floating text uses bodyweight for "+kg moved".

### Flow C: Timed / carry

- **Pixel scene:** a character carrying two weights, walking on a moving
  pixel floor (parallax tiles) **while the stopwatch runs**, and standing
  still when it stops.
- A huge **START** button that becomes a huge **STOP**. The time is shown in
  giant digits with hundredths.
- **kg** stepper (for `weight_time`), optional **distance** (for `dist`
  exercises) with steps of 5 m.
- After STOP, the time can be adjusted with steppers (±5 s), then LOG SET.
- A ghost marker shows **last time's duration**; when you pass it, a soft
  "ding" plays (no pressure, just a cue).
- L/R: "Next side" switches sides and the time keeps going per side,
  reusing the existing stopwatch logic.
- Optional: count down instead (the exercise's set seconds) and log
  automatically when it ends.

---

## 4. Motivation system (without toxicity)

| Mechanic | Why it helps | Guard rail |
|---|---|---|
| **Weekly goal** (default 2 days, adjustable) as pixel pips | Consistency is the real driver | Measured per week, not per day: one missed day doesn't matter |
| **Training-day streak** (built, see 4d; replaces the weeks-in-a-row idea) | Momentum | One rest day in a row is always allowed; a broken streak shows "best: N", never a scolding |
| **Cumulative totals** (kg moved, reps, minutes, metres) with fun comparisons ("a car", "climbed the Eiffel Tower") | They **only go up**, so consistency is rewarded even when intensity stays flat | |
| **Feel rating** (😌 easy / 🙂 good / 😤 hard / 🥵 max) | Lets the app suggest progress **only when it's comfortable** | Optional |
| **Upgrade goals** you set per exercise (4f), with gentle suggestions as the fallback (double progression: add reps first, then kg) | Slow, steady progress you decide on yourself | Only after 2 sessions in a row rated "easy" or "good" at the same values; always "Try…?", with an easy "not yet"; never after a "max" rating; never on a low-mood day; at most one suggestion per session |
| **PR moments** | Fun extras | Small and short; no "you were weaker" messages |
| **Stickers** for behaviour (early, 10th session, comeback after a break, wrote a note) | Small, unpredictable rewards | They never expire and are never taken away |
| **Comeback welcome** after a 2+ week break: "Welcome back! Start light." | Removes shame, prevents injury | Suggests 80 % of last time's weight |

### 4d. Training-day streak + reminders (built in session 2)

- **A training day counts** once that day has **5+ reps of anything** (all
  exercises added up) **or 30+ seconds of timed work**. Tiny days count on
  purpose: showing up is the habit.
- **The streak** is a chain of counted days with **at most one rest day in a
  row** between them (Mon → Wed keeps it, Mon → Thu breaks it). Shown under
  the weekly pips with a pixel flame: *today counts* / *rest day, train
  tomorrow* / *train today, 5 reps is enough* (flame flickers) / broken →
  *Best streak: N · 5 reps today starts a new one* (grey flame, no red).
- The moment a log makes today count: a **"Day counted!"** popup with a flame,
  cheer and confetti. Flow B shows "🔥 N more reps and today counts" until then.
- **Reminders** (Settings → Training reminders, off by default):
  Periodic Background Sync wakes the service worker about twice a day. It
  shows a notification only if the last training day was **2+ days ago**,
  the time is **07:00–21:00**, the app isn't open on screen, and no reminder
  was shown in the **last 2 days** (so a long break never becomes daily
  nagging). Needs Chrome on Android with the app installed; the settings line
  says what's missing otherwise. The page keeps the state the worker needs in
  the `ironlog-meta` cache (`js/remind.js`, `sw.js`).

Copy tone: warm, short, a bit silly. "Showed up. That's the hard part." Never
"You missed…", "Don't lose your streak!" or red text.

---

## 4b. Mental check-in (built in session 1)

The goal is to see how training affects how you feel, not to grade the
feeling.

- **Before:** the first + of a workout opens "How are you feeling mentally
  right now?" with 1–10 (Pip's face follows the number) and a **Skip**.
- **After:** **Finish workout** (on the rest screen or picker), or ✕ / back
  after logging at least one set, asks again. The result shows
  before → after with warm copy ("+2, a little lift"; a drop gets "That's
  okay, you still showed up").
- **Day finished without answering:** an open session with sets that has had
  no activity for 3 h (or is from an earlier day) is asked about the next time
  the app opens ("Earlier workout"). Empty stale sessions are dropped silently.
- **Colours** go from cool to warm, never red. Low scores aren't "bad".
- **Data:** `state.sessions[] = {id, date, start, end, before, after}`, and each
  set carries `session`. Sessions are included in the JSON backup.
- **Later (session 4):** a mood chart (before vs after per session) and an
  average "training lifts my mood by +1.3" line on the session card. Shown
  only once there are 3+ sessions with both scores.

## 4c. Pip's exercise animations

Every exercise gets its own animation: **cute first, but anatomically
believable**. That means correct joints and range of motion, feet staying
planted (IK), anticipation, and a little overshoot. Pip performs the logged
reps (up to 3) after **LOG SET**, then cheers.

| Exercise | View | Status | What to get right |
|---|---|---|---|
| Kettlebell swing | side | ✅ session 1 | Hip hinge (hips back, shins near-vertical), bell passes between the legs, hip snap, arms straight, bell floats at chest height, then falls back into the hinge |
| Generic weight × reps | front | ✅ fallback | Dumbbell curl with forearm foreshortening (forearm comes toward the camera) |
| Push-up | side | ✅ session 2 | Straight body line from head to heels, elbows ~45° back, chest to near the floor, hands under the shoulders and planted |
| Pull-up | front | ✅ session 2 | Dead hang → chin over the bar, shoulder blades down, legs slightly forward, no kipping |
| Ab wheel | side | ✅ session 2 | Kneeling, hips extend as the wheel rolls out, flat back, roll back in by pulling with the abs |
| **Farmer walk, one-handed (suitcase carry)** | front, walking toward the viewer | ✅ session 3 | **One** heavy bell in one hand; torso stays tall and resists the side bend (tiny 2–4° counter-lean away from the weight); free arm slightly out for balance; steady short steps; the bell swaps hands with the L/R side toggle |
| Bodyweight, custom | front | ✅ session 2 | Squat: feet planted (leg IK), knees out, arms forward |
| Timed, custom | side | ✅ session 3 | Straight-arm plank hold with a small effort tremble while the clock runs |

**Farmer walks change to one-handed and unilateral:** the default exercise
gets `uni: true` (left and right logged separately), and the timed flow's
L/R toggle decides which hand Pip carries the bell in. Existing data stays
valid (old sets without sides count as both).

## 4e. Mood-aware coaching (built in session 4, Pip only)

The check-in score at the start of a workout sets the **tone for the whole
session**. The point is to meet you where you are: on a bad day the win is
showing up, on a good day the app can be playful and offer a challenge.

### Three modes

| Score | Mode | What changes |
|---|---|---|
| **1–3** | **Gentle** | The win is being here. Upgrade goals and "last time" targets are hidden ("no targets today"); the ghost bar is off. Rest timer +30 s with "take all the time you need". Softer sounds, smaller confetti, slower idle animation. **Finish workout** is always one tap away and stopping after one set gets a proper, warm send-off, never "are you sure?". The *first* set gets the full celebration; after that, calm. |
| **4–6** (or skipped) | **Steady** | Normal behaviour as built today. |
| **7–10** | **Up** | More playful copy and a bit more juice. The right day to offer an upgrade attempt ("You're feeling good. Want to try the 20 kg today?"), still never after a "Max" feel rating. |

Mid-session signals also count: two "Max" ratings in a row (any mode), or one
"Max" in gentle mode, makes the mascot suggest wrapping up or resting longer.

### The fine line: see the victory, don't patronise

On a rough day, one swing really is a big deal, because the hardest rep is
the first one. The app should say that like a **friend who trains**, not like
a kindergarten teacher. The rules for copy:

1. **Celebrate the decision, not the number.** "Rough day, and you still
   picked up the bell. That's the hard part done." — not "WOW, 1 swing!!! 🎉".
2. **Never draw attention to how small it was.** No "even just", "only",
   "at least". A set is a set. "That counts" — not "that's enough".
3. **Be specific and factual.** Name what happened ("you showed up on a 3")
   instead of piling on superlatives.
4. **Acknowledge the feeling once** (right after the check-in), then stop
   bringing it up. Don't tell people how they feel or how they *should* feel.
5. **Give permission and agency together:** "One more, or call it a day?
   Both are good." Stopping is a valid choice, not a failure.
6. **No toxic positivity, no therapy-speak.** Not "Just smile!", not
   "Remember to practice self-care".
7. **Proportional juice:** big confetti once, then quieter. Over-celebrating
   every tiny thing on a bad day reads as fake.
8. **The friend test:** would a good friend who lifts say this out loud to
   you? If it sounds like a greeting card or a parent, rewrite it.

After the workout:
- **Mood went up:** name it plainly ("3 → 5. Moving helped today.").
- **Same or lower:** no fixing, no silver linings forced on it. "Thanks for
  being honest. Training doesn't fix every day. You still showed up."
- **Repeatedly very low** (1–2 in three check-ins within two weeks): once,
  quietly, a small card: "Rough stretch lately. Talking to someone you trust,
  your GP or a helpline can help too." with a link (region configurable).
  Dismissible, shown at most once every two weeks, never blocking, never
  alarming. The app is a training buddy, not a therapist, and says so.

**Streak on gentle days (decided, built):** on a day with a 1–3 check-in, any
logged set counts for the streak instead of 5 reps / 30 s.

### How it's built
- `js/coach.js`: a line bank keyed by **mascot × moment × mode**
  (moments: check-in reply, first set, any set, rest start, rest tip, rest
  ending, upgrade unlocked, finish up / same / down, wrap-up suggestion).
  Lines take variables (`{reps}`, `{kg}`, `{ex}`, `{streak}`, `{before}`,
  `{after}`) and are picked at random without repeats within a session.
- A small test checks that every mascot has lines for every moment × mode and
  that no line uses the banned words in gentle mode ("only", "just", "even",
  "at least", "!!!").
- The mode is stored on the session (`session.mode`) so later charts can show
  how training went on low vs good days.

## 4f. Upgrade goals per exercise (built in session 5)

You decide what earns the next step. Hitting it **unlocks** the upgrade; it's
permission, not an obligation.

- **Examples:**
  - Kettlebell swings: **50 reps in one session** at 16 kg → unlock 20 kg.
  - Farmer walk (one-handed): **4:00 total in one session** at 24 kg → unlock 28 kg.
  - Push ups: **3 sets of 15** → unlock "add 5 kg" or a harder variation.
  - Pull ups: **3 sets of 8** → unlock "add 2.5 kg".
- **Goal types:** total reps in a session, reps in one set, sets × reps,
  total time in a session, time in one set. Each goal is tied to the weight it
  was set at, plus what the upgrade is (next kg, or a free-text "next
  variation").
- **Setting it:** in the exercise editor, and with a tap on the goal bar inside
  the flow (stepper for the target, picker for the type). Sensible defaults
  are offered for the default exercises, but nothing is on until you say so.
- **In the flow:** a slim pixel progress bar under the scene: "Upgrade: 38 / 50
  swings at 16 kg". It fills across sets in the session. Hidden in gentle mode.
- **Unlock moment:** the bar fills, a chunky "UPGRADE UNLOCKED" banner, the
  mascot holds up the heavier bell (sprite grows a tier) and says its line.
  Next session the kg starts at the new weight with "↺ back to 16 kg" one tap
  away.
- **Unlock rule:** by default the goal must be hit in **two sessions** before
  the upgrade unlocks (the bar shows "1 of 2 ✓"); per exercise this can be
  set to once.
- **No toxicity:** going back down a weight is always free, never shown as a
  loss, and the goal simply re-targets the weight you're using. Old unlocks
  stay in a small "upgrade history" on the exercise (fun to look back on).
- **Data:** `ex.goal = {type, target, kg, next, confirmTimes}` and
  `ex.upgrades = [{date, from, to}]`; `confirmTimes` defaults to 2.
  Included in backups.

## 4g. Rest-time coach (built in session 4, Pip only)

During the rest timer the mascot keeps you company:

- **Keeps moving:** a slow "shadow" version of the exercise (about 60 % speed),
  alternating with breathing and shaking out the arms. On the last 10 s it
  gets back into the start position, ready to go.
- **Speech bubble, three beats per rest:**
  1. **Rest start:** a reaction to the set you just did, in the mascot's
     personality and the session's mood mode ("15 at 16 kg. Clean.").
  2. **Mid-rest:** one **form tip** for the next set. Tap the bubble for
     another tip. The mascot demonstrates it: it pauses on the key frame and a
     pixel sparkle marks the body part (hips on the hip snap, belly on bracing).
  3. **Last 10 s:** a short hype line ("Bell's waiting.").
- **Tips rotate** and don't repeat within a session; tips you've seen often
  come up less. A setting turns tips off (encouragement stays).
- **Optional "voice":** tiny gibberish blips while text appears, a different
  pitch per mascot (part of Sounds).
- **Form tips per exercise** (the start of the bank):
  - *Kettlebell swing:* brace like someone's about to poke your belly · it's a
    hinge, not a squat: hips back, shins nearly vertical · snap the hips and
    squeeze your glutes at the top · arms are ropes, the hips do the work ·
    hike the bell high between your thighs · breathe out sharply at the top ·
    let the bell float, don't lift it · neck neutral, eyes ahead.
  - *Push-up:* one straight line from head to heels · squeeze glutes and
    abs · hands under the shoulders · elbows about 45°, not flared · chest
    to the floor, then push the floor away.
  - *Pull-up:* start from a dead hang · pull your shoulders down first ·
    chest to the bar · lower slowly · no swinging.
  - *Ab wheel:* tuck your tailbone (round the lower back slightly) · never let
    your hips sag · only roll as far as you can come back from · breathe out
    on the way out.
  - *One-handed farmer walk:* stand tall, don't lean toward or away from the
    bell · brace your sides like a wall · crush the handle · shoulders level ·
    short, steady steps.
  - *Squat / generic:* feet planted, knees follow the toes · chest up · push
    the floor away.
  - *Any rest:* breathe in for 4, out for 6 · shake out your grip · a sip of
    water.
- Tips are written as **reminders, not corrections**: the app can't see your
  form, so it never claims you did something wrong.

## 4h. The mascot cast (built in session 6)

Four characters, all with the same skeleton so every exercise animation works
for each of them. You pick one on first launch and can switch in Settings at
any time; all of them are free from the start (no unlock grind). Names are
confirmed: Juno, Miso and Bjørn.

| Mascot | Look | Personality and voice |
|---|---|---|
| **Pip** (the current one) | Headband, blue tee, shorts | The upbeat buddy. Simple, warm, a bit goofy. "Nice one!", "Again tomorrow-ish?" |
| **Juno** (girl) | Ponytail that swings with every movement (secondary motion), crop top and leggings, sweatband | The sharp, calm coach. Dry wit, technique nerd, quietly proud. Direct but kind. "Good hinge. Hips did the work." / "Rough one. You came anyway. That's the whole game." |
| **Miso** (cat) | Round cat head with ears, whiskers, a tail with springy physics, tiny paws, a little sweat towel | Sassy, lazy, acts unimpressed but is secretly your biggest fan. Big on rest. "I napped for that whole set. Impressive work though." / "Bad day? Same. One rep, then we lie down. Deal." |
| **Bjørn** (viking) | Braided beard, horned helmet (historically wrong, he knows), fur vest, broader shoulders | Loud, masculine, loving. Swears **with** you, never **at** you. "FUCK YEAH! Odin saw that!" / "Heavy fucking day to show up on. And you did. Proud of you." |

**Each personality across the moods** (examples for the line bank):

| Moment | Pip | Juno | Miso | Bjørn |
|---|---|---|---|---|
| Check-in 1–3 | "Thanks for telling me. Let's keep it easy today." | "Noted. Today we just show up. Anything else is extra." | "Same energy as me every day. We'll go slow." | "Rough seas today, friend. We row anyway, slow and steady." |
| First set, gentle | "You did it. That first one is the hardest." | "First set done on a hard day. That's the part most people skip." | "You moved. I respect that deeply." | "THERE it is. Hardest fucking rep of the day, done." |
| Set, steady | "Another one in the bag!" | "Clean set. Same again?" | "Fine. That was good. Don't let it go to your head." | "Hell yes. Again!" |
| Set, up | "You're flying today!" | "Strong. Want to test the next bell?" | "Okay, show-off. Do another." | "FUCK YEAH! Valhalla is taking notes!" |
| Upgrade unlocked | "LEVEL UP! Heavier bell unlocked!" | "50 swings. You earned the 20." | "Fine. You can have the bigger bell. I'll watch." | "BY ODIN'S BEARD! Bring the bigger fucking bell!" |
| Finish, mood down | "Thanks for being honest. You still showed up." | "Not every session fixes the day. This one still counts." | "Some days are just meh. Snack, nap, done." | "Some days the sea wins. You still sailed. Rest well." |

Rules for Bjørn's swearing:
- Swears at the **weight, gravity, the day or the hype**, never at the user,
  their body or their performance. No slurs, no insults, no mocking.
- In gentle mode he gets softer and quieter: fewer caps, the swear is warm
  ("heavy fucking day"), not hype.
- Setting **"Viking swears"** (on by default when Bjørn is picked): off turns
  it into pixel grawlix ("F#%K YEAH").

How it's built:
- A mascot = `{name, pal, head front + side sprites per face, dims, extras}`
  where `extras` draws add-ons (ponytail, tail, ears, beard, helmet) with
  their own small spring physics so they swing after the body moves.
- Clips stay in pose space and use IK for planted hands and feet, so they fit
  every body; per-mascot tweaks (Bjørn's wider grip, Miso's shorter legs) are
  small offsets, not separate animations.
- The line bank lives in `js/coach.js` per mascot (4e).

## 5. Juice and side effects (all switchable)

A new **Effects** section in settings, with all of these on by default except
screen shake:

- 🔊 **Sounds:** 8-bit blips made with the Web Audio API (square/triangle
  waves, the existing `beep()` extended). No audio files, so it works offline.
- 📳 **Haptics:** `navigator.vibrate` (Android Chrome).
- 🎉 **Confetti:** pixel particles on a canvas overlay.
- 🫨 **Screen shake:** on PRs only, 2 px, 150 ms.
- 🕹️ **Idle animations:** the breathing + button and walking sprites.
- `prefers-reduced-motion` turns off shake, confetti and idle animations and
  replaces slides with a 120 ms fade.

---

## 6. Technical approach

- **Stay offline and dependency-free.** No frameworks, CDNs or font files.
  Everything is vanilla JS + CSS.
- **Split the single file** (session 0), so the build sessions don't step on
  each other:
  ```
  index.html          markup only
  css/app.css         existing styles
  css/quicklog.css    dialog, flows, pixel styles
  js/app.js           existing logic (state, charts, history)
  js/pixel.js         sprite engine: sprites written as strings of
                      characters + a palette, drawn to <canvas> with
                      image-rendering: pixelated, plus frame animation
  js/juice.js         sound, haptics, confetti, shake, number roll,
                      settings and reduced motion
  js/quicklog.js      +, dialog, picker, slide, shared log/rest loop
  js/flows/reps.js    Flow A
  js/flows/bodyweight.js   Flow B
  js/flows/timed.js   Flow C
  js/motivation.js    weekly goal, streak, totals, suggestions, stickers
  ```
  Plain `<script>` files (or ES modules) that share the existing global
  `state`/`commit()`/`save()`. Every new file is added to `ASSETS` in `sw.js`,
  and `VERSION` is bumped on each release.
- **Data model:** keep the existing entry shape so charts, history, CSV and
  backups keep working. Only optional fields are added:
  `feel` (1–4), `tags` (string array), and in settings `fx` (effect toggles),
  `weeklyGoal`, `stickers`, `kgStep` per exercise. `normalizeEntry`/
  `normalizeEx` and the CSV export/import are updated to keep them. Old
  backups still load.
- **Logging goes through the existing `commit()`**, so the history and chart
  below update for free.
- **Animation toolkit:** CSS `linear()` easing for springs (Chrome 113+, with a
  cubic-bezier fallback), the Web Animations API for sequences, View
  Transitions for the shared sprite, and `requestAnimationFrame` canvases for
  particles and sprites.
- **Back button:** opening the dialog calls `history.pushState`, and `popstate`
  steps back (input → picker → closed). This matters in the installed app.
- **Testing:** after each session, run a Playwright script that goes
  + → pick → set values → log, checks that the entry is saved, screenshots
  each frame (light and dark, phone size) and checks there are no console
  errors.

---

## 7. Build sessions

Each session is one focused coding session that ends in a working,
deployable app. Each starts from this plan.

### Session 0: Foundation and the portal
- Split the file as in section 6, and check nothing changed visually.
- `pixel.js` sprite engine + the + button sprite and the first exercise sprites.
- `juice.js`: sounds, haptics, confetti, number roll, the Effects settings.
- The **+ button**, the **full-screen dialog** (circle grow/shrink, X, Esc,
  back gesture), the **exercise picker** grid (staggered entrance, ✓ today,
  "last time" hint) and the **slide** to a placeholder input screen with a
  shared-element sprite flight.
- **Done when:** opening, picking, sliding back and forth and closing all
  feel smooth on a phone, and nothing is logged yet.

### Session 1: Flow A (weighted reps) + the shared log/rest loop
- Stepper component (tap, hold to repeat, drag to scrub, keypad, odometer).
- Feel rating, tag chips, note.
- The **LOG SET** reward moment (frame 5), set pips, the **rest screen**
  (frame 6) and the "next set" loop. These are shared by all flows.
- The kettlebell sprite tiers.
- **Done when:** a full kettlebell session (4 sets) can be logged in about 6
  taps and shows up in the chart and history.

### Session 2: Flow B (bodyweight reps)
- The **TAP +1** rep counter with an animated pixel character.
- Animations (see 4c): **push-up** and **ab wheel** on the side rig,
  **pull-up** on the front rig with a bar. Pip does one rep per tap.
- "+ add weight" chip, L/R modifier for reps.
- **Done when:** a push-up set can be counted by tapping during the set.

### Session 3: Flow C (timed / carry)
- **One-handed farmer walk** (suitcase carry) animation, see 4c; set the
  default Farmer walks exercise to unilateral.
- Giant START/STOP stopwatch, walking character with a parallax floor,
  ghost marker for last time, adjust after stop, distance, L/R sides,
  optional countdown mode.
- **Done when:** a farmer walk can be timed and logged without opening the
  keyboard.

### Session 4: Mood-aware coaching + rest-time coach (with Pip)
- `js/coach.js` line bank and picker; gentle / steady / up modes (4e).
- Mood mode changes the flows (targets hidden, longer rest, softer juice,
  wrap-up suggestions), the finish texts and the repeated-low card.
- Rest-time coach (4g): shadow reps, speech bubble beats, form tip bank,
  tip demo with sparkle, gibberish voice blips.
- **Done when:** a session started at 2 and one at 8 feel clearly different,
  and the copy test passes.

### Session 5: Upgrade goals
- Goal editor (exercise editor + tap on the goal bar), goal bar in flows A, B
  and C, unlock moment, "↺ back to N kg", hit-twice rule (default) or once,
  upgrade history.
- **Done when:** 50 swings at 16 kg in two sessions unlocks 20 kg and the next
  session starts there.

### Session 6: The mascot cast
- Juno, Miso and Bjørn: sprites (front and side heads with all faces),
  palettes, extras with spring physics, per-mascot tweaks for every clip.
- Mascot picker on first launch and in Settings; "Viking swears" toggle.
- Their line banks for every moment × mode.
- **Done when:** all four do every exercise believably and sound like
  themselves.

### Session 7: Motivation layer
- Mood trend: before vs after chart and the average lift (4b), split by
  mood mode.
- Cumulative totals with fun comparisons, the **session card** (frame 7), PR
  detection and trophy, stickers and sticker book, comeback welcome.
- **Done when:** the session card shows correct numbers for sample data.

### Session 8: Polish
- Leftovers from section 0, accessibility (focus order, labels, screen reader
  text for sprites), performance on a slow phone, sound balance, copy pass,
  final service worker version bump.

---

## 8. Decisions (answered)

1. **Classic mode** stays as a toggle in Settings. It's on by default until
   quick log can actually save sets (session 1), then the default flips to off.
   Anyone who changed it keeps their own choice.
2. **Sound is on by default.** All settings save automatically as they change
   (`state.settings`, stored in the browser and included in backups).
3. **A little character does the exercises.** The mascot is **Pip** (headband,
   blue tee). More cute and funny mascots come later, so the rig must stay
   swappable: a mascot is a palette + head sprites + body proportions
   (`Pixel.PIP`). Exercise animations must be **cute first, but
   anatomically believable**: correct joint order, full range of motion,
   anticipation and follow-through.
4. **Weekly goal defaults to 2 days.** It's asked on first launch (the "Hi, I'm
   Pip!" screen) and can be changed in Settings.
5. **Phone only for now.** Design for 360–430 px wide, thumb reach, no hover.
6. **Vibration is subtle:** 5–12 ms taps, at most a soft double pulse
   (`Juice.haptic`). The old timer alarm buzz was toned down too.

7. **Mascot names:** Juno (girl), Miso (cat) and Bjørn (viking).
8. **Gentle-day streak:** on a day with a 1–3 check-in, **any logged set**
   counts for the streak (built right after session 2).
9. **Upgrade rule default:** the goal must be hit **twice** (in two sessions)
   before the upgrade unlocks; per exercise this can be set to once.
10. **Build order:** sessions 3 → 8 as listed (stopwatch first).

## 8b. Open questions (for the next sessions)

None right now. (Help card, answered in session 7: no helpline; it only
acknowledges that you've been feeling low for a while.)

## 8c. Roadmap: making SPORTON really good (after session 7)

In order of priority. Each block is about one build session.

### Session 9: Never lose a set (trust)
- **Undo** on the rest screen ("Undo last set" for 10 s) and **edit a set**
  from Recent workouts (tap a set → the same steppers, save / delete).
- **Timer survives**: save the stopwatch start time, so a farmer walk or plank
  still runs after Android closes the app ("Your timer is still running: 2:14").
- **Rest-over alert** when the phone is locked or you're in another app
  (a notification with sound/vibration when rest ends).
- **Backup to anywhere**: "Back up now" also offers the phone's share sheet
  (save to Drive, send to yourself), and a fresh install offers "Restore a
  backup?" on the first screen.
- **Done when:** a set can be fixed without classic mode, and killing the app
  mid-timer loses nothing.

### Session 10: Real-phone shakedown (needs the site online)
- Repo public + GitHub Pages on, install on the phone.
- Checklist: install and icon, offline, reminders (wait 2 days), vibration,
  sounds with the phone on silent, screen stays on during timing, back
  gesture, dark mode, a 30-minute real workout without touching classic mode.
- Fix what turns up; write the findings in the progress log.

### Session 11: Polish (the old session 8)
- Feel rating while resting, long-press to reset the tap pad, per-rep blocks
  in Flow A, accessibility pass (focus order, labels, sprite descriptions),
  slow-phone performance (cache records and totals), sound balance, copy pass
  over all four coaches, frame-by-frame check of every coach in every exercise.

### Session 12: Train smarter
- **Routines**: save a workout as a template ("Swings + push-ups") and start
  it with one tap; the picker suggests the next exercise of the routine.
- **Interval timer** for kettlebell work: EMOM ("10 swings every minute for
  10 minutes"), Tabata and simple work/rest rounds, with the coach counting.
- **Warm-up** card before the first set (a 1-minute pixel routine per exercise).
- **Deload hint**: after a few weeks of "Max" sets, the coach suggests an easy
  week (never on its own, always a "Try…?").

### Session 13: More graphs
- **Training calendar** (pixel squares per day, last 6 months, brighter = more
  sets; streaks visible as runs).
- **Year in pixels** for mood (each day coloured by the after-workout check-in).
- **Weekly stack**: one bar per week, stacked by exercise colour.
- **When you train**: weekday × time-of-day grid.
- **Compare**: two exercises or two metrics as small multiples (never two
  y-axes on one chart).

### Session 14: Fun and sharing
- **Share card**: the session card as an image (pixel art, coach included) to
  send to a friend.
- **Coach outfits** unlocked by stickers (cosmetic only, never a grind):
  Juno's winter hat, Miso's tiny cape, Bjørn's golden helmet, Pip's sweatband.
- Seasonal stickers and a yearly "SPORTON Wrapped" summary.

### Ongoing: engineering
- GitHub Action that runs `tests/coach.test.js` and the Playwright flows on
  every push.
- Split the old classic code out of `app.js`; cache records/totals; a data
  version number with migrations, tested against old backups.

## 9. Progress log

### Session 0 – done
- Split into `css/app.css`, `css/quicklog.css`, `js/pixel.js`, `js/juice.js`,
  `js/app.js`, `js/quicklog.js` (no visual change to the classic page).
- `pixel.js`: pixel buffer, auto-outlined + shaded shape rasteriser, Pip rig
  (forward kinematics, keyframe clips `idle`, `wave`, `cheer`; faces
  `normal`, `blink`, `happy`, `effort`, `o`), exercise pictograms.
  **To animate a new exercise:** add a clip to `Pixel.CLIPS` using pose angles
  (see the comment above `limb()`). Front view only so far; push-ups and
  pull-ups need a **side-view rig + profile head** (session 2).
- `juice.js`: spring easings (`linear()`), 8-bit synth sounds, subtle
  haptics, pixel confetti, shake, `press()`, `countTo()`, reduced motion.
- `quicklog.js`: + button, circle-reveal dialog, X / Esc / back gesture
  (through `history`), picker with last-time hints and ✓ today, spring slide
  with flying sprite, swipe right to go back, first-run goal picker, Settings
  sheet (goal, effects, classic mode), weekly pips on the main page.
- **Hook for flows:** replace `renderFlow(flow, ex, body)` in `quicklog.js`.
  `flowOf(ex)` returns `weighted`, `bodyweight` or `timed`. Log through the
  existing `commit(entry)` with `normalizeEntry()`.

### Session 1 – done
- **Mental check-in** (section 4b): mood panel before, mood + summary on the
  finish panel, stale-session prompt on launch. `js/session.js`
  (`Sessions`, `Mood`).
- **Dialog = 4 panels** on one track: mood · pick · input · finish.
  Navigation goes through `history` (`{v: view, d: depth}`); ✕ or back after
  logging leads to the finish panel first.
- **Side-view rig** in `pixel.js` (`drawSide`): profile head, IK legs (feet
  stay planted), far limbs shaded darker, `inner` flag for arms passing
  between the legs, kettlebell sized by kg (`kb` radius). Clips: `kbHold`,
  `kbSwing`, `dbHold`, `dbCurl`. New faces: `sad`, `meh`, `dizzy`.
  `mascot.face` overrides the face (mood picker).
- **UI kit** `js/flows/common.js`: stepper (tap, hold to repeat with speed-up,
  drag to scrub, tap to type, arrow keys), odometer digits, feel faces
  (Easy/Good/Hard/Max → `entry.feel` 1–4), tags + note, set pips, floating
  text, rest timer (pixel segment bar, ±15 s, "Go!" chime).
- **Flow A** `js/flows/weighted.js`: values start from the last set (session
  first, then history), "↺ same as last time", LOG SET → sound, subtle
  haptic, confetti, "+N kg moved", pip pop, Pip swings the logged reps (max 3)
  then cheers → rest view (Next set / Other exercise / Finish workout).
  Kettlebell step is 4 kg (others 1 kg); `ex.kgStep` overrides it (add to the
  exercise editor later).
- Entries gained optional `feel`, `tags`, `session`, `t` (timestamp).
  **Classic mode now defaults to off.**

### Session 2 – done
- **Flow B** `js/flows/bodyweight.js`: a big tap pad (counts on pointer-down,
  rising-pitch blip, subtle tap haptic, Pip does one rep per tap, queued when
  tapping fast). Ghost "last time N" with a progress bar; reaching it pops
  "matched! ✓", one more "beat it! +1". −1, "↺ N like last time",
  "+ add weight" chip that opens a kg stepper, L/R side toggle for one-sided
  exercises. Logs through the shared `UI.flow` scaffold (also used by Flow A
  now: pips, scene, reward, rest view).
- **Animations:** push-up and ab-wheel rollout on the side rig (geometry
  helpers `plank()`, `kneel()` keep the body line and planted hands/knees),
  pull-up on the front rig with a bar (`hang()`), and a generic **squat**
  (front view, feet planted with leg IK, knees out) for any other bodyweight
  exercise.
- **Streak + reminders** (section 4d): `js/streak.js`, `js/remind.js`,
  service worker `periodicsync` + `notificationclick`, monochrome
  notification badge `icons/badge-96.png`. Finish panel shows the streak.
- Tested: streak rules (4 vs 5 reps, 29 vs 30 s, one vs two rest days),
  reminder decisions fired through DevTools (off, trained yesterday, due,
  same-day repeat, long break, never trained, outside hours), tap flow on a
  Pixel 7 viewport in light and dark mode, PWA still installable and offline.

### Session 3 – done
- **Flow C** `js/flows/timed.js`: giant START / STOP (counts on pointer-down),
  big m:ss.hh clock, ghost "last time" per side with a bar and a "matched!"
  pop, a quiet blip every 10 s. One-sided exercises time each hand
  separately: the hand buttons show both times, **⇄ switch hands** hands over
  without stopping, and after one hand the button offers "START RIGHT HAND".
  After stopping: −5 s / +5 s / reset. **Countdown mode** from the exercise's
  set time stops itself with a chime. kg stepper ("Bell (one hand)"),
  optional distance (5 m steps). The screen stays awake while timing
  (Wake Lock). Streak nudge counts the 30 s live.
- **Animations:** one-handed suitcase carry (front view): bell beside the
  shin, 3.5° counter-lean away from it, free arm out for balance, alternating
  steps with the planted foot held by IK, bell size follows the kg; the bell
  switches hands with the side. A pixel floor rolls toward you while walking.
  Unweighted timed exercises get a plank hold.
- The default **Farmer walks** exercise is now one-handed (`uni`); existing
  installs are switched once (`settings.migFarmerUni`).
- Fix: the history table scrolls inside its card, so a wide row no longer
  makes the whole page zoom out on phones.
- Tested: left/right timing and hand-over, ±5 s, logging (`secL`, `secR`,
  `weight`), countdown auto-stop at exactly the set time, plank flow, light
  and dark, no console errors.

### Session 4 – done
- **Renamed to SPORTON** (title, header, manifest, file names). Storage keys,
  the reminder cache and the GitHub repo keep the old `iron-log` names so saved
  data and the URL keep working.
- `js/coach.js`: line bank for Pip (11 moments × gentle/steady/up), 38 form
  tips (kettlebell, push-up, pull-up, ab wheel, farmer walk, squat, plank,
  curl, rest), no-repeat picking per session, mood-band finish lines, the
  repeated-low help card (general text, no specific helpline yet).
- **Mood modes in the app:** check-in reply under the 1–10 picker; gentle
  picker bubble; gentle days hide targets ("no targets today"), add 30 s rest
  ("take all the time you need"), lower the volume and confetti, and only the
  first set gets the full party; up days get livelier copy, slightly more
  confetti and sound. "Max" on a gentle day or two "Max" sets in a row: Pip
  suggests finishing and **Finish workout** moves to the top.
- **Rest-time coach:** a speech bubble under Pip with a typewriter effect and
  voice blips. Beat 1 reacts to the set (first set / beat last time / wrap-up),
  beat 2 is a form tip where Pip pauses on the key frame and a sparkle marks
  the body part (tap the bubble for another tip), beat 3 in the last 10 s gets
  you ready. Between beats Pip does slow shadow reps (60 % speed) and breathes.
- Engine: `mascot.speed`, `mascot.freeze` (pause on a phase), `mascot.spot()`
  (where a body part is). `Juice.level(mode)` sets volume and confetti.
- Settings → Coach: **Form tips during rest**, **Pip's voice**.
- `tests/coach.test.js` (run with `node tests/coach.test.js`): every moment ×
  mode has lines, gentle lines avoid "only / just / even / at least / !!!" and
  never mention the set size, every tip has a body part and pause point.
- Tested: a check-in-2 session (reply, gentle bubble, no ghost, 3 reps count
  for the streak, wrap-up after "Max", 2:00 rest, tip, finish lead, help card)
  and a check-in-8 session (up copy, tip demo with sparkle, tap for next tip).

### Sessions 5 + 6 – done
- **The cast** (`js/pixel.js`): Juno (crop top, headband, ponytail that swings
  on a spring), Miso (orange cat, striped tail, paws), Bjørn (horned helmet,
  ginger beard with a braid). Same skeleton as Pip, so every exercise
  animation works for all four. Each has a voice (pitch + wave shape) for the
  speech blips.
- **Line banks** for Juno, Miso and Bjørn for all 14 moments × 3 moods
  (`js/coach.js`), plus the new moments `hello`, `goalHit` and `upgrade` for Pip.
  Bjørn swears at the weight and the day, never at you; on gentle days he's
  quieter and the odd swear is warm ("Heavy fucking day to show up on."). The
  **Viking swears** switch (Settings → Coach, only shown with Bjørn) turns
  "FUCK" into "F#%K".
- **Picker:** four animated cards on the first-launch screen and in Settings.
  Picking one makes them wave and say hello, and every mascot in the app
  (hero, picker, check-in, feel faces) switches. Labels and reminder
  notifications use the coach's name.
- **Upgrade goals** (`js/goals.js`): types "reps in one workout", "reps in one
  set", "sets × reps", "time in one workout", "time in one set"; defaults per
  exercise (swings 50 at 16 → 20 kg, farmer walk 4:00, push-ups 3×15 → +5 kg,
  pull-ups 3×8 → +2.5 kg, ab wheel 3×10 → standing rollouts). Only sets at the
  goal weight or heavier count; for one-sided exercises the weaker side counts.
- **Goal bar** between the mascot and the entry: "🎯 25 / 50 reps at 16 kg →
  20 kg · ✓ 1 of 2", live while tapping reps or running the timer, hidden on
  gentle days (gentle workouts don't count as hits, so there's no pressure).
  Tap it to open the goal sheet (what counts, target, at/unlocks kg or a named
  next step, unlock after 2 workouts or once, remove).
- **Unlock:** the coach's `goalHit` line after the first hit; on the last
  hit an "UPGRADE UNLOCKED" card (small bell → big bell, the coach's
  `upgrade` line, confetti, fanfare), after the streak popup if both happen.
  The next workout starts at the new weight with a "↺ back to 16 kg" chip
  (stepping back is free and re-targets the goal).
- Exercise editor: **Weight step (kg)** (`kgStep`, blank = auto).
- Tested (light and dark): pick Bjørn on first launch, swear switch, goal
  set → 50 swings in workout 1 (hit 1) → workout 2 (unlock popup) → workout 3
  starts at 20 kg → back to 16 kg; push-up and farmer-walk goal bars update
  live; all four mascots in a flow; offline and the v8 cache; regression run
  of the session 4 test.

### Session 7 – done
- Answers: mood chart lives in a new **Stats** sheet; the session card comes
  **after** the before/after result; records for heaviest weight, most reps in
  a set (at that weight or more), longest set, best set (kg × reps), biggest
  workout per exercise (reps, kg, time) and most reps in one workout; the help
  card only acknowledges ("You've been feeling low for a while. I see that.").
- `js/motivation.js` (`Motiv`): records are computed from history, so nothing
  extra is stored. The first time you do an exercise is never a "record".
- **Trophy:** a record set gets a small pixel trophy dropping into the scene
  ("New record · most reps: 17"), a fanfare, screen shake if switched on (not
  on gentle days) and the coach's `pr` line in the rest bubble.
- **Session card** (after "Continue →" on the result, or straight after
  "Skip"): what you did per exercise, week pips, streak, lifetime total
  counting up with a comparison ("4,160 kg ≈ 2.8 × a car"), new records, new
  stickers dropping in, the coach's sign-off line, **Nice!**.
- **Try a bit more?** On the card, when an exercise has no upgrade goal and
  felt easy/good at the same numbers in two workouts in a row: "Try 22 reps
  next time? [Sure] [Not yet]". Never on gentle days, one per workout, "not
  yet" stays quiet for a week. "Sure" makes the next workout start at 22 reps
  (Flow A) or shows "try 22" / "try 1:10" as the ghost (Flows B and C).
- **Stickers** (18): first/10/25/50/100 workouts, early bird, night owl,
  weekend warrior, rough-day lifter, mood booster, welcome back, note taker,
  variety pack, goal week, 7- and 30-day streak, record breaker, level up.
  Saved in `settings.stickers`, never taken away; the book shows the ones you
  have and how many are left to discover.
- **Stats sheet** (header → Stats): totals tiles (workouts, days, kg, reps,
  time, distance, each with a comparison), the average mood change overall
  and per mood band, a before/after dot chart of the last 14 check-ins
  (amber = before, blue = after, colours checked for colour blindness in light
  and dark; tap a column for the numbers; "Show as table"), personal records
  per exercise, sticker book.
- **Comeback welcome:** after 7+ days away, the check-in screen opens with the
  coach's `comeback` line. New coach moments `pr`, `comeback` and `card` for
  all four coaches (17 moments now).
- Service worker v9. Tested light and dark: comeback, record trophy, card with
  records, stickers and suggestion, "Sure" → next workout starts at 22 reps,
  Stats sheet with chart tooltip and records; session 4–6 tests still pass.

### App icon – pixel kettlebell
- New app icon: a 16×16 pixel kettlebell (iron grey, shaded, black outline)
  on SPORTON blue with a small pixel shadow. Drawn on a 24-pixel grid so it
  stays crisp: `icon.svg` (pixel rects), `icon-192.png`, `icon-512.png`
  (maskable safe zone checked) and `apple-touch-icon.png` at whole-pixel
  scales. Service worker v10.

### Pixel main page, classic mode, backup reminder
- **Classic mode now hides all the old parts:** the log form and timers, the
  old Progress chart, the History table. The Data card moved to
  **Settings → Your data** (export/restore JSON, CSV, clear, bodyweight).
- **Pixel main page** (`js/home.js`) under the + button:
  - **Progress:** exercise chips with pixel icons, a metric toggle per
    exercise type (kg moved / reps / heaviest; reps / best set / added kg;
    time / longest set / heaviest / distance), last workout, best and change
    since the first bar, and pixel bars (one per workout, last 12, in the
    exercise colour, stepped grow animation). Tap a bar for date, value and
    set count.
  - **Recent workouts:** date, exercise dots, set count and mood before →
    after; tap to see every set (with notes) and delete a wrong one.
- **Backup reminder:** a pixel banner when you have sets that aren't backed
  up and the last backup (or your first set) is 30+ days old. "Back up now"
  downloads the JSON and remembers the date; "Later" waits a week. Settings
  shows when the last backup was. Service worker v11.

### Pixel line graph
- The Progress card on the main page has a **Line / Bars** switch (line is
  the default). The line graph is real pixel art: drawn on a canvas at half
  resolution (1 art pixel = 2 screen pixels) with a 2-pixel line in the
  exercise colour, a dithered checkerboard fill, square dots (the last one
  hollow), a gold star on the best workout and a dashed gold **record line**
  that steps up at every new best. It shows the last 30 workouts (bars: 12),
  reveals left to right in pixel steps, and you can tap or drag to inspect
  any workout (dotted crosshair + tooltip). Service worker v12.
- Roadmap for the next sessions written in section 8c.

### Interactive coaches
- Answers: tap the coach on the **main page and in the exercise picker** only
  (never mid-set); all four kinds of lines; idle moves now and then; the
  proposed signature moves.
- **Signature moves** (`Pixel.MOVES`, new clips in `js/pixel.js`):
  Pip: jumping jacks, a backflip (tuck pose + the canvas spins), happy bounce,
  dizzy wobble. Juno: overhead side stretch, ponytail flip with hands on hips
  and a wink, "the look". Miso: big stretch with a yawn, paw lick, curled-up
  nap with floating Zzz, hiss. Bjørn: double-biceps flex, chest pound, a drink
  from his horn and a golden "SKÅL!". New faces: sleep, wink, annoyed. Arms
  can now be drawn in front of the head (`armFront`) for paw-to-mouth moves.
- **Chatter** (`js/chatter.js`, 168 lines): per coach ~11 personality lines,
  8 tips/facts in their voice, context lines from your real data (streak,
  days since last workout, heaviest lift, lifetime kg with a comparison, the
  week, morning/evening/night, last mood) and three poke stages: tap fast
  4 / 7 / 10 times and Pip gets dizzy, Juno gives you the look, Miso hisses,
  Bjørn gets louder. No repeats until a list is used up; Bjørn's swearing
  follows the "Viking swears" switch.
- **Idle life:** every 12–22 s the coach on screen does a signature move on
  their own (only when visible, the app is in front and "Idle animations" is
  on). The main-page bubble hides itself after 7 s.
- `tests/chatter.test.js`: every coach has every kind of line, no unknown
  placeholders, only Bjørn swears. Service worker v13.


### Week grid
- Answers: weeks as rows of pips, each row doubling as a progress bar for the
  weekly goal (1 of 2 days = half full); earlier weeks above so a streak is
  visible; one big celebration the first time a week is cleared, calm after.
- **`js/weekgrid.js`** replaces the small pips under the + button. One row per
  week (Mon–Sun), newest at the bottom, from your first workout on; the last
  5 rows show, "Earlier weeks" opens up to 26. Pips take the colour of that
  day's main exercise. Days beyond the goal get a gold "bonus" ring with a
  twinkle. Today is a dashed square, future days faint dots.
- **The bar:** this week is a blue barber-pole stripe that rolls; a cleared
  week turns gold with a pixel trophy and a shine that sweeps across now and
  then (staggered per row); a missed week stays a quiet grey (never red).
  Gold weeks in a row hang together with chain links. Footer: "N weeks in a
  row" + the goal.
- **Celebration (once per week, `settings.weekCleared`)**: only on the main
  page, after the dialog closes. The bar charges up in pixel steps, flashes
  white, turns gold, the trophy pops in, gold confetti from the end of the
  bar, "WEEK CLEARED!", the coach cheers and says their week line.
- The session card shows a one-row version of this week. Animations stop
  with "Idle animations" off or reduced motion. Service worker v14.
- **Animations (round 2):** the grid remembers what you last saw and animates
  only what is new. Opening the app: rows slide in top to bottom, bars fill
  in steps, pips and trophies pop. A new training day: the pip drops into its
  slot with a squash and a puff of dust in its colour, then the bar steps
  forward with a rising blip per step. Week cleared: 8 charge steps on a
  rising scale → white flash → gold, trophy pops, confetti, "WEEK CLEARED!",
  the coach cheers → the chain link to last week snaps shut with a clink →
  the "weeks in a row" number counts up. While the log dialog is open nothing
  plays; it all happens once you are back on the main page. Service worker v15.

### Set log (kettlebell swings)
- Answers: a grid with the date in the first column and the set number on
  top, so you see WHEN you did HOW MANY reps at HOW MANY kg. Kettlebell
  swings only for now; other exercises later.
- **`js/setlog.js`**, a card on the main page under Progress. Newest workout
  on top (what you'll beat next is what you did last). Each set is a tile
  with the reps (big) and the kg (small): the weight can change mid-workout,
  so it lives on every set. Colour = weight: one shade per bell, deeper =
  heavier, so a switch to a heavier bell shows at a glance (legend lists the
  bells you used). ▲ = more than the same set last time (same or more weight),
  ★ = best set ever (most kg × reps). Right column: total reps + kg moved.
  Tap a tile: "set 3 · 17 reps × 20 kg = 340 kg · last time 20 × 16 kg · +4 kg
  · -3 reps". 5 workouts, "Earlier" adds 5 more. More than 5 sets → the grid
  scrolls sideways with the date column fixed.
- Design rules used: rows spaced further apart than columns (proximity
  groups a workout), one row height, no zebra stripes, tabular figures,
  totals right-aligned, colour encodes one thing (weight); the strongest visual
  weight on today (blue marker + label) and the best set (gold).
- Motion: rows step in on opening the app, tiles pop left to right; a new set
  pops into today's row; beating last time adds a chime and a few sparks.
  Service worker v17.

### Flow fixes: "Log set" always in reach, play / pause for timed sets
- Found: on farmer walks the "Log set" button sat ~250 px below the screen
  (under bell, distance, feel and notes), and after stopping the timer the
  big button said "CONTINUE", which looked like "next set" but restarted the
  clock. Push ups / pull ups / ab wheel had "Log set" just below the fold too.
- **All flows:** "Log set ✓" is pinned to the bottom of the screen
  (`.fl-logbar`, sticky, fades the content behind it).
- **Timed flow:** the big button is a clear play / pause: "▶ START" →
  "❚❚ PAUSE" (red) → "▶ RESUME" (calm white, smaller). One-handed: after the
  first hand "▶ START RIGHT HAND". Once there is time to log (and both hands
  are done), the pinned button reads "Log set ✓ · next set" and glows softly.
  Service worker v18.
- **Bodyweight pad:** tap = 1 rep, hold = +5 (the tap counts 1, after ~0.5 s it
  tops up to 5, then +5 every 0.4 s while held) and a "+5" chip next to "−1".
  "Matched" / "beat it" floaters fire when a jump crosses last time's count.
  (Checked: the rest screen has no weight setting; the next set already
  starts at the weight just used, so nothing to fix there.) Service worker v19.

### Muscles & balance
- Research (coaching guides + shoulder studies): a balanced program covers six
  movement patterns: push, pull, squat (knee-dominant legs), hinge (hips /
  back of the legs), core, carry, and pulls at least as much as it pushes
  (push / pull imbalance is a suspected cause of shoulder trouble; the
  evidence is mostly descriptive, so the app nudges, it never warns).
- **`js/muscles.js`**: each exercise maps (by name, then icon) to a pattern
  and its muscles (main / helps). Defaults: swings = hinge, push ups = push,
  pull ups = pull, farmer walks = carry, ab wheel = core. Unknown exercises
  say "I don't know this exercise's muscles yet".
- **Rest screen:** a pixel body map (front + back) lights up the muscles this
  exercise works (deep orange = main, light = helps) with the list and the
  pattern tag; "⚖ Next for balance: Pull ups" when another pattern is due.
  "Next set" is pinned to the bottom so the map fits above it.
- **Main page "Balance" card:** body map of the last 14 days (more sets =
  deeper), the six patterns with "2d ago" / "12d ago" / "not yet" / "no
  exercise", one suggestion with a "Log …" button: the pattern you have an
  exercise for but haven't done in 7+ days (longest gap first), else a
  push / pull check (pulled < 2/3 of pushed sets). Otherwise "Nicely
  balanced".
- **Picker:** the due exercise gets a "⚖ due" badge; the coach bubble mentions
  it now and then.
- **What to add (never more than one):** the first pattern with no exercise.
  For the default set that's **goblet squats** (uses the kettlebell you have),
  with "+ Add goblet squats"; then "your exercises cover all 6 patterns, no
  new ones needed". Goblet squats get the kettlebell icon and a squat
  animation. Service worker v20.

### Progress log: researched muscles, anatomical map, zoom view
- **No guessing.** The six built-in exercises carry a `kind` (kb_swing,
  pushup, pullup, farmer_uni, abwheel, goblet_squat) with muscle data from
  EMG research (sources in `js/muscles.js`, shown in the app). Your own
  exercises only get a map when you tick their muscles in the exercise
  editor (tap once = helps, twice = main, plus a movement pattern).
- **Goblet squats are built in** for everyone. Old saves get kinds by id; an
  existing "Goblet squats" becomes the built-in one; otherwise it's added once
  (`settings.gobletAdded`), and stays gone if you delete it.
- **Anatomical pixel body:** 34 named muscles drawn from polygons in a
  48 × 100 space (left half mirrored), seams between muscles, six-pack and
  calf-head lines, deep muscles (internal oblique, rhomboids, quadratus
  lumborum) shown dotted when picked. Rasterised at any scale.
- **Balance card:** chips for "Last 14 days" or one exercise (main / helps,
  the exercise's pattern outlined, the research note and links). Tap the body
  to zoom.
- **Zoom view:** six body parts (tabs), bigger pixel view; tap a muscle or the
  list for its anatomical name, plain name, what it does, which of your
  exercises train it (main / helps), sets in the last 14 days, a coach tip and
  the research. The selected muscle blinks.
- **Coach advice:** rewritten form tips per exercise from the research (glute
  squeeze at the top of the swing, push-up plus for the serratus, grip and
  scapula cues for pull-ups, anti-lean for one-arm carries, etc.). Shown
  during rest, in the zoom view, and as a setup cue when you pick an exercise
  (before the first set). Service worker v21.

### Progress log: figure proportions, Balance card layout
- **Body figure redrawn to the 8-heads canon:** chin 13, nipples 25.5, navel 38,
  crotch 52, knee 73, ankle 93 (of 100); shoulders ~2.4 head-heights; elbows
  at the waist, wrists at the crotch, fingertips mid-thigh. Arms widened (upper
  arm ~5 units). A silhouette layer under the muscles means no holes.
- **Balance card:** the exercises are a vertical list next to the figure (name,
  movement pattern, last done, "due" badge), so all fit on screen with the
  body. Tap a row for that exercise's muscles, tap again for the 14 days.
- **Bottom of the card:** a "Next for balance" panel (exercise icon, name,
  why it matters, Log button) and a 6-square coverage meter ("6 of 6 movement
  patterns covered"). One-exercise view: Main / Helps rows of tappable muscles,
  the research note and sources.
- **Also:** Pip holds the kettlebell at the chest during goblet squats; Recent
  workouts show the start time when two workouts share a day. Service worker v22.

### Progress log: recovery & soreness advice
- New coach tips (`TIPS.recovery`, plus a reps-in-reserve tip in `TIPS.rest`):
  training with DOMS, pain vs. soreness, going lighter, the repeated bout
  effect, a rhabdomyolysis warning, active recovery (easy walk / bike /
  swim at chatting pace), sleep, and signs of overreaching (weaker for a
  week+, poor sleep, irritable, always tired, mood after workouts trending
  down). Shown during rest. Tag a set "sore" and a soreness tip comes first
  (after ~3 s); a "sore" tag in the last 3 days gives a soreness cue when you
  pick your next exercise. The doctor warning is never the first or pick-time
  tip. Service worker v23.

### Progress log: weekly streak, pain log
- **Streak is weekly now** (`js/streak.js`): a week counts when you train on
  as many days as your weekly goal (a day = 5 reps / 30 s, any set on a rough
  day). Rest days never break it. Statuses: done / on / due (every day left is
  needed) / missed (this week can't make it: "a new one starts Monday") /
  broken. The week grid uses the same day rule. Stickers: 4-week and 12-week
  streak (same ids). Reminders: "your N-week streak needs you today" only
  when the streak is at stake; otherwise after 3+ days without training.
- **Pain log** (`js/pain.js`): a "🩹 Pain?" button in every exercise scene.
  Where + how it feels + note → "Stop <exercise> for today" (back to the
  picker; other exercises are fine). Same day: picking it again shows "This
  hurt earlier today, better skip it". Next time: a card with a 2-minute
  warm-up timer and how to warm up, weighted exercises start one step
  lighter. The warning ends after a finished workout with that exercise
  without new pain, or "It's fine now". Pain shows in Recent workouts.
  `state.injuries`. Service worker v25.

## Step: Android app (Capacitor)

- **Where:** `app/` (Capacitor 9). `scripts/build-www.js` copies the site into
  `app/www`, adds `capacitor.js` and writes `build.json` (web build number).
  `scripts/icons.py` draws the launcher icons and splash from `icons/icon.svg`.
  `native-version.txt` = APK versionCode: bump it when Java code, plugins or
  permissions change (the app then asks for a reinstall).
- **CI:** `.github/workflows/android.yml` on every push to the branch: builds
  a signed release APK and publishes `sporton.apk`, `update-N.zip` and
  `update.json` on the `app-latest` release. Signing: secrets
  `SPORTON_KEYSTORE_B64` + `SPORTON_KEY_PASS` (required in CI; the key is never in
  the repo). Local builds without them use the debug key.
- **Self-update:** `@capgo/capacitor-updater` in manual mode, all Capgo cloud
  URLs off. The app reads `update.json` (native HTTP, no CORS), downloads a
  newer zip and applies it the next time it opens; `notifyAppReady()` keeps
  it, a bundle that fails to start is rolled back. If `native` in update.json
  is higher than the installed APK, Settings links to the new APK.
- **`js/native.js`** (no-op in the browser, `Native.on` false):
  reminders via `@capacitor/local-notifications` (`Reminders.plan()`: the
  next 8 days at the reminder time, streak-at-stake days always, "misses you"
  after 3+ days at most every 2 days; re-planned on every save and resume);
  rest timer (`UI.rest(sec, onDone, {title, body, next})` → lock-screen
  countdown + exact alarm, "Next set" action calls `next`); safe copy of the
  data in app storage (restored when the WebView storage is empty, checked
  before app.js saves anything); widget picture (canvas → PNG → native);
  export to Documents/SPORTON + share sheet; Settings section with version,
  notification / exact alarm / battery checks with Fix buttons, update check,
  reminder time.
- **Native code** (`app/android/app/src/main/java/nl/kaasgezicht/sporton/`):
  `SportonPlugin` (restStart/restStop/widget/status/openSettings, event
  `restAction`), `RestTimer` (chronometer notification + AlarmManager exact
  alarm → "Rest over" with sound/vibration, skipped when the app is on
  screen), `SportonWidget` (4×2 AppWidget showing the PNG). Permissions:
  POST_NOTIFICATIONS, USE_EXACT_ALARM, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS.
- Backups now include injuries. Service worker v26 (native.js cached).

## Step: Week view (Progress card default)

- `Home.renderWeek` (js/home.js): Progress card has a Week | Charts toggle
  (`settings.homeView`, week is the default). Monday–Sunday, ‹ › between
  weeks (back to the first logged week). Per training day every exercise
  with totals (sets · reps or time · metres · kg moved) and the sets in
  order, grouped by weight ("8 kg × 16, 20 → 20 kg × 15, 20"; L/R shown as
  a/b). Tap an exercise: each set with feel, tags and note. Rest days are
  one thin line; a week total sits at the bottom. Service worker v27.

## Step: Today's advice (day after training)

- `js/plan.js` (`Plan`): only when there are sets from yesterday, a card on
  top of the picker: the best two exercises for today, why, what to leave
  and for how long, the order, and "Start with …". Model: muscle profile →
  regions (hips, front thighs, hamstrings, lower back: 72 h; chest/triceps,
  back/biceps, grip, abs, traps, calves: 48 h; Sousa 2024, ACSM). Fatigue
  fades linearly, 1–2 sets count as a lighter dose, a "sore" tag adds, a pain
  log excludes. Ready = worst main region < .75 (helpers half). All pairs
  scored: no shared main region or pattern, penalty when both tax grip or
  lower back, longest-not-done first; order hinge → squat → pull → push →
  core → carry (NSCA). Checked for all 21 "yesterday" cases.
- `state.advice` [{date, t, pick, avoid}] (first advice of the day), in the
  backup, so a later review can compare advice with what was logged.

## Step: Farmer walks: pause between hands, per-hand goal

- `js/flows/timed.js`: one-handed timed sets: stopping the first hand starts
  a rest (`ex.sidePause`, else half the rest between sets: 60 s for farmer
  walks; ±15 s, lock-screen countdown in the app), then "▶ START RIGHT HAND"
  (tapping it ends the rest early). The rest sits below the button, so
  nothing shifts under the thumb (that shift used to land the tap on
  "switch hands").
- `js/goals.js`: "time in one set" for one-handed exercises is per hand:
  the bar shows "L 1:30 ✓ · R 0:45 / 1:30 each", fills half per hand and is
  reached when both hands make it in one set (it used to show the weaker
  hand only, so 0:00 until the second hand). Service worker v30.
