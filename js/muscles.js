"use strict";
/* =======================================================
   MUSCLES & BALANCE
   No guessing: the six built-in exercises carry a "kind" with
   researched muscle data (EMG studies, sources below). Your own
   exercises only get a muscle map when you tick their muscles
   in the exercise editor.
   - KINDS: per exercise, main (2) and helping (1) muscles + pattern
   - MUSCLES: anatomical names, plain names, what each one does
   - an anatomical pixel body (front + back), drawn from polygons
     at any scale: small on the rest screen, zoomed per body part
   - Balance card: 14-day map, six movement patterns, tap an
     exercise to see its muscles, tap the body to zoom in
   ======================================================= */
const Muscles = (() => {
  /* ---------- the muscles (z = zoom group) ---------- */
  const MUSCLES = {
    pecMajor:     {n:"Pectoralis major", p:"Chest", z:"chest", does:"Pushes your arms forward and brings them across your body."},
    antDelt:      {n:"Anterior deltoid", p:"Front of the shoulder", z:"chest", does:"Lifts your arm forward. Works with the chest in every push."},
    serratus:     {n:"Serratus anterior", p:"Side of the ribs (\"boxer muscle\")", z:"chest", does:"Pulls your shoulder blade forward around the ribs and keeps it flat against your back. Weak serratus = shoulder blades that stick out."},
    bicepsBrachii:{n:"Biceps brachii", p:"Biceps", z:"arms", does:"Bends the elbow and turns your palm up."},
    brachialis:   {n:"Brachialis", p:"Under the biceps", z:"arms", does:"The strongest elbow bender, whatever your grip."},
    brachiorad:   {n:"Brachioradialis", p:"Top of the forearm", z:"arms", does:"Bends the elbow, strongest with a thumbs-up or overhand grip."},
    forearmFlex:  {n:"Forearm flexors", p:"Grip (inside of the forearm)", z:"arms", does:"Close your hand and hold on: flexor digitorum and the wrist flexors make your grip."},
    forearmExt:   {n:"Forearm extensors", p:"Back of the forearm", z:"arms", does:"Open the hand and lock the wrist straight while you grip."},
    triceps:      {n:"Triceps brachii", p:"Back of the upper arm", z:"arms", does:"Straightens the elbow. Its long head also pulls the arm down and back."},
    rectusAb:     {n:"Rectus abdominis", p:"Six-pack", z:"core", does:"Bends the spine forward, and (more useful) stops your lower back from arching or sagging."},
    extObl:       {n:"External oblique", p:"Side abs", z:"core", does:"Twists and side-bends the trunk, and resists being pulled sideways or twisted."},
    intObl:       {n:"Internal oblique", p:"Deep side abs", z:"core", deep:true, under:"extObl", does:"Works with the external oblique of the other side to twist and to brace your trunk."},
    upperTrap:    {n:"Trapezius, upper part", p:"Traps", z:"upper", does:"Lifts and holds up the shoulders: the muscle that stops a heavy bag pulling your arm down."},
    midTrap:      {n:"Trapezius, middle & lower part", p:"Mid back", z:"upper", does:"Pulls your shoulder blades together and down. Key for healthy shoulders."},
    rhomboids:    {n:"Rhomboid major & minor", p:"Between the shoulder blades", z:"upper", deep:true, under:"midTrap", does:"Squeeze your shoulder blades together, under the trapezius."},
    postDelt:     {n:"Posterior deltoid", p:"Rear of the shoulder", z:"upper", does:"Moves the arm back and out. Often undertrained next to the front shoulder."},
    infraspinatus:{n:"Infraspinatus & teres minor", p:"Rotator cuff (back of the shoulder blade)", z:"upper", does:"Turn the arm outward and keep the ball of the shoulder centred in its socket."},
    teresMajor:   {n:"Teres major", p:"\"The lat's little helper\"", z:"upper", does:"Pulls the arm down and back together with the lats."},
    lats:         {n:"Latissimus dorsi", p:"Lats", z:"upper", does:"Pulls your arms down and back: the main pull-up muscle and the V-shape of the back. Also stiffens the lower back."},
    erectors:     {n:"Erector spinae", p:"Lower back (along the spine)", z:"lower", does:"Hold your spine straight and lift the trunk back up out of a hinge."},
    ql:           {n:"Quadratus lumborum", p:"Deep lower back (side)", z:"lower", deep:true, under:"erectors", does:"Hitches the hip and stops your trunk tipping sideways. Works hard in one-arm carries."},
    gluteMax:     {n:"Gluteus maximus", p:"Glutes", z:"lower", does:"Drives the hips forward (hip extension): the engine of swings, squats and stairs."},
    gluteMed:     {n:"Gluteus medius", p:"Side glutes", z:"lower", does:"Keeps your pelvis level when you stand on one leg, walk or carry on one side."},
    rectusFem:    {n:"Rectus femoris", p:"Front of the thigh (middle)", z:"legs", does:"Straightens the knee and lifts the thigh. Crosses hip and knee, so it works less in squats than the other quads."},
    vastusLat:    {n:"Vastus lateralis", p:"Outer quad", z:"legs", does:"The biggest quad: straightens the knee."},
    vastusMed:    {n:"Vastus medialis", p:"Inner quad (\"teardrop\")", z:"legs", does:"Straightens the knee and guides the kneecap."},
    adductors:    {n:"Adductor magnus & longus", p:"Inner thigh", z:"legs", does:"Pull the legs together and help you rise out of a deep squat."},
    bicepsFem:    {n:"Biceps femoris", p:"Outer hamstring", z:"legs", does:"Extends the hip and bends the knee. One of the first muscles to fire in a swing."},
    semiT:        {n:"Semitendinosus & semimembranosus", p:"Inner hamstrings", z:"legs", does:"Extend the hip and bend the knee, like the biceps femoris."},
    gastroc:      {n:"Gastrocnemius", p:"Calf", z:"legs", does:"Points the foot and pushes you off the ground. Two heads: inner and outer.", none:"None of your exercises train it much. Walking and stairs keep it going; calf raises would add more."},
    soleus:       {n:"Soleus", p:"Lower calf", z:"legs", does:"Steadies the ankle while you stand, walk and carry."},
    tibialis:     {n:"Tibialis anterior", p:"Front of the shin", z:"legs", does:"Lifts your toes. Walking keeps it busy.", none:"None of your exercises train it, and that's fine: walking does."},
  };
  const ZONES = {
    chest:{name:"Chest & shoulders", views:{front:[6,10,42,35]}},
    arms: {name:"Arms",              views:{front:[5,15,16,61], back:[5,15,16,61]}},
    core: {name:"Core",              views:{front:[12,26,36,54]}},
    upper:{name:"Upper back",        views:{back:[6,9,42,40]}},
    lower:{name:"Lower back & glutes", views:{back:[11,30,37,60]}},
    legs: {name:"Legs",              views:{front:[13,48,35,100], back:[13,48,35,100]}},
  };
  const PATTERNS = {
    push:  {name:"Push",  hint:"chest, shoulders, triceps", why:"Pushing trains your chest, front shoulders and triceps."},
    pull:  {name:"Pull",  hint:"back, biceps, rear shoulders", why:"Pulling balances all the pushing: a strong back, biceps and rear shoulders keep your shoulders healthy."},
    squat: {name:"Squat", hint:"quads, glutes", why:"Squats train your quads, which swings and carries barely touch."},
    hinge: {name:"Hinge", hint:"glutes, hamstrings, lower back", why:"Hinging trains the back of your body: glutes, hamstrings and lower back."},
    core:  {name:"Core",  hint:"abs, obliques", why:"A strong middle protects your back in everything else."},
    carry: {name:"Carry", hint:"grip, traps, trunk stability", why:"Carrying builds grip and a trunk that doesn't tip over."},
  };

  /* ---------- the six built-in exercises: researched ---------- */
  const KINDS = {
    kb_swing:{name:"Kettlebell swing", pattern:"hinge",
      m:{gluteMax:2, bicepsFem:2, semiT:2, erectors:2, gluteMed:1, rectusAb:1, extObl:1, lats:1, forearmFlex:1, vastusLat:1},
      note:"Glutes reach about 75% of their max effort and the hamstrings fire first. With one hand, the lower back on the other side works 14 to 25% harder.",
      src:[["Van Gelder et al. 2015, swing EMG","https://pmc.ncbi.nlm.nih.gov/articles/PMC4637916/"],["One- vs two-arm swing EMG, 2024","https://pubmed.ncbi.nlm.nih.gov/39564447/"]]},
    pushup:{name:"Push-up", pattern:"push",
      m:{pecMajor:2, triceps:2, antDelt:2, serratus:1, rectusAb:1, extObl:1},
      note:"Chest, triceps and front shoulder do the pushing. The serratus works hardest when you push a bit further at the top (push-up plus). Hands closer = more triceps.",
      src:[["Push-up variations & serratus EMG, 2015","https://pubmed.ncbi.nlm.nih.gov/26488636/"],["Push-up EMG review","https://pmc.ncbi.nlm.nih.gov/articles/PMC4732391/"]]},
    pullup:{name:"Pull-up", pattern:"pull",
      m:{lats:2, bicepsBrachii:2, infraspinatus:2, midTrap:1, rhomboids:1, teresMajor:1, postDelt:1, brachialis:1, brachiorad:1, forearmFlex:1, rectusAb:1},
      note:"Lats work above 100% of a max test contraction, biceps about 80 to 95%, the rotator cuff about 75%. Overhand grip uses more lower trapezius; a chin-up (palms toward you) more biceps and chest.",
      src:[["Youdas et al. 2010, pull-up vs chin-up EMG","https://pubmed.ncbi.nlm.nih.gov/21068680/"]]},
    farmer_uni:{name:"One-arm farmer walk", pattern:"carry",
      m:{forearmFlex:2, extObl:2, ql:2, upperTrap:2, intObl:1, erectors:1, gluteMed:1, rectusAb:1, forearmExt:1, soleus:1},
      note:"Carrying on one side turns it into a side plank on your feet: obliques and quadratus lumborum on both sides stiffen the trunk, and walking works the back muscles more than standing still.",
      src:[["Unilateral carry vs hold EMG, 2024","https://pubmed.ncbi.nlm.nih.gov/38665162/"],["McGill et al. 2009, strongman carries","https://pubmed.ncbi.nlm.nih.gov/19528856/"]]},
    abwheel:{name:"Ab wheel roll-out", pattern:"core",
      m:{rectusAb:2, extObl:2, intObl:2, lats:1, serratus:1, triceps:1},
      note:"Among the highest six-pack and oblique activity of all ab exercises measured, with little hip-flexor or lower-back muscle work.",
      src:[["Escamilla et al. 2010, ab exercise EMG","https://pubmed.ncbi.nlm.nih.gov/20436242/"],["Ab device EMG, 2006","https://pubmed.ncbi.nlm.nih.gov/16649890/"]]},
    goblet_squat:{name:"Goblet squat", pattern:"squat",
      m:{vastusLat:2, vastusMed:2, gluteMax:2, rectusFem:1, adductors:1, erectors:1, rectusAb:1, midTrap:1, upperTrap:1, bicepsBrachii:1, soleus:1},
      note:"Holding the bell in front makes it a quad-focused squat. Measured: the quads. Glute and inner-thigh work comes from other squat studies, so treat those as well-founded estimates.",
      src:[["Collins et al. 2021, goblet vs landmine squat","https://pubmed.ncbi.nlm.nih.gov/34341315/"]]},
  };
  /* a muscle set for an exercise: its kind, or what you ticked in the editor. Never guessed. */
  function profile(ex){
    if(!ex) return null;
    if(ex.kind && KINDS[ex.kind]) return KINDS[ex.kind];
    if(ex.muscles && Object.keys(ex.muscles).length) return {name:ex.name, pattern:ex.pattern && PATTERNS[ex.pattern] ? ex.pattern : null, m:ex.muscles, own:true};
    return null;
  }

  /* one built-in exercise per pattern, for "one to add" */
  const ADD = {
    squat:{kind:"goblet_squat", name:"Goblet squats", why:"Your quads get almost nothing yet. Goblet squats use the kettlebell you already have.", ex:{type:"reps", weight:true, color:"#E8661A", setSec:40, restSec:90}},
    pull: {kind:"pullup", name:"Pull ups", why:"Pulling balances all the pushing and keeps shoulders healthy.", ex:{type:"reps", weight:true, bw:true, color:"#C2185B", setSec:45, restSec:120}},
    push: {kind:"pushup", name:"Push ups", why:"Pushing works chest, front shoulders and triceps.", ex:{type:"reps", weight:true, bw:true, color:"#0E8F6E", setSec:45, restSec:90}},
    hinge:{kind:"kb_swing", name:"Kettlebell swings", why:"Hinging trains glutes, hamstrings and lower back: the back of your body.", ex:{type:"reps", weight:true, color:"#1F4FD8", setSec:40, restSec:60}},
    core: {kind:"abwheel", name:"Ab wheel", why:"A strong middle protects your back in everything else.", ex:{type:"reps", weight:true, bw:true, color:"#6B3FD4", setSec:40, restSec:90}},
    carry:{kind:"farmer_uni", name:"Farmer walks", why:"Carrying builds grip, traps and a trunk that doesn't tip over.", ex:{type:"weight_time", weight:true, uni:true, color:"#C77A00", setSec:60, restSec:120}},
  };
  const ORDER = ["squat","hinge","push","pull","core","carry"];

  /* ---------- the last 14 days ---------- */
  const DAYS = 14, DUE = 7;
  const dnum = iso => Math.round(new Date(iso+"T12:00:00").getTime()/864e5);
  function stats(){
    const today = dnum(todayISO());
    const exById = {}; state.exercises.forEach(e=>exById[e.id] = e);
    const pat = {}; Object.keys(PATTERNS).forEach(k=>pat[k] = {sets:0, last:null, exs:[]});
    state.exercises.forEach(e=>{ const p = profile(e); if(p && p.pattern) pat[p.pattern].exs.push(e); });
    const mus = {}, sets = {}; Object.keys(MUSCLES).forEach(k=>{ mus[k] = 0; sets[k] = {main:0, help:0}; });
    state.entries.forEach(en=>{
      const ex = exById[en.ex], p = profile(ex); if(!p) return;
      const age = today - dnum(en.date);
      if(p.pattern){ const q = pat[p.pattern]; if(!q.last || en.date > q.last) q.last = en.date; if(age < DAYS) q.sets++; }
      if(age < DAYS) Object.entries(p.m).forEach(([k,w])=>{ if(!MUSCLES[k]) return; mus[k] += w; sets[k][w===2 ? "main" : "help"]++; });
    });
    Object.values(pat).forEach(q=>q.ago = q.last ? today - dnum(q.last) : null);
    return {pat, mus, sets, any: state.entries.length > 0};
  }

  /* the one thing to do next for balance (or null when all is fine) */
  function due(st){
    st = st || stats();
    if(!st.any) return null;
    const have = Object.entries(st.pat).filter(([,q])=>q.exs.length);
    // longest gap first; never done counts as the longest
    const cand = have.filter(([,q])=>q.ago==null || q.ago>=DUE).sort((a,b)=>(b[1].ago==null?1e9:b[1].ago)-(a[1].ago==null?1e9:a[1].ago))[0];
    if(cand){
      const [k, q] = cand, ex = mostUsed(q.exs);
      return {kind:"gap", pattern:k, ex, ago:q.ago,
        text: q.ago==null ? ex.name+": not done yet. A few sets keep you balanced." : ex.name+": last done "+q.ago+" days ago. Your turn today?"};
    }
    // push / pull: pull at least as much as you push (shoulder health)
    const pu = st.pat.push, pl = st.pat.pull;
    if(pu.sets>=4 && pl.exs.length && pl.sets*1.5 < pu.sets){
      const ex = mostUsed(pl.exs);
      return {kind:"pushpull", pattern:"pull", ex, text:"You pushed "+pu.sets+" sets and pulled "+pl.sets+" in two weeks. Some "+ex.name.toLowerCase()+" keep your shoulders balanced."};
    }
    return null;
  }
  function mostUsed(exs){
    const n = {}; state.entries.forEach(e=>n[e.ex] = (n[e.ex]||0)+1);
    return exs.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0))[0];
  }
  /* at most one exercise to add: the first pattern you have nothing for */
  function toAdd(st){
    st = st || stats();
    const k = ORDER.find(k=>!st.pat[k].exs.length);
    return k ? Object.assign({pattern:k}, ADD[k]) : null;
  }
  function addExercise(sug){
    const ne = normalizeEx(Object.assign({name:sug.name, kind:sug.kind}, sug.ex));
    state.exercises.push(ne); save(true); renderAll();
    return ne;
  }

  /* =====================================================
     ANATOMICAL PIXEL BODY
     Polygons in a 48 × 100 unit space, left half only (x < 24),
     mirrored to the right. Later polygons sit on top. Rasterised
     at any scale; seams between muscles, a dark silhouette, and
     a few detail lines (six-pack, calf heads).
     Proportions follow the classic 8-heads figure: chin 13,
     nipples 25.5, navel 38, crotch 52, knee 73, ankle 93.
     Shoulders about 2.2 head-heights wide; elbows at the waist,
     wrists at the crotch, fingertips at mid-thigh.
     ===================================================== */
  const UW = 48, UH = 100, MID = 24;
  const SKIN = "~";            // neutral: head, hands, knees, feet, and the body underneath
  // shared outlines
  const HEAD  = [[24,1],[21.8,1.5],[20.3,3.2],[19.8,6],[20,9],[20.9,11.4],[22.3,12.9],[24,13.4]];
  const TORSO = [[24,11.6],[21.6,11.8],[21.3,14],[17,17],[13.4,17.4],[13,23.4],[13.8,25.8],[14.2,28],[14.8,31.4],[15.2,33.6],[15.4,37],
                 [15.2,40],[14.6,44],[14.3,47.5],[14.5,50.4],[18.4,51.4],[22.6,52.2],[24,52.6]];
  const LEG   = [[14.5,50.4],[14.6,56],[15,62],[15.8,68],[16.6,71.4],[16.8,74.4],[17.4,76.4],[16.6,79],[16.6,83],[17.4,88],[18.4,92.4],
                 [21.8,92.4],[22.2,89],[23,84],[23.2,79.4],[22.4,76.4],[22.7,74],[22.8,70],[23,64],[23.4,58],[23.6,52.6],[20,51]];
  const ARM   = [[14.8,17.2],[12.6,16.8],[11,17.8],[10.2,20],[10.1,23],[10.8,26],[10.2,29],[9.9,33],[9.9,37.6],[9.6,39.6],[8.9,42],[8.6,46],
                 [8.8,49.6],[11.8,49.6],[12.4,47],[13.2,43],[13.2,40.6],[13,39],[12.4,37.8],[12.9,35.6],[13.3,32],[13.3,28],[13,25.4],[13.4,22.4],[14.2,19.4]];
  const ELBOW = [[9.9,37.6],[9.6,39.6],[9.8,40.6],[13.2,40.6],[13,39],[12.4,37.8]];
  const HAND  = [[8.8,49.6],[8.2,52.6],[8.4,56.4],[9.6,59],[11.2,58.6],[12,55.4],[12.2,52.2],[11.8,49.6]];
  const DELT  = [[14.8,17.2],[12.6,16.8],[11,17.8],[10.2,20],[10.1,23],[10.8,26],[12.2,27.6],[13,25.4],[13.4,22.4],[14.2,19.4]];
  const FRONT = [
    [SKIN, TORSO], [SKIN, LEG], [SKIN, ARM], [SKIN, HEAD],
    [SKIN, [[21.6,11.8],[21.2,16.4],[24,17.2],[24,12]]],                                                  // neck
    ["upperTrap", [[21.4,13.6],[21.2,16.4],[17,17],[13.4,17.4],[12.6,17.2],[15.6,15.8],[19,14.4]]],
    ["pecMajor", [[24,17.4],[19,17.4],[14.6,17.8],[13.4,20],[13,23.4],[13.8,25.8],[15.8,28.2],[19,29],[22.4,28.8],[24,28.4]]],
    ["lats", [[13.8,25.8],[13.4,24.8],[13.6,27.4],[14.2,31],[14.7,33.6],[15.1,33.6],[14.8,31.4],[14.2,28]]],
    ["serratus", [[13.8,25.8],[14.2,28],[14.8,31.4],[15.2,33.6],[16.6,33],[17.2,31],[16.6,29.4],[15.8,28.2]]],
    ["rectusAb", [[24,28.6],[19.8,29.2],[19.4,33],[19.4,38],[19.8,43],[20.6,46.6],[22.4,49],[24,49.6]]],
    ["extObl", [[19.8,29.2],[17.4,29.6],[17.2,31],[16.6,33],[15.2,33.6],[15.4,37],[15.2,40],[15.4,43],[17,46],[19.4,48],[20.6,46.6],[19.8,43],[19.4,38],[19.4,33]]],
    ["antDelt", DELT],
    ["gluteMed", [[15.4,43],[14.6,44],[14.3,47.5],[14.5,50.4],[15.6,49.6],[17.4,48],[15.6,45]]],
    ["vastusLat", [[14.5,50.4],[14.6,56],[15,62],[15.8,68],[16.6,71.4],[18,72.2],[18.4,69.4],[17.9,65],[17.6,60],[17.8,55],[18.6,51.6],[15.6,49.6]]],
    ["rectusFem", [[18.6,51.6],[17.8,55],[17.6,60],[17.9,65],[18.4,69.4],[19.6,69.8],[20.2,66],[20.4,61],[20.2,55.6],[19.8,52]]],
    ["adductors", [[19.8,52],[20.2,55.6],[20.4,61],[21.8,63.2],[23.1,62.4],[23.4,58],[23.6,52.6],[22.6,52.2]]],
    ["vastusMed", [[20.4,61],[20.2,66],[19.6,69.8],[20.2,72.4],[22,72.4],[22.7,70],[22.9,66],[21.8,63.2]]],
    [SKIN, [[16.6,71.4],[16.8,74.4],[17.4,76.4],[22.4,76.4],[22.7,74],[22.6,72.4],[22,72.4],[20.2,72.4],[19.6,69.8],[18.2,69.4],[18,72.2]]], // knee
    ["tibialis", [[17.4,76.4],[16.6,79],[16.6,83],[17.4,88],[18.4,92.4],[19.4,92.4],[19,88],[18.8,82],[19,77.6],[18.8,76.4]]],
    ["gastroc", [[20.4,77],[22.4,76.4],[23.2,79.4],[23,83.4],[22.2,86.6],[20.6,85],[20.6,82]]],
    ["soleus", [[20.6,85],[22.2,86.6],[22,89.4],[21.8,92.4],[20.6,92.4],[20.6,88]]],
    [SKIN, [[18.4,92.4],[17.8,95],[17.4,97.6],[18,98.8],[22.8,98.8],[22.8,96.4],[21.8,92.4]]],            // foot
    // arm (palm forward): biceps in front, brachialis and brachioradialis on the outside
    ["brachialis", [[10.8,26],[10.2,29],[9.9,33],[9.9,37.6],[11,37.8],[10.9,34],[10.9,30],[11.4,27.4]]],
    ["bicepsBrachii", [[11.4,27.4],[12.2,27.6],[13,25.4],[13.3,28],[13.3,32],[12.9,35.6],[12.4,37.8],[11,37.8],[10.9,34],[10.9,30]]],
    [SKIN, ELBOW],
    ["brachiorad", [[9.6,39.6],[8.9,42],[8.6,46],[8.8,49.6],[9.8,49.6],[9.9,45.6],[10.6,42.4],[11,40.6],[9.8,40.6]]],
    ["forearmFlex", [[11,40.6],[10.6,42.4],[9.9,45.6],[9.8,49.6],[11.8,49.6],[12.4,47],[13.2,43],[13.2,40.6]]],
    [SKIN, HAND],
  ];
  const BACK = [
    [SKIN, TORSO], [SKIN, LEG], [SKIN, ARM], [SKIN, HEAD],
    ["lats", [[13,23.4],[13.6,27.4],[14.2,31],[14.8,33.6],[15.2,36.6],[15.2,40],[15.6,42],[18,43],[20.6,43.6],[24,44],[24,35.6],[23,34.4],[21.6,30],[19.6,25.6],[18.2,26.2],[16.8,27.6],[14.6,28],[13.4,26.4]]],
    ["teresMajor", [[13.6,24.6],[13.4,26.4],[14.6,28],[16.8,27.6],[15.4,26.4]]],
    ["infraspinatus", [[14.2,19],[13.6,22],[13.6,24.6],[15.4,26.4],[18.2,26.2],[19.6,25.6],[18.6,21.6],[16.2,20]]],
    ["erectors", [[24,31],[21.6,31.6],[20.8,36],[20.6,42],[20.8,46.6],[24,47.4]]],
    ["midTrap", [[24,21],[22.4,20.6],[19,19.6],[15.6,18.8],[14.2,19],[16.2,20],[18.6,21.6],[19.6,25.6],[21.6,30],[23,34.4],[24,35.6]]],
    ["upperTrap", [[24,11],[22.2,11.4],[21.6,14],[18,15.4],[14.4,16.8],[13.2,17.6],[15.6,18.8],[19,19.6],[22.4,20.6],[24,21]]],
    ["postDelt", DELT],
    ["extObl", [[15.2,40],[15,42.6],[14.7,44.4],[15.6,42]]],
    ["gluteMed", [[15.2,40.2],[14.7,44.4],[14.3,47.5],[14.4,50],[16.4,48.6],[18.4,47.2],[20.8,46.6],[20.6,43.6],[18,43],[15.6,42]]],
    ["gluteMax", [[24,47.4],[20.8,46.6],[18.4,47.2],[16.4,48.6],[14.4,50],[14.5,53],[15.4,56],[17.6,57.4],[20.6,57.6],[23.4,57],[24,55]]],
    ["bicepsFem", [[14.5,53],[14.8,58],[15.2,63],[15.8,68],[16.6,71.4],[18.4,71.8],[19,67],[18.8,61],[17.6,57.4],[15.4,56]]],
    ["semiT", [[17.6,57.4],[18.8,61],[19,67],[18.4,71.8],[20.4,72.2],[22.4,71.2],[22.9,66],[23.2,61],[21.6,59.6],[20.6,57.6]]],
    ["adductors", [[20.6,57.6],[23.4,57],[23.5,58],[23.2,61],[21.6,59.6]]],
    [SKIN, [[16.6,71.4],[16.8,74.4],[17.4,76],[22.5,76],[22.7,74],[22.6,72],[22.4,71.2],[20.4,72.2],[18.4,71.8]]],   // back of the knee
    ["gastroc", [[17.4,76],[16.6,79],[16.7,83],[17.8,86],[19.8,84.8],[21.6,86.6],[23,83.4],[23.2,79.4],[22.5,76]]],
    ["soleus", [[16.7,83],[17.2,87],[18.4,90.4],[21.6,90.4],[22.2,88.6],[23,83.4],[21.6,86.6],[19.8,84.8],[17.8,86]]],
    [SKIN, [[18.4,90.4],[18.8,92.6],[18.2,93.4],[18.2,97.6],[19,98.8],[22.4,98.8],[22.6,96],[22,92.6],[21.6,90.4]]], // achilles + heel
    // arm from behind: triceps, brachioradialis on the outside, extensors, a strip of flexors on the inside
    ["triceps", [[10.8,26],[12.2,27.6],[13,25.4],[13.3,28],[13.3,32],[12.9,35.6],[12.4,37.8],[9.9,37.6],[9.9,33],[10.2,29]]],
    [SKIN, ELBOW],
    ["brachiorad", [[9.6,39.6],[8.9,42],[8.7,44.6],[9.8,43.8],[10.6,40.6],[9.8,40.6]]],
    ["forearmExt", [[10.6,40.6],[9.8,43.8],[8.7,44.6],[8.6,46],[8.8,49.6],[10.8,49.6],[11.8,46],[12.2,42.6],[12,40.6]]],
    ["forearmFlex", [[12,40.6],[12.2,42.6],[11.8,46],[10.8,49.6],[11.8,49.6],[12.4,47],[13.2,43],[13.2,40.6]]],
    [SKIN, HAND],
  ];
  /* deep muscles: not drawn, but shown dithered through the muscle on top when you pick them */
  const DEEP = {
    front:[["intObl", [[19.4,34.4],[15.6,35.6],[15.4,42],[17.4,46],[19.6,46]]]],
    back: [["rhomboids", [[23.4,20],[19.2,21.4],[18.6,26.4],[23,28.4]]], ["ql", [[17.8,38.6],[17,44.6],[20.2,46],[21.2,39.4]]]],
  };
  /* detail lines inside a muscle (unit coords, left half) */
  const DECO = {
    front:[["rectusAb",[[19.4,33.4],[24,33.2]]], ["rectusAb",[[19.4,37.6],[24,37.4]]], ["rectusAb",[[19.6,42.2],[24,42]]]],
    back: [["gastroc",[[19.8,77],[19.8,84.6]]]],
  };
  /* arms: widen outward from the inner edge (upper arm ~5 units, forearm ~5 at its widest; shoulders stay ~2.3 heads) */
  const ARM_IDS = ["antDelt","postDelt","bicepsBrachii","brachialis","brachiorad","forearmFlex","forearmExt","triceps"];
  const lerp = (y, a, b, ka, kb) => ka + (kb-ka)*Math.min(1, Math.max(0, (y-a)/(b-a)));
  const armK = y => y<24 ? lerp(y, 19, 24, 1.25, 1.5) : y<41 ? lerp(y, 34, 41, 1.5, 1.25) : 1.25;
  const widen = pts => pts.map(([x,y]) => [x<13.4 ? 13.4-(13.4-x)*armK(y) : x, y]);
  [FRONT, BACK].forEach(L=>L.forEach(p=>{
    if(ARM_IDS.includes(p[0]) || p[1]===ARM || p[1]===ELBOW || p[1]===HAND) p[1] = widen(p[1]);
  }));
  const SHAPES = {front:FRONT, back:BACK};
  // bounding boxes for speed
  [FRONT, BACK, DEEP.front, DEEP.back].forEach(L=>L.forEach(p=>{
    const xs = p[1].map(q=>q[0]), ys = p[1].map(q=>q[1]);
    p.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }));
  function inPoly(x, y, p){
    const bb = p.bb; if(x<bb[0] || x>bb[2] || y<bb[1] || y>bb[3]) return false;
    const v = p[1]; let c = false;
    for(let i=0, j=v.length-1; i<v.length; j=i++){
      const [xi,yi] = v[i], [xj,yj] = v[j];
      if((yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) c = !c;
    }
    return c;
  }
  /* raster a view: crop [x0,y0,x1,y1] in units, s pixels per unit → {w,h, mus[], key[], deep{}} */
  const cache = new Map();
  function raster(view, crop, s){
    const ck = view+crop.join()+s; if(cache.has(ck)) return cache.get(ck);
    const [x0,y0,x1,y1] = crop, w = Math.round((x1-x0)*s), h = Math.round((y1-y0)*s);
    const L = SHAPES[view], mus = new Array(w*h).fill(null), key = new Int16Array(w*h).fill(-1);
    const keys = [], kidx = {};
    const deep = {}; DEEP[view].forEach(p=>deep[p[0]] = new Uint8Array(w*h));
    for(let py=0; py<h; py++) for(let px=0; px<w; px++){
      const ux = x0 + (px+.5)*(x1-x0)/w, uy = y0 + (py+.5)*(y1-y0)/h;
      const side = ux < MID ? "L" : "R", u = ux < MID ? ux : UW - ux, i = py*w+px;
      for(let k=L.length-1; k>=0; k--) if(inPoly(u, uy, L[k])){
        const id = L[k][0], kk = id===SKIN ? SKIN+k : id+side;
        if(kidx[kk]==null){ kidx[kk] = keys.length; keys.push(kk); }
        key[i] = kidx[kk]; mus[i] = id===SKIN ? SKIN : id; break;
      }
      if(mus[i]) DEEP[view].forEach(p=>{ if(inPoly(u, uy, p)) deep[p[0]][i] = 1; });
    }
    // detail lines
    const deco = new Uint8Array(w*h);
    DECO[view].forEach(([id, [[ax,ay],[bx,by]]])=>{
      const n = Math.ceil(Math.hypot(bx-ax, by-ay)*s*2)+1;
      [1,-1].forEach(sg=>{ for(let t=0; t<=n; t++){
        const u = ax+(bx-ax)*t/n, uy = ay+(by-ay)*t/n, ux = sg>0 ? u : UW-u;
        const px = Math.floor((ux-x0)*w/(x1-x0)), py = Math.floor((uy-y0)*h/(y1-y0));
        if(px>=0 && py>=0 && px<w && py<h && mus[py*w+px]===id) deco[py*w+px] = 1;
      }});
    });
    const r = {w, h, mus, key, deep, deco, view, crop};
    cache.set(ck, r);
    return r;
  }

  /* colours: level 0 (untouched) → 3 (worked a lot) */
  const RAMP = {
    light:{skin:"#EEF1F4", skinD:"#C9D1D8", base:"#D3DAE0", baseD:"#AEB9C3", lv:[null,"#FFD9B0","#FFA24D","#E8661A"], lvD:[null,"#E8B27E","#D9782A","#B84A0C"], o:"#1B1F27", hi:"#1F4FD8"},
    dark: {skin:"#77838E", skinD:"#56626D", base:"#5E6C78", baseD:"#46525D", lv:[null,"#8A5530","#C9661F","#FF8A3D"], lvD:[null,"#6A3E22","#9E4E16","#C9601E"], o:"#0A0D10", hi:"#FFD23F"},
  };
  const theme = () => document.documentElement.dataset.theme==="dark" ? "dark" : "light";
  /* paint a raster: level(id) → 0..3; sel = picked muscle id (outlined + blinking) */
  function draw(r, level, sel, blink){
    const {w, h, mus, key, deep, deco} = r, R = RAMP[theme()], b = new Pixel.Buf(w, h);
    const at = (x,y) => x<0||y<0||x>=w||y>=h ? -2 : key[y*w+x];   // -2: outside the crop, not outside the body
    const selDeep = sel && MUSCLES[sel] && MUSCLES[sel].deep ? deep[sel] : null;
    for(let y=0; y<h; y++) for(let x=0; x<w; x++){
      const i = y*w+x, k = key[i]; if(k<0) continue;
      const id = mus[i], skin = id===SKIN, lv = skin ? 0 : level(id);
      const fill = skin ? R.skin : lv ? R.lv[lv] : R.base, seam = skin ? R.skinD : lv ? R.lvD[lv] : R.baseD;
      const up = at(x,y-1), dn = at(x,y+1), lf = at(x-1,y), rt = at(x+1,y);
      let c;
      if(up===-1 || dn===-1 || lf===-1 || rt===-1) c = R.o;                               // silhouette
      else if((rt!==k && rt!==-2) || (dn!==k && dn!==-2)) c = seam;                                      // seam to the next muscle
      else if(deco[i]) c = seam;
      else if(up!==k && up!==-2) c = Pixel.shade(fill, .28);                              // light from above
      else c = fill;
      if(sel && !skin){
        if(id===sel){
          const edge = [up,dn,lf,rt].some(n=>n!==k && n!==-2);
          if(edge) c = blink ? R.o : R.hi;
          else if(!lv) c = Pixel.shade(R.hi, theme()==="dark" ? .55 : .72);
        } else if(selDeep && selDeep[i] && (x+y)%2===0) c = blink ? R.o : R.hi;  // deep: dithered through
      }
      b.set(x, y, c);
    }
    return b;
  }

  /* ---------- body map widget ---------- */
  const OVER = [6, 0, UW-6, UH];     // the figure is 2.2 heads wide: crop the empty sides
  function bodyHTML(cls){
    return '<div class="mm-body '+(cls||"")+'"><figure><canvas class="px mm-c" data-side="front"></canvas><figcaption>Front</figcaption></figure>'+
      '<figure><canvas class="px mm-c" data-side="back"></canvas><figcaption>Back</figcaption></figure></div>';
  }
  function paintBody(root, level){
    root.querySelectorAll(".mm-c").forEach(cv=>{ const r = raster(cv.dataset.side, OVER, 1); cv._r = r; Pixel.paint(cv, draw(r, level)); });
  }
  /* which muscle is under a tap (nearest within a few pixels when you hit skin or a gap) */
  function hit(cv, ev){
    const r = cv._r; if(!r) return null;
    const bx = cv.getBoundingClientRect(), px = Math.floor((ev.clientX-bx.left)/bx.width*r.w), py = Math.floor((ev.clientY-bx.top)/bx.height*r.h);
    let best = null, bd = 1e9;
    const R = Math.max(3, Math.round(r.w/16));
    for(let dy=-R; dy<=R; dy++) for(let dx=-R; dx<=R; dx++){
      const x = px+dx, y = py+dy; if(x<0||y<0||x>=r.w||y>=r.h) continue;
      const id = r.mus[y*r.w+x]; if(!id || id===SKIN) continue;
      const d = dx*dx+dy*dy; if(d<bd){ bd = d; best = id; }
    }
    if(best) return best;
    // skin: head and neck → chest; hands → arms; feet → legs
    const uy = r.crop[1] + (py+.5)/r.h*(r.crop[3]-r.crop[1]);
    return uy < 20 ? (r.view==="back" ? "upperTrap" : "pecMajor") : uy > 49 && uy < 60 && (px/r.w < .22 || px/r.w > .78) ? "forearmFlex" : uy > 70 ? "gastroc" : null;
  }
  /* tap anywhere on a body map to zoom: ctx() gives the colouring and labels at tap time */
  function tappable(root, ctx){
    root.querySelectorAll(".mm-c").forEach(cv=>{
      cv.setAttribute("role","button"); cv.tabIndex = 0;
      cv.setAttribute("aria-label", "Zoom into the "+(cv.dataset.side==="front" ? "front" : "back")+" of the body");
      cv.onclick = ev => { const id = hit(cv, ev); if(!id) return; Juice.sfx("select"); zoom(MUSCLES[id].z, Object.assign({sel:id}, ctx())); };
      cv.onkeydown = ev => { if(ev.key==="Enter" || ev.key===" "){ ev.preventDefault(); zoom(cv.dataset.side==="front" ? "chest" : "upper", ctx()); } };
    });
  }

  /* ---------- who trains a muscle (your exercises only) ---------- */
  function trainers(id){
    const out = [];
    state.exercises.forEach(ex=>{ const p = profile(ex); if(p && p.m[id]) out.push({ex, w:p.m[id], p}); });
    return out.sort((a,b)=>b.w-a.w);
  }
  function tipFor(id, list){
    if(typeof Coach==="undefined" || !Coach.TIPS) return null;
    for(const t of list){
      const k = Coach.tipKind(t.ex), tips = (Coach.TIPS[k]||[]).filter(x=>x.m && x.m.includes(id));
      if(tips.length) return {t: tips[Math.floor(Math.random()*tips.length)].t, ex:t.ex};
    }
    return null;
  }

  /* =====================================================
     ZOOM SHEET: one body part, bigger and with every muscle
     named. Tap a muscle (or the list) to learn about it.
     ctx: {level(id), title, ex, sel}
     ===================================================== */
  let open = null;
  function zoom(zk, ctx){
    if(open) open.close(true);
    const Z = ZONES[zk], level = ctx.level || (()=>0);
    const wrap = UI.h("div","mz"); wrap.setAttribute("role","dialog"); wrap.setAttribute("aria-modal","true"); wrap.setAttribute("aria-label", Z.name+": muscles");
    const card = UI.h("div","mz-card");
    const tabs = Object.keys(ZONES).map(k=>'<button type="button" class="mz-tab'+(k===zk?" on":"")+'" data-z="'+k+'">'+ZONES[k].name+'</button>').join("");
    card.innerHTML = '<div class="mz-head"><div><div class="mz-k">'+escapeHTML(ctx.title || "Muscles")+'</div><h3>'+Z.name+'</h3></div>'+
      '<button type="button" class="mz-x" aria-label="Close">✕</button></div><div class="mz-tabs">'+tabs+'</div>'+
      '<div class="mz-figs"></div><div class="mz-info" aria-live="polite"></div><div class="mz-h">Muscles here</div><div class="mz-list" role="list"></div>'+
      '<div class="mz-legend">'+legendHTML(ctx)+'</div>';
    wrap.appendChild(card); document.body.appendChild(wrap);
    const figs = card.querySelector(".mz-figs"), info = card.querySelector(".mz-info"), list = card.querySelector(".mz-list");
    const views = Object.entries(Z.views);
    const availW = Math.min(card.clientWidth - 28, 380), maxH = Math.min(270, window.innerHeight*.34);
    const canv = views.map(([view, crop])=>{
      const cw = crop[2]-crop[0], chh = crop[3]-crop[1];
      const cssW = Math.min((availW - (views.length-1)*12)/views.length, maxH*cw/chh);
      const s = Math.max(2, Math.min(6, Math.round(cssW/2/cw*2)/2));   // ~2 screen px per buffer px
      const f = UI.h("figure","mz-fig"); const cv = UI.h("canvas","px mz-c"); cv.dataset.side = view;
      cv.style.width = Math.round(cssW)+"px"; cv.style.height = Math.round(cssW*chh/cw)+"px";
      f.append(cv, UI.h("figcaption", null, view==="front" ? "Front" : "Back")); figs.appendChild(f);
      cv._r = raster(view, crop, s);
      cv.onclick = ev => { const id = hit(cv, ev); if(id){ Juice.sfx("tap"); pick(id); } };
      return cv;
    });
    let sel = ctx.sel && MUSCLES[ctx.sel] && MUSCLES[ctx.sel].z===zk ? ctx.sel : null, blink = false, bt = null;
    const paint = () => canv.forEach(cv=>Pixel.paint(cv, draw(cv._r, level, sel, blink)));
    const ids = Object.keys(MUSCLES).filter(k=>MUSCLES[k].z===zk);
    list.innerHTML = ids.map(k=>{ const M = MUSCLES[k], lv = level(k);
      return '<button type="button" class="mz-m" role="listitem" data-id="'+k+'"><i class="lv'+lv+'"></i><span><b>'+M.n+'</b><small>'+escapeHTML(M.p)+(M.deep ? ' · deep' : '')+'</small></span></button>'; }).join("");
    list.querySelectorAll(".mz-m").forEach(b=>b.onclick = () => { Juice.sfx("tap"); pick(b.dataset.id); });
    function pick(id){
      // a muscle from another body part: switch to that part
      if(MUSCLES[id].z!==zk){ zoom(MUSCLES[id].z, Object.assign({}, ctx, {sel:id})); return; }
      sel = id; blink = false; paint();
      list.querySelectorAll(".mz-m").forEach(b=>b.classList.toggle("on", b.dataset.id===id));
      info.innerHTML = infoHTML(id, ctx);
      Juice.anim(info, [{opacity:0, transform:"translateY(6px)"},{opacity:1, transform:"none"}], "bouncy");
      clearInterval(bt); if(!Juice.reduced()) bt = setInterval(()=>{ if(!wrap.isConnected) return clearInterval(bt); blink = !blink; paint(); }, 520);
    }
    if(sel) pick(sel);
    else { paint(); info.innerHTML = '<p class="mz-hint">Tap a muscle to see its name, what it does and which of your exercises train it.</p>'; }
    function close(now){
      clearInterval(bt); document.removeEventListener("keydown", onKey); open = null;
      if(now || Juice.reduced()) return wrap.remove();
      card.animate([{transform:"none", opacity:1},{transform:"translateY(24px)", opacity:0}], {duration:160, easing:"ease-in"}).onfinish = () => wrap.remove();
    }
    const onKey = ev => { if(ev.key==="Escape") close(); };
    document.addEventListener("keydown", onKey);
    wrap.onclick = ev => { if(ev.target===wrap){ Juice.sfx("back"); close(); } };
    card.querySelector(".mz-x").onclick = () => { Juice.sfx("back"); close(); };
    card.querySelectorAll(".mz-tab").forEach(t=>t.onclick = () => { if(t.dataset.z===zk) return; Juice.sfx("tap"); zoom(t.dataset.z, Object.assign({}, ctx, {sel:null})); });
    const onTab = card.querySelector(".mz-tab.on"); if(onTab) onTab.scrollIntoView({block:"nearest", inline:"center"});
    if(!Juice.reduced()) Juice.anim(card, [{transform:"translateY(30px) scale(.96)", opacity:0},{transform:"none", opacity:1}], "bouncy");
    card.querySelector(".mz-x").focus({preventScroll:true});
    open = {close, zone:zk, pick};
    return open;
  }
  function legendHTML(ctx){
    return ctx.ex ? '<span><i class="lv3"></i> main</span><span><i class="lv1"></i> helps</span><span><i class="lv0"></i> not used</span>'
      : '<span><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i> last 14 days</span><span><i class="lv0"></i> not yet</span>';
  }
  function infoHTML(id, ctx){
    const M = MUSCLES[id], tr = trainers(id);
    let h = '<div class="mz-name"><b>'+M.n+'</b><span>'+escapeHTML(M.p)+'</span></div>';
    if(M.deep) h += '<p class="mz-deep">Deep muscle, under the '+MUSCLES[M.under].n.toLowerCase()+'. Shown dotted.</p>';
    h += '<p>'+escapeHTML(M.does)+'</p>';
    if(ctx.ex){
      const p = profile(ctx.ex), w = p && p.m[id];
      h += '<p class="mz-ex"><b>'+escapeHTML(ctx.ex.name)+':</b> '+(w===2 ? "a main muscle" : w===1 ? "helps" : "barely used")+'</p>';
    }
    h += tr.length ? '<p class="mz-by"><b>Trained by</b> '+tr.map(t=>'<span class="mz-chip'+(t.w===2?" main":"")+'" style="--c:'+t.ex.color+'">'+escapeHTML(t.ex.name)+' · '+(t.w===2?"main":"helps")+'</span>').join(" ")+'</p>'
      : '<p class="mz-by none">'+escapeHTML(M.none || "None of your exercises train this one yet.")+'</p>';
    if(ctx.sets && ctx.sets[id]){ const s = ctx.sets[id];
      h += '<p class="mz-sets">Last 14 days: <b>'+s.main+'</b> sets as a main muscle, <b>'+s.help+'</b> helping</p>'; }
    const tip = tipFor(id, tr);
    if(tip) h += '<p class="mz-tip"><b>💡 '+escapeHTML(typeof Coach!=="undefined" ? Coach.name() : "Coach")+':</b> '+escapeHTML(tip.t)+' <small>('+escapeHTML(tip.ex.name)+')</small></p>';
    const srcs = []; tr.forEach(t=>(t.p.src||[]).forEach(s=>{ if(!srcs.some(x=>x[1]===s[1])) srcs.push(s); }));
    if(srcs.length) h += '<p class="mz-src">Research: '+srcs.slice(0,3).map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener">'+escapeHTML(s[0])+' ↗</a>').join(" · ")+'</p>';
    return h;
  }

  /* ---------- rest screen panel: what this exercise works ---------- */
  const plain = id => MUSCLES[id].p.replace(/ \(.*\)$/,"").replace(/"/g,"");
  function restPanel(ex){
    const p = profile(ex);
    const box = UI.h("div","mm-rest");
    if(!p){ box.innerHTML = '<div class="mm-txt"><div class="mm-h">Muscles worked</div><p class="mm-none">Not set for this exercise. Tick its muscles in Settings → Exercises → Edit to see them here.</p></div>'; return box; }
    const ids = Object.keys(p.m).filter(k=>MUSCLES[k]);
    const main = ids.filter(k=>p.m[k]===2), help = ids.filter(k=>p.m[k]===1);
    box.innerHTML = bodyHTML("small")+'<div class="mm-txt"><div class="mm-h">Muscles worked'+(p.pattern ? ' <span class="mm-pat">'+PATTERNS[p.pattern].name+'</span>' : '')+'</div>'+
      '<ul class="mm-list">'+main.map(k=>'<li class="m2"><i></i><span><b>'+escapeHTML(plain(k))+'</b> <small>'+MUSCLES[k].n+'</small></span></li>').join("")+'</ul>'+
      (help.length ? '<p class="mm-help"><i></i>Helps: '+help.map(k=>escapeHTML(plain(k).toLowerCase())).join(", ")+'</p>' : '')+
      '<p class="mm-tap">Tap the body to zoom in</p></div>';
    const level = k => p.m[k]===2 ? 3 : p.m[k]===1 ? 1 : 0;
    paintBody(box, level);
    tappable(box, () => ({level, ex, title:ex.name}));
    if(!Juice.reduced()) box.querySelectorAll(".mm-c").forEach((c,i)=>c.animate([{opacity:0, transform:"translateY(6px)"},{opacity:1, transform:"none"}], {duration:260, delay:150+i*90, easing:"steps(4,end)", fill:"backwards"}));
    // a quiet balance hint, only when another pattern is due
    const d = due();
    if(d && d.ex && d.ex.id!==ex.id){
      const n = UI.h("div","mm-next",'<b>⚖ Next for balance:</b> '+escapeHTML(d.ex.name)); box.querySelector(".mm-txt").appendChild(n);
    }
    return box;
  }

  /* ---------- main page card ----------
     Left: the body. Right: one row per exercise (its movement pattern and when you
     last did it), so every exercise fits next to the figure. Tap a row to see what
     that exercise works; tap the body to zoom. Below: what to do next. */
  let cardEx = null;     // null = the last 14 days; else an exercise id
  const agoText = n => n==null ? "not yet" : n===0 ? "today" : n===1 ? "yesterday" : n+"d ago";
  function lastDone(id){
    let last = null; state.entries.forEach(e=>{ if(e.ex===id && (!last || e.date>last)) last = e.date; });
    return last ? dnum(todayISO()) - dnum(last) : null;
  }
  function renderCard(){
    const box = document.getElementById("h-balance"); if(!box) return;
    const st = stats();
    box.innerHTML = "";
    box.appendChild(UI.h("div","h-title","Balance"));
    const withData = state.exercises.filter(e=>profile(e));
    if(cardEx && !withData.some(e=>e.id===cardEx)) cardEx = null;
    const ex = cardEx ? withData.find(e=>e.id===cardEx) : null, p = ex && profile(ex);
    const vals = Object.values(st.mus), max = Math.max(1, ...vals);
    const lv = ex ? (k => p.m[k]===2 ? 3 : p.m[k]===1 ? 1 : 0)
      : (k => { const v = st.mus[k]; return !v ? 0 : v/max > .66 ? 3 : v/max > .33 ? 2 : 1; });
    const top = UI.h("div","bal-top");
    top.innerHTML = '<div class="bal-figs">'+bodyHTML()+'<div class="mm-tap">Tap to zoom</div></div><div class="bal-rows" role="tablist" aria-label="Show muscles for"></div>';
    box.appendChild(top);
    paintBody(top, lv);
    tappable(top, () => ex ? {level:lv, ex, title:ex.name} : {level:lv, sets:st.sets, title:"Last 14 days"});
    // rows: all, then every exercise with muscle data, then patterns nothing covers
    const rows = top.querySelector(".bal-rows");
    const row = (id, html, cls, label) => {
      const r = UI.h("button","bal-row "+cls+(cardEx===id ? " on" : ""), html); r.type = "button";
      r.setAttribute("role","tab"); r.setAttribute("aria-selected", cardEx===id); r.setAttribute("aria-label", label);
      r.onclick = () => { cardEx = cardEx===id || !id ? null : id; Juice.sfx("tap"); renderCard(); bounce(); };
      rows.appendChild(r);
    };
    row(null, '<i class="bal-sw all"></i><span><b>Last 14 days</b><small>'+(st.any ? "all exercises" : "nothing logged yet")+'</small></span>', "all", "Last 14 days, all exercises");
    withData.forEach(e=>{
      const pr = profile(e), q = pr.pattern ? st.pat[pr.pattern] : null, ago = lastDone(e.id);
      const due_ = q && (q.ago==null || q.ago>=DUE);
      const pat = pr.pattern ? PATTERNS[pr.pattern].name : "Own";
      row(e.id, '<i class="bal-sw" style="background:'+e.color+'"></i><span><b>'+escapeHTML(e.name)+'</b><small>'+pat+' · <em>'+agoText(ago)+'</em></small></span>'+(due_ ? '<span class="bal-due">due</span>' : ''),
        due_ ? "due" : "", e.name+", "+pat+", "+agoText(ago)+(due_ ? ", due for balance" : ""));
    });
    ORDER.filter(k=>!st.pat[k].exs.length).forEach(k=>{
      const r = UI.h("div","bal-row none",'<i class="bal-sw"></i><span><b>'+PATTERNS[k].name+'</b><small>no exercise yet</small></span>');
      rows.appendChild(r);
    });
    box.appendChild(UI.h("div","bal-legend", ex ? '<span><i class="l3"></i> main</span><span><i class="l1"></i> helps</span><span><i class="l0"></i> not used</span>'
      : '<span><i class="l1"></i><i class="l2"></i><i class="l3"></i> more sets in 14 days</span><span><i class="l0"></i> not yet</span>'));
    if(ex){
      // what this exercise trains, in words, with the research behind it
      const ids = Object.keys(p.m).filter(k=>MUSCLES[k]);
      const main = ids.filter(k=>p.m[k]===2), help = ids.filter(k=>p.m[k]===1);
      const d = UI.h("div","bal-exinfo");
      d.innerHTML = '<div class="bal-h">'+escapeHTML(ex.name)+(p.pattern ? ' · '+PATTERNS[p.pattern].name : '')+'</div>'+
        '<div class="bal-ms"><span>Main</span><div>'+main.map(k=>'<button type="button" class="bal-m" data-id="'+k+'">'+escapeHTML(plain(k))+'</button>').join("")+'</div></div>'+
        (help.length ? '<div class="bal-ms"><span>Helps</span><div>'+help.map(k=>'<button type="button" class="bal-m h" data-id="'+k+'">'+escapeHTML(plain(k).toLowerCase())+'</button>').join("")+'</div></div>' : '')+
        (p.note ? '<p class="bal-note">'+escapeHTML(p.note)+'</p>' : '')+
        (p.src ? '<p class="bal-src">'+p.src.map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener">'+escapeHTML(s[0])+' ↗</a>').join(" · ")+'</p>'
          : '<p class="bal-src">Muscles you picked in the exercise editor.</p>');
      d.querySelectorAll(".bal-m").forEach(b=>b.onclick = () => { Juice.sfx("select"); zoom(MUSCLES[b.dataset.id].z, {level:lv, ex, title:ex.name, sel:b.dataset.id}); });
      box.appendChild(d);
      return;
    }
    // ---- next for balance ----
    const d = due(st), add = toAdd(st);
    const next = UI.h("div","bal-next"+(d ? "" : " ok"));
    if(d){
      const q = st.pat[d.pattern];
      const why = d.kind==="pushpull" ? "You pushed "+st.pat.push.sets+" sets and pulled "+st.pat.pull.sets+" in two weeks. A few pulls keep your shoulders healthy."
        : PATTERNS[d.pattern].why;
      next.innerHTML = '<div class="bal-h">Next for balance</div><div class="bal-nrow"><canvas class="px bal-ic" aria-hidden="true"></canvas>'+
        '<div class="bal-nt"><b>'+escapeHTML(d.ex.name)+'</b><small>'+PATTERNS[d.pattern].name+' · '+(d.kind==="pushpull" ? "pull more" : q.ago==null ? "not done yet" : "last "+q.ago+" days ago")+'</small></div></div>'+
        '<p>'+escapeHTML(why)+'</p>';
      Pixel.drawIcon(next.querySelector(".bal-ic"), d.ex);
      const go = UI.h("button","pxbtn bal-go",'<span class="face">Log '+escapeHTML(d.ex.name)+' →</span>'); go.type = "button";
      go.onclick = () => { Juice.sfx("select"); QL.open(); };
      next.appendChild(go);
    } else if(st.any){
      next.innerHTML = '<div class="bal-h">Balance</div><div class="bal-nrow"><span class="bal-ok">✓</span><div class="bal-nt"><b>Nicely balanced</b><small>every movement you train was done this week</small></div></div>';
    } else {
      next.innerHTML = '<div class="bal-h">Balance</div><p>Log a few workouts and the body fills in. Tap an exercise above to see what it trains.</p>';
    }
    box.appendChild(next);
    // coverage: six pattern squares, filled when you have an exercise for it
    const cov = UI.h("div","bal-cov");
    const n = ORDER.filter(k=>st.pat[k].exs.length).length;
    cov.innerHTML = '<div class="bal-segs" aria-hidden="true">'+ORDER.map(k=>'<i class="'+(st.pat[k].exs.length ? "on" : "")+'" title="'+PATTERNS[k].name+'"></i>').join("")+'</div>'+
      '<span><b>'+n+' of 6</b> movement patterns covered'+(n===6 ? '. No new exercises needed.' : '')+'</span>';
    box.appendChild(cov);
    if(add){
      const fut = UI.h("div","bal-add");
      fut.innerHTML = '<p><b>One to add later: '+escapeHTML(add.name)+'</b> ('+PATTERNS[add.pattern].name.toLowerCase()+'). '+escapeHTML(add.why)+'</p>';
      const b = UI.h("button","tag bal-addbtn","+ Add "+add.name); b.type = "button";
      b.onclick = () => { const ne = addExercise(add); Juice.sfx("yay"); Juice.haptic("success"); toast(ne.name+" added. Try it next workout!"); };
      fut.appendChild(b); box.appendChild(fut);
    }
  }
  function bounce(){
    if(Juice.reduced()) return;
    document.querySelectorAll("#h-balance .mm-c").forEach((c,i)=>c.animate([{transform:"translateY(-4px)"},{transform:"none"}], {duration:220, delay:i*60, easing:"steps(3,end)"}));
  }

  /* ---------- exercise editor: pick the muscles of your own exercises ----------
     tap a muscle: off → helps → main → off. Built-ins show their researched set instead. */
  function editor(root, ex){
    root.innerHTML = "";
    if(ex && ex.kind && KINDS[ex.kind]){
      const K = KINDS[ex.kind];
      root.innerHTML = '<span class="label">Muscles worked</span><p class="mp-built">Researched for <b>'+K.name.toLowerCase()+'</b>: '+
        Object.keys(K.m).filter(k=>K.m[k]===2).map(k=>plain(k).toLowerCase()).join(", ")+' (main), plus helpers. See the Balance card for details.</p>';
      return {get:()=>({})};
    }
    const m = Object.assign({}, ex && ex.muscles || {});
    let pattern = ex && ex.pattern || "";
    const groups = Object.keys(ZONES).map(z=>'<div class="mp-g"><div class="mp-gh">'+ZONES[z].name+'</div>'+
      Object.keys(MUSCLES).filter(k=>MUSCLES[k].z===z).map(k=>'<button type="button" class="mp-m" data-id="'+k+'" title="'+MUSCLES[k].n+'">'+escapeHTML(plain(k))+'</button>').join("")+'</div>').join("");
    root.innerHTML = '<span class="label">Muscles worked <small>· tap once = helps, twice = main</small></span>'+
      '<div class="mp-pat"><span>Movement</span>'+['<button type="button" class="mp-p" data-p="">None</button>'].concat(Object.keys(PATTERNS).map(k=>'<button type="button" class="mp-p" data-p="'+k+'">'+PATTERNS[k].name+'</button>')).join("")+'</div>'+
      '<div class="mp-groups">'+groups+'</div><p class="mp-note">Nothing ticked: no muscle map for this exercise. The app won\'t guess.</p>';
    const sync = () => {
      root.querySelectorAll(".mp-m").forEach(b=>{ const v = m[b.dataset.id]||0; b.className = "mp-m"+(v===2?" main":v===1?" help":""); b.setAttribute("aria-pressed", v>0);
        b.setAttribute("aria-label", MUSCLES[b.dataset.id].n+": "+(v===2?"main":v===1?"helps":"not used")); });
      root.querySelectorAll(".mp-p").forEach(b=>b.classList.toggle("on", b.dataset.p===pattern));
    };
    root.querySelectorAll(".mp-m").forEach(b=>b.onclick = () => { const k = b.dataset.id, v = ((m[k]||0)+1)%3; if(v) m[k] = v; else delete m[k]; sync(); });
    root.querySelectorAll(".mp-p").forEach(b=>b.onclick = () => { pattern = b.dataset.p; sync(); });
    sync();
    return {get:()=>({muscles:Object.assign({}, m), pattern})};
  }

  const _renderAll = renderAll;
  renderAll = function(){ _renderAll(); renderCard(); };
  // the body map is painted in theme colours: repaint when light / dark switches
  new MutationObserver(()=>{ renderCard(); if(open) open.close(true); }).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
  renderCard();
  return {MUSCLES, KINDS, ZONES, PATTERNS, profile, stats, due, toAdd, restPanel, renderCard, addExercise, bodyHTML, paintBody, zoom, editor, raster, draw};
})();
