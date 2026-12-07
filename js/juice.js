"use strict";
/* =======================================================
   JUICE: sound, haptics, confetti, shake, springs.
   Every effect checks its own setting, so the rest of the
   app can call these freely. Settings live in
   state.settings (saved automatically by save()).
   ======================================================= */
const Juice = (() => {
  const FX_DEFAULTS = {haptics:true, confetti:true, shake:false, idle:true};
  function fx(){
    state.settings.fx = Object.assign({}, FX_DEFAULTS, state.settings.fx||{});
    return state.settings.fx;
  }
  const mq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : {matches:false};
  const reduced = () => mq.matches;

  /* ---------- springs as CSS linear() easing ---------- */
  // Damped spring sampled into a linear() easing, so CSS and the
  // Web Animations API can play real spring motion with overshoot.
  function springEasing(stiffness=170, damping=18, mass=1){
    const w0 = Math.sqrt(stiffness/mass), zeta = damping/(2*Math.sqrt(stiffness*mass));
    const wd = w0*Math.sqrt(Math.max(0,1-zeta*zeta));
    const x = t => zeta<1
      ? 1 - Math.exp(-zeta*w0*t)*(Math.cos(wd*t) + (zeta*w0/wd)*Math.sin(wd*t))
      : 1 - Math.exp(-w0*t)*(1+w0*t);
    // settle time: when the envelope drops below 0.1%
    let dur = 0; while(dur<4 && Math.exp(-zeta*w0*dur) > .001) dur += .01;
    const pts = []; for(let i=0;i<=48;i++) pts.push(+x(dur*i/48).toFixed(4));
    pts[pts.length-1] = 1;
    return {easing:"linear("+pts.join(",")+")", duration:Math.round(dur*1000)};
  }
  const linearOK = window.CSS && CSS.supports && CSS.supports("animation-timing-function","linear(0, 1)");
  const SPRINGS = {
    snappy: linearOK ? springEasing(380, 30) : {easing:"cubic-bezier(.2,1.25,.35,1)", duration:380},
    bouncy: linearOK ? springEasing(300, 16) : {easing:"cubic-bezier(.2,1.6,.35,1)", duration:520},
    soft:   linearOK ? springEasing(200, 26) : {easing:"cubic-bezier(.25,1,.35,1)", duration:450},
  };
  // keep spring durations snappy: cap the tail, it is visually settled long before
  for(const k in SPRINGS) SPRINGS[k].duration = Math.min(SPRINGS[k].duration, k==="bouncy"?650:480);

  function anim(el, keyframes, spring="snappy", extra={}){
    if(!el || !el.animate) return {finished:Promise.resolve()};
    const s = SPRINGS[spring] || SPRINGS.snappy;
    if(reduced()) return el.animate(keyframes, {duration:1, fill:extra.fill||"none"});
    return el.animate(keyframes, Object.assign({duration:s.duration, easing:s.easing}, extra));
  }

  /* ---------- sound: tiny 8-bit synth, no audio files ---------- */
  let ctx = null, master = null;
  /* mood level: gentle days are quieter and calmer, good days a little louder */
  const LEVELS = {gentle:{gain:.32, confetti:.5}, steady:{gain:.5, confetti:1}, up:{gain:.56, confetti:1.3}};
  let lvl = LEVELS.steady;
  function level(mode){ lvl = LEVELS[mode] || LEVELS.steady; if(master) master.gain.value = lvl.gain; return lvl; }
  function audio(){
    if(!state.settings.sound) return null;
    try{
      if(!ctx){ ctx = new (window.AudioContext||window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = lvl.gain; master.connect(ctx.destination); }
      if(ctx.state==="suspended") ctx.resume();
      return ctx;
    }catch(e){ return null; }
  }
  function tone(freq, at, len, type="square", vol=.06, slideTo){
    const c = ctx, t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t+len);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t+.006);
    g.gain.exponentialRampToValueAtTime(.0001, t+len);
    o.connect(g); g.connect(master); o.start(t); o.stop(t+len+.02);
  }
  const SOUNDS = {
    tap:    ()=>tone(880, 0, .045, "square", .035),
    press:  ()=>tone(220, 0, .07, "square", .05, 440),
    open:   ()=>{ tone(392,0,.07,"square",.045); tone(523,.06,.07,"square",.045); tone(784,.12,.11,"square",.04); },
    close:  ()=>{ tone(659,0,.06,"square",.035); tone(440,.05,.09,"square",.035); },
    pick:   ()=>{ tone(523,0,.05,"square",.045); tone(1046,.05,.09,"triangle",.07); },
    back:   ()=>tone(523, 0, .08, "triangle", .06, 330),
    select: ()=>tone(660, 0, .06, "triangle", .07),
    tick:   ()=>tone(1400, 0, .015, "square", .02),
    yay:    ()=>{ [523,659,784,1046].forEach((f,i)=>tone(f, i*.07, .12, "square", .045)); tone(1568,.3,.25,"triangle",.06); },
    pop:    ()=>tone(300, 0, .09, "triangle", .08, 900),
    log:    ()=>{ tone(196,0,.06,"square",.05); [523,784,1046].forEach((f,i)=>tone(f,.05+i*.06,.1,"square",.045)); },
    ready:  ()=>{ tone(784,0,.08,"triangle",.07); tone(1046,.1,.14,"triangle",.07); },
    whoosh: ()=>tone(900, 0, .12, "triangle", .03, 240),
  };
  function sfx(name){ if(!audio() || !SOUNDS[name]) return; try{ SOUNDS[name](); }catch(e){} }
  /* a single pitched blip, e.g. rising with a value */
  function note(freq, len=.06, type="square", vol=.04){ if(!audio()) return; try{ tone(freq, 0, len, type, vol); }catch(e){} }

  /* ---------- haptics: kept subtle on purpose ---------- */
  const BUZZ = {tap:5, select:8, pick:10, success:[8,50,12], alarm:[25,70,25]};
  function haptic(kind="tap"){
    if(!fx().haptics || !navigator.vibrate) return;
    if(navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // browsers block it before the first tap
    try{ navigator.vibrate(BUZZ[kind]||BUZZ.tap); }catch(e){}
  }

  /* ---------- pixel confetti ---------- */
  let cv = null, cctx = null, parts = [], raf = 0;
  function confetti(x, y, colors, n=36){
    if(!fx().confetti || reduced()) return;
    n = Math.round(n * lvl.confetti);
    if(!cv){
      cv = document.createElement("canvas"); cv.className = "fx-canvas"; cv.setAttribute("aria-hidden","true");
      document.body.appendChild(cv); cctx = cv.getContext("2d");
    }
    const dpr = Math.min(2, devicePixelRatio||1);
    if(cv.width !== innerWidth*dpr){ cv.width = innerWidth*dpr; cv.height = innerHeight*dpr; }
    colors = colors && colors.length ? colors : ["#5B8CFF","#FF5A5F","#FFD23F","#3DDC97","#FFFFFF"];
    for(let i=0;i<n;i++){
      const a = -Math.PI/2 + (Math.random()-.5)*Math.PI*1.1, v = 5 + Math.random()*7;
      parts.push({x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v, s:(Math.random()<.3?6:4),
        c:colors[i%colors.length], life:0, max:45+Math.random()*25, spin:Math.random()<.5});
    }
    if(!raf) raf = requestAnimationFrame(step);
  }
  function step(){
    const dpr = cv.width/innerWidth;
    cctx.setTransform(1,0,0,1,0,0); cctx.clearRect(0,0,cv.width,cv.height);
    cctx.setTransform(dpr,0,0,dpr,0,0);
    parts = parts.filter(p=>p.life<p.max);
    parts.forEach(p=>{
      p.life++; p.vy += .38; p.vx *= .97; p.vy *= .985; p.x += p.vx; p.y += p.vy;
      const fade = p.life > p.max-12 ? (p.max-p.life)/12 : 1;
      cctx.globalAlpha = fade; cctx.fillStyle = p.c;
      // snap to a 2px grid so particles stay crisp and "pixel"
      const w = p.spin && (p.life>>2)%2 ? p.s/2 : p.s;
      cctx.fillRect(Math.round(p.x/2)*2, Math.round(p.y/2)*2, w, p.s);
    });
    cctx.globalAlpha = 1;
    raf = parts.length ? requestAnimationFrame(step) : 0;
    if(!raf) cctx.clearRect(0,0,innerWidth,innerHeight);
  }

  /* ---------- shake ---------- */
  function shake(el){
    if(!fx().shake || reduced() || !el) return;
    el.animate([{transform:"translate(0,0)"},{transform:"translate(-2px,1px)"},{transform:"translate(2px,-1px)"},
      {transform:"translate(-1px,-1px)"},{transform:"translate(0,0)"}], {duration:160, easing:"steps(4,end)"});
  }

  /* ---------- press feedback for any element ---------- */
  function press(el, sound="tap", buzz="tap"){
    sfx(sound); haptic(buzz);
    anim(el, [{transform:"scale(.92)"},{transform:"scale(1)"}], "bouncy");
  }

  /* ---------- count up a number ---------- */
  function countTo(el, to, ms=600, fmt=v=>Math.round(v)){
    if(reduced()){ el.textContent = fmt(to); return; }
    const t0 = performance.now(), from = 0;
    const f = now => { const k = Math.min(1,(now-t0)/ms), e = 1-Math.pow(1-k,3);
      el.textContent = fmt(from+(to-from)*e); if(k<1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }

  return {level, fx, reduced, SPRINGS, anim, sfx, note, haptic, confetti, shake, press, countTo};
})();
