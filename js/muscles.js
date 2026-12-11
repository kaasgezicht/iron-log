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
    chest:{name:"Chest & shoulders", views:{front:[3,10,45,38]}},
    arms: {name:"Arms",              views:{front:[0,15,15,66], back:[0,15,15,66]}},
    core: {name:"Core",              views:{front:[10,24,38,56]}},
    upper:{name:"Upper back",        views:{back:[3,8,45,42]}},
    lower:{name:"Lower back & glutes", views:{back:[8,28,40,64]}},
    legs: {name:"Legs",              views:{front:[11,48,37,100], back:[11,48,37,100]}},
  };
  const PATTERNS = {
    push:  {name:"Push",  hint:"chest, shoulders, triceps"},
    pull:  {name:"Pull",  hint:"back, biceps, rear shoulders"},
    squat: {name:"Squat", hint:"quads, glutes"},
    hinge: {name:"Hinge", hint:"glutes, hamstrings, lower back"},
    core:  {name:"Core",  hint:"abs, obliques"},
    carry: {name:"Carry", hint:"grip, traps, trunk stability"},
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
     ===================================================== */
  const UW = 48, UH = 100, MID = 24;
  const SKIN = "~";            // neutral: head, hands, knees, feet
  const FRONT = [
    [SKIN, [[24,.8],[21.6,1.4],[20,3.2],[19.4,6],[19.6,9],[20.6,11.4],[22.2,13],[24,13.6]]],
    [SKIN, [[21.6,11.6],[21.4,16.6],[24,18],[24,12]]],                                         // neck
    ["upperTrap", [[21.6,13.4],[21.4,16.6],[17,17.6],[13.4,17.6],[12.8,17.2],[15.4,15.6],[18.8,14.2]]],
    [SKIN, [[24,51],[21.6,50.6],[19.4,47],[17.4,49.6],[15,47.4],[13.4,45.4],[12.8,49],[13,53.4],[16.4,52.6],[18.8,52],[20.4,55.6],[23.4,57.8],[24,57.8]]], // pelvis
    ["pecMajor", [[24,18.2],[18,18],[13.8,18.4],[12.2,20.8],[11.2,24.2],[12.6,27.6],[15.4,30],[19,30.8],[22.4,30.4],[24,29.8]]],
    ["lats", [[11.2,24],[11.4,28],[12,32],[12.8,36],[13.4,36.6],[13.2,34.6],[12.2,31],[12.2,26.6]]],
    ["serratus", [[12.2,26.6],[12.2,31],[13.2,34.6],[15.2,35.2],[16.2,33.4],[15.6,31.2],[13.8,29.2]]],
    ["rectusAb", [[24,30.2],[19.6,30.9],[19.2,36],[19.4,42],[19.6,47],[21.6,50.6],[24,51]]],
    ["extObl", [[19.6,30.9],[15.6,31.2],[16.2,33.4],[15.2,35.2],[13.4,36.6],[13.2,40],[13.4,45.4],[15,47.4],[17.4,49.6],[19.4,47],[19.6,47],[19.4,42],[19.2,36]]],
    ["antDelt", [[13.8,17.2],[11.4,16.6],[9,17.4],[7.4,19.6],[6.9,22.6],[7.4,26],[9.2,28.6],[10.6,26.4],[11.8,23],[13.2,20]]],
    ["gluteMed", [[13.4,45.4],[12.6,48],[12.2,52],[13,53.4],[12.8,49]]],
    ["vastusLat", [[13,53.4],[12.4,58],[12.4,64],[13.2,69],[14.8,73],[16.8,74.4],[17.8,72.6],[16.4,68],[15.8,62],[16.2,56],[18.8,52],[16.4,52.6]]],
    ["rectusFem", [[18.8,52],[16.2,56],[15.8,62],[16.4,68],[17.8,72.6],[19.4,72.6],[20.4,68],[20.8,62],[20.4,55.6]]],
    ["adductors", [[23.4,57.8],[20.4,55.6],[20.8,62],[21.6,63.4],[22.4,66],[23,62.6],[23.4,60]]],
    ["vastusMed", [[20.8,62],[20.4,68],[19.4,72.6],[20.6,74.6],[22.4,73.4],[22.8,70],[22.4,66],[21.6,63.4]]],
    [SKIN, [[14.8,73],[15.2,77],[16.8,78.4],[20.6,78.4],[22.2,77],[22.6,74.4],[20.6,74.6],[19.4,72.6],[17.8,72.6],[16.8,74.4]]], // knee
    ["tibialis", [[15.2,77],[14.8,81],[15.4,86],[16.8,91],[18.2,91],[17.8,86],[17.4,81],[16.8,78.4]]],
    [SKIN, [[16.8,78.4],[17.4,81],[17.8,86],[18.2,91],[19.8,91],[19.8,86],[19.6,81],[20.6,78.4]]], // shin bone
    ["gastroc", [[20.6,78.4],[22.2,77],[22.6,80],[22.2,84.6],[21.2,87.4],[19.8,86],[19.6,81]]],
    ["soleus", [[19.8,86],[21.2,87.4],[20.8,91],[19.8,91]]],
    [SKIN, [[16.8,91],[16,94],[15.2,97.4],[15.8,98.8],[20.4,98.8],[21,96],[20.8,91]]],          // foot
    // arm (palm forward): biceps in front, brachialis and brachioradialis on the outside
    ["brachialis", [[7.4,25.6],[6.6,29],[6,33],[6,38.4],[7.6,38.6],[7.2,34],[7,30],[7.8,27]]],
    ["bicepsBrachii", [[7.8,27],[9.2,28.6],[10.4,27.2],[10.3,31],[9.8,35.6],[9.2,38.6],[7.6,38.6],[7.2,34],[7,30]]],
    [SKIN, [[6,38.4],[5.6,40.6],[6,42],[9.6,42],[9.8,40],[9.2,38.6]]],                         // elbow
    ["brachiorad", [[5.6,40.6],[4.6,44],[4.2,48],[4.4,52],[5.4,52],[6,47],[7,42],[6,42]]],
    ["forearmFlex", [[7,42],[6,47],[5.4,52],[4.4,52],[4.4,55.6],[7.4,55.6],[8.8,50],[9.8,45],[9.6,42]]],
    [SKIN, [[4.4,55.6],[3.4,59],[3.6,62.6],[5.4,64.4],[7.4,63],[8.2,59],[7.4,55.6]]],            // hand
  ];
  const BACK = [
    [SKIN, [[24,.8],[21.6,1.4],[20,3.2],[19.4,6],[19.6,9],[20.6,11.4],[22.2,13],[24,13.6]]],
    ["lats", [[11.2,23.6],[11.4,28],[12,32],[12.8,36],[13.4,40],[14,44.4],[17,45.2],[20.4,45.6],[24,46],[24,37],[23,36],[21.6,31],[19.4,26.4],[17.4,27.2],[15.6,28.6],[13.2,29.4],[11.6,27.6]]],
    ["teresMajor", [[12.2,25.6],[11.6,27.6],[13.2,29.4],[15.6,28.6],[14.4,27.2]]],
    ["infraspinatus", [[13.6,19.6],[11.8,22],[12.2,25.6],[14.4,27.2],[17.4,27.2],[19.4,26.4],[18.4,22],[16,20.4]]],
    ["erectors", [[24,33],[21.2,33.6],[20.4,38],[20.4,45.6],[20.8,50.2],[24,51]]],
    ["midTrap", [[24,21.6],[22.6,21.2],[19,20],[15.6,19.4],[13.6,19.6],[16,20.4],[18.4,22],[19.4,26.4],[21.6,31],[23,36],[24,37.4]]],
    ["upperTrap", [[24,10.4],[22.2,10.8],[21.6,14],[18,15.4],[13.6,17],[12.8,18],[15.6,19.4],[19,20],[22.6,21.2],[24,21.6]]],
    ["postDelt", [[13.6,17],[11.4,16.6],[9,17.4],[7.4,19.6],[6.9,22.6],[7.4,26],[9.2,28.6],[10.6,26.2],[11.8,22],[13.6,19.6],[12.8,18]]],
    ["extObl", [[13.4,40],[13.2,43],[13.4,45.4],[14,44.4]]],
    ["gluteMed", [[13.4,45.4],[12.6,48],[12.2,52.4],[14.6,51],[17.4,49.4],[20.8,48.4],[20.4,45.6],[17,45.2],[14,44.4]]],
    ["gluteMax", [[24,51],[20.8,50.2],[20.8,48.4],[17.4,49.4],[14.6,51],[12.2,52.4],[12.4,56],[13.8,59.6],[17,61],[20.6,61.2],[23.4,60.8],[24,58]]],
    ["bicepsFem", [[12.4,56],[12.6,62],[13.4,67],[14.8,71.4],[16.8,72.6],[17.8,68],[17.8,62],[17,61],[13.8,59.6]]],
    ["adductors", [[20.6,61.2],[23.4,60.8],[23.2,65],[21.6,63.4]]],
    ["semiT", [[17,61],[17.8,62],[17.8,68],[16.8,72.6],[19.6,73],[21.8,72],[22.6,68],[23.2,65],[21.6,63.4],[20.6,61.2]]],
    [SKIN, [[14.8,71.4],[15.2,75.4],[22.2,75.4],[22.6,72],[21.8,72],[19.6,73],[16.8,72.6]]],          // back of the knee
    ["gastroc", [[15.2,75.4],[14.6,79],[15.2,83],[16.8,86.4],[18.7,85.2],[20.4,87],[22,84],[22.6,79],[22.2,75.4]]],
    ["soleus", [[15.2,83],[15.6,87],[17.2,90],[20.4,90],[21.4,88],[22,84],[20.4,87],[18.7,85.2],[16.8,86.4]]],
    [SKIN, [[17.2,90],[17.6,93],[16.8,93],[16.6,97],[17.4,98.8],[21.2,98.8],[21.6,96],[21,93],[20.6,93],[20.4,90]]], // achilles + heel
    // arm from behind: triceps, brachioradialis on the outside, extensors, a strip of flexors on the inside
    ["triceps", [[7.4,25.6],[9.2,28.6],[10.6,26.2],[10.3,31],[9.8,35.6],[9.2,38.6],[6,38.4],[6,33],[6.6,29]]],
    [SKIN, [[6,38.4],[5.6,40.6],[6,42],[9.6,42],[9.8,40],[9.2,38.6]]],
    ["brachiorad", [[5.6,40.6],[4.6,44],[4.4,47],[5.6,46],[6.6,42],[6,42]]],
    ["forearmExt", [[6.6,42],[5.6,46],[4.4,47],[4.2,50],[4.4,55.6],[6.4,55.6],[7.8,50],[8.2,45],[8.2,42]]],
    ["forearmFlex", [[8.2,42],[8.2,45],[7.8,50],[6.4,55.6],[7.4,55.6],[8.8,50],[9.8,45],[9.6,42]]],
    [SKIN, [[4.4,55.6],[3.4,59],[3.6,62.6],[5.4,64.4],[7.4,63],[8.2,59],[7.4,55.6]]],
  ];
  /* deep muscles: not drawn, but shown dithered through the muscle on top when you pick them */
  const DEEP = {
    front:[["intObl", [[19.4,36],[14,37],[13.6,44],[15.4,47.4],[18.4,49],[19.6,46]]]],
    back: [["rhomboids", [[23.2,20.6],[18.4,21.8],[17.6,26.8],[22.8,29.4]]], ["ql", [[17.2,41],[16.4,47.6],[19.8,49.4],[20.8,42.4]]]],
  };
  /* detail lines inside a muscle (unit coords, left half) */
  const DECO = {
    front:[["rectusAb",[[19.4,35.4],[24,35.2]]], ["rectusAb",[[19.4,39.8],[24,39.6]]], ["rectusAb",[[19.5,44.2],[24,44]]],
           ["pecMajor",[[15,22],[20.6,27.2]]]],
    back: [["gastroc",[[18.7,76.4],[18.7,85]]], ["infraspinatus",[[14.6,21.8],[18.2,23.4]]]],
  };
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
  const OVER = [0, 0, UW, UH];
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
    return uy < 20 ? (r.view==="back" ? "upperTrap" : "pecMajor") : uy > 54 && uy < 66 && (px/r.w < .25 || px/r.w > .75) ? "forearmFlex" : uy > 70 ? "gastroc" : null;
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

  /* ---------- main page card ---------- */
  let cardEx = null;     // null = the last 14 days; else an exercise id
  function renderCard(){
    const box = document.getElementById("h-balance"); if(!box) return;
    const st = stats();
    box.innerHTML = "";
    box.appendChild(UI.h("div","h-title","Balance"));
    const withData = state.exercises.filter(e=>profile(e));
    if(cardEx && !withData.some(e=>e.id===cardEx)) cardEx = null;
    // chips: the 14-day view, or one exercise
    const chips = UI.h("div","bal-chips"); chips.setAttribute("role","tablist"); chips.setAttribute("aria-label","Show muscles for");
    [{id:null, name:"Last 14 days"}].concat(withData).forEach(e=>{
      const c = UI.h("button","bal-chip"+(cardEx===e.id ? " on" : ""), (e.id ? '<i style="background:'+e.color+'"></i>' : '')+escapeHTML(e.name));
      c.type = "button"; c.setAttribute("role","tab"); c.setAttribute("aria-selected", cardEx===e.id);
      c.onclick = () => { cardEx = cardEx===e.id || !e.id ? null : e.id; Juice.sfx("tap"); renderCard(); bounce(); };
      chips.appendChild(c);
    });
    box.appendChild(chips);
    const ex = cardEx ? withData.find(e=>e.id===cardEx) : null, p = ex && profile(ex);
    if(!ex && !st.any){ box.appendChild(UI.h("p","h-empty","Log a few workouts and you'll see which muscles you've worked. Or tap an exercise above to see what it trains.")); return; }
    const vals = Object.values(st.mus), max = Math.max(1, ...vals);
    const lv = ex ? (k => p.m[k]===2 ? 3 : p.m[k]===1 ? 1 : 0)
      : (k => { const v = st.mus[k]; return !v ? 0 : v/max > .66 ? 3 : v/max > .33 ? 2 : 1; });
    const top = UI.h("div","bal-top");
    top.innerHTML = '<div class="bal-figs">'+bodyHTML()+'<div class="mm-tap">Tap the body to zoom in</div></div><div class="bal-pats" role="list"></div>';
    box.appendChild(top);
    paintBody(top, lv);
    tappable(top, () => ex ? {level:lv, ex, title:ex.name} : {level:lv, sets:st.sets, title:"Last 14 days"});
    const pats = top.querySelector(".bal-pats");
    Object.entries(PATTERNS).forEach(([k, P])=>{
      const q = st.pat[k];
      const state_ = !q.exs.length ? "none" : q.ago==null ? "never" : q.ago>=DUE ? "due" : "ok";
      const right = state_==="none" ? "no exercise" : state_==="never" ? "not yet" : q.ago===0 ? "today" : q.ago+"d ago";
      const r = UI.h("div","bal-pat "+state_+(p && p.pattern===k ? " sel" : ""),'<span class="bal-dot"></span><b>'+P.name+'</b><span class="bal-ago">'+right+'</span>');
      r.setAttribute("role","listitem"); r.title = P.hint;
      r.setAttribute("aria-label", P.name+" ("+P.hint+"): "+right);
      pats.appendChild(r);
    });
    box.appendChild(UI.h("div","bal-legend", ex ? '<span><i class="l3"></i> main</span><span><i class="l1"></i> helps</span><span><i class="l0"></i> not used</span>'
      : '<span><i class="l1"></i><i class="l2"></i><i class="l3"></i> worked in the last 14 days</span><span><i class="l0"></i> not yet</span>'));
    if(ex){
      // what this exercise trains, in words, with the research behind it
      const ids = Object.keys(p.m).filter(k=>MUSCLES[k]);
      const main = ids.filter(k=>p.m[k]===2), help = ids.filter(k=>p.m[k]===1);
      const d = UI.h("div","bal-exinfo");
      d.innerHTML = '<p><b>Main:</b> '+main.map(k=>'<button type="button" class="bal-m" data-id="'+k+'">'+escapeHTML(plain(k))+'</button>').join(" ")+'</p>'+
        (help.length ? '<p class="bal-small"><b>Helps:</b> '+help.map(k=>'<button type="button" class="bal-m h" data-id="'+k+'">'+escapeHTML(plain(k).toLowerCase())+'</button>').join(" ")+'</p>' : '')+
        (p.note ? '<p class="bal-note">'+escapeHTML(p.note)+'</p>' : '')+
        (p.src ? '<p class="bal-src">'+p.src.map(s=>'<a href="'+s[1]+'" target="_blank" rel="noopener">'+escapeHTML(s[0])+' ↗</a>').join(" · ")+'</p>'
          : '<p class="bal-src">Muscles you picked in the exercise editor.</p>');
      d.querySelectorAll(".bal-m").forEach(b=>b.onclick = () => { Juice.sfx("select"); zoom(MUSCLES[b.dataset.id].z, {level:lv, ex, title:ex.name, sel:b.dataset.id}); });
      box.appendChild(d);
      return;
    }
    const d = due(st);
    if(d){
      const s = UI.h("div","bal-sug",'<span class="bal-ic">⚖</span><span>'+escapeHTML(d.text)+'</span>');
      const go = UI.h("button","pxbtn bal-go",'<span class="face">Log '+escapeHTML(d.ex.name)+'</span>'); go.type = "button";
      go.onclick = () => { Juice.sfx("select"); QL.open(); };
      s.appendChild(go); box.appendChild(s);
    } else box.appendChild(UI.h("div","bal-sug ok",'<span class="bal-ic">✓</span><span>Nicely balanced: every pattern you train was done this week.</span>'));
    const add = toAdd(st);
    const fut = UI.h("div","bal-add");
    if(add){
      fut.innerHTML = '<div class="bal-h">One to add later</div><p><b>'+escapeHTML(add.name)+'</b> · '+PATTERNS[add.pattern].name.toLowerCase()+'. '+escapeHTML(add.why)+'</p>'+
        '<p class="bal-small">With it, your '+(state.exercises.length+1)+' exercises cover all 6 movement patterns. No need for more.</p>';
      const b = UI.h("button","tag bal-addbtn","+ Add "+add.name); b.type = "button";
      b.onclick = () => { const ne = addExercise(add); Juice.sfx("yay"); Juice.haptic("success"); toast(ne.name+" added. Try it next workout!"); };
      fut.appendChild(b);
    } else fut.innerHTML = '<div class="bal-h">Exercises</div><p class="bal-small">Your exercises cover all 6 movement patterns. No new ones needed.</p>';
    box.appendChild(fut);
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
