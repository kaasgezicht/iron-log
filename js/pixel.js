"use strict";
/* =======================================================
   PIXEL ENGINE
   - Low-res pixel buffers drawn to <canvas> and scaled up
     with image-rendering: pixelated.
   - Parts are rasterised from shapes (capsules, circles),
     then outlined and shaded automatically, so everything
     shares one consistent pixel-art look.
   - The mascot is a jointed rig (forward kinematics) with a
     hand-drawn head, so new exercise animations are just new
     poses. See PLAN.md.
   ======================================================= */
const Pixel = (() => {

  /* ---------- colours ---------- */
  const hex = h => { h = h.replace("#",""); if(h.length===3) h = h.split("").map(c=>c+c).join("");
    const n = parseInt(h,16); return [n>>16&255, n>>8&255, n&255, 255]; };
  function shade(h, f){ const c = hex(h);
    const m = f<0 ? 0 : 255, k = Math.abs(f);
    return "#"+c.slice(0,3).map(v=>Math.round(v+(m-v)*k).toString(16).padStart(2,"0")).join(""); }

  /* ---------- buffer ---------- */
  class Buf {
    constructor(w,h){ this.w=w; this.h=h; this.px = new Array(w*h).fill(null); }
    get(x,y){ return x<0||y<0||x>=this.w||y>=this.h ? null : this.px[y*this.w+x]; }
    set(x,y,c){ if(x>=0&&y>=0&&x<this.w&&y<this.h&&c) this.px[y*this.w+x]=c; }
  }

  /* A mask is a Set-like Uint8Array of the buffer size. */
  const mask = b => new Uint8Array(b.w*b.h);

  /* distance from point p to segment ab */
  function segDist(px,py,ax,ay,bx,by){
    const dx=bx-ax, dy=by-ay, l=dx*dx+dy*dy;
    let t = l ? ((px-ax)*dx+(py-ay)*dy)/l : 0; t = Math.max(0,Math.min(1,t));
    const qx=ax+t*dx-px, qy=ay+t*dy-py; return [Math.sqrt(qx*qx+qy*qy), t];
  }

  /* Draw a "part": a list of shapes forming one solid piece.
     colorAt(x,y,info) returns a fill colour; then a 1px outline
     ring is drawn around the piece (over whatever is beneath),
     which gives the crisp internal lines of hand-made pixel art. */
  function part(b, shapes, colorAt, outline, opts={}){
    const m = mask(b), info = new Array(b.w*b.h);
    let x0=b.w,y0=b.h,x1=0,y1=0;
    shapes.forEach((s,si)=>{
      const r = s.r, pad = Math.ceil(r)+1;
      const bx0 = Math.max(0,Math.floor(Math.min(s.x1,s.x2??s.x1)-pad)), bx1 = Math.min(b.w-1,Math.ceil(Math.max(s.x1,s.x2??s.x1)+pad));
      const by0 = Math.max(0,Math.floor(Math.min(s.y1,s.y2??s.y1)-pad)), by1 = Math.min(b.h-1,Math.ceil(Math.max(s.y1,s.y2??s.y1)+pad));
      for(let y=by0;y<=by1;y++) for(let x=bx0;x<=bx1;x++){
        const [d,t] = segDist(x+.5,y+.5,s.x1,s.y1,s.x2??s.x1,s.y2??s.y1);
        if(d<=r){
          if(s.cut && s.cut(x,y)) continue;
          const i=y*b.w+x; m[i]=1;
          if(!info[i] || s.z>=(info[i].z||0)) info[i]={s:si,t,d,z:s.z||0};
          x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
        }
      }
    });
    if(x1<x0) return m;
    // outline ring (8-neighbour for chunky, 4-neighbour for thin)
    if(outline){
      const N = opts.thin ? [[1,0],[-1,0],[0,1],[0,-1]] : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
      for(let y=y0-1;y<=y1+1;y++) for(let x=x0-1;x<=x1+1;x++){
        if(x<0||y<0||x>=b.w||y>=b.h || m[y*b.w+x]) continue;
        for(const [dx,dy] of N){ const xx=x+dx, yy=y+dy;
          if(xx>=0&&yy>=0&&xx<b.w&&yy<b.h&&m[yy*b.w+xx]){ b.set(x,y,outline); break; } }
      }
    }
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
      const i=y*b.w+x; if(!m[i]) continue;
      // light from top-left: pixels whose lower/right neighbour is outside get the shadow tone
      const edge = !m[i+b.w] || (x+1<b.w && !m[i+1] && !m[i+b.w+1]);
      const top  = y>0 && !m[i-b.w];
      b.set(x,y,colorAt(x,y,info[i],{edge,top}));
    }
    return m;
  }

  /* text sprite: rows of characters mapped through a palette */
  function stamp(b, rows, pal, ox, oy, flip){
    const w = rows[0].length;
    rows.forEach((row,y)=>{ for(let x=0;x<row.length;x++){
      const ch = row[flip ? w-1-x : x]; if(ch==="." || ch===" ") continue;
      b.set(Math.round(ox)+x, Math.round(oy)+y, pal[ch]);
    }});
  }

  /* paint a buffer onto a canvas (1 canvas px per pixel; CSS scales it) */
  function paint(canvas, b){
    if(canvas.width!==b.w || canvas.height!==b.h){ canvas.width=b.w; canvas.height=b.h; }
    const ctx = canvas.getContext("2d"), img = ctx.createImageData(b.w,b.h), d = img.data, cache = {};
    for(let i=0;i<b.px.length;i++){ const c=b.px[i]; if(!c) continue;
      const v = cache[c] || (cache[c]=hex(c)); d[i*4]=v[0]; d[i*4+1]=v[1]; d[i*4+2]=v[2]; d[i*4+3]=v[3]; }
    ctx.putImageData(img,0,0);
  }

  /* =====================================================
     MASCOT: "Pip"
     ===================================================== */
  const PIP = {
    name: "Pip",
    pal: {
      o:"#1B1F27",                       // outline
      h:"#7A4A2A", H:"#55311B",          // hair
      b:"#FF5A5F", B:"#C83A44",          // headband
      s:"#F7C9A0", S:"#E09A70",          // skin
      e:"#1B1F27", w:"#FFFFFF",          // eyes
      c:"#F58C8C",                       // cheeks
      m:"#9C2F3C", t:"#FF8FA0",          // mouth, tongue
      shirt:"#5B8CFF", shirtD:"#3E66D6",
      shorts:"#2E3646", shortsD:"#1F2531",
      shoe:"#FFFFFF", shoeD:"#C9D2DC", sole:"#FF5A5F"
    },
    // head sprites, 16 wide, symmetric. Anchor: neck sits under columns 7-8.
    head: {
      normal: [
        "........oo......",
        ".......ohho.....",
        ".....oooohooo...",
        "...oohhhhhhoo...",
        "..ohhhhhhhhhho..",
        ".ohhhhhhhhhhhho.",
        ".obbbbbbbbbbbbo.",
        "obBBBBBBBBBBBBbo",
        "ohhsssssssssShho",
        "ohsssssssssssSho",
        "ossswesssswessSo",
        "ossseesssseessSo",
        "osccsssmmsssccSo",
        ".oSssssssssssSo.",
        "..oSSssssssSSo..",
        "...oooooooooo..."
      ],
    },
    dims: { upper:4.2, fore:4, thigh:4.2, shin:4, torso:7, shoulderW:4.7, hipW:2.2, armR:1.5, legR:1.7, torsoR:3.6 }
  };

  /* Build the face variants from the base head so they stay aligned. */
  function headRows(m, face){
    const rows = m.head.normal.slice();
    const put = (r, col, str) => { rows[r] = rows[r].slice(0,col) + str + rows[r].slice(col+str.length); };
    // eyes: rows 10-11, columns 4-5 and 10-11. Mouth: row 12, columns 7-8.
    if(face==="blink"){ put(10,4,"ss"); put(10,10,"ss"); put(11,4,"ee"); put(11,10,"ee"); }
    if(face==="happy"){ put(10,4,"ee"); put(10,10,"ee"); put(11,3,"essesss"); put(11,9,"esse");
      put(12,6,"mmmm"); put(13,7,"tt"); }
    if(face==="effort"){ put(10,4,"es"); put(10,10,"se"); put(11,4,"ee"); put(11,10,"ee"); put(12,6,"mmmm"); }
    if(face==="o"){ put(12,7,"mm"); put(13,7,"mm"); }
    return rows;
  }

  /* --- rig ---
     A pose is a set of angles in degrees.
     Front view: 0 = limb pointing straight down, positive = away from the body.
     Fields: x,y (hip centre, buffer px), lean (torso tilt, + = to the right),
     la/le (left upper arm / elbow bend), ra/re, ll/lk (left thigh / knee bend), rl/rk,
     hy (extra head offset y), face. */
  function limb(ox, oy, side, a1, a2, l1, l2){
    const r1 = a1*Math.PI/180, r2 = (a1+a2)*Math.PI/180;
    const ex = ox + Math.sin(r1)*l1*side, ey = oy + Math.cos(r1)*l1;
    const hx = ex + Math.sin(r2)*l2*side, hy = ey + Math.cos(r2)*l2;
    return [ex,ey,hx,hy];
  }

  function drawMascot(b, pose, m=PIP){
    const P = m.pal, D = m.dims, o = P.o;
    const hipX = pose.x, hipY = pose.y;
    const lean = (pose.lean||0)*Math.PI/180;
    const neckX = hipX + Math.sin(lean)*D.torso, neckY = hipY - Math.cos(lean)*D.torso;
    const shY = neckY + 1.6;
    const shLX = neckX - D.shoulderW, shRX = neckX + D.shoulderW;

    // legs
    const legs = [-1,1].map(side=>{
      const hx = hipX + side*D.hipW, a = side<0 ? pose.ll : pose.rl, k = side<0 ? pose.lk : pose.rk;
      // knee bends "forward" (towards the viewer) so in front view it reads as the leg shortening
      const [kx,ky,fx,fy] = limb(hx, hipY, side, a||0, -(k||0)*0.5, D.thigh, D.shin - (k||0)/60);
      return {hx,kx,ky,fx,fy,side};
    });
    legs.forEach(L=>{
      part(b, [
        {x1:L.hx,y1:hipY,x2:L.kx,y2:L.ky,r:D.legR},
        {x1:L.kx,y1:L.ky,x2:L.fx,y2:L.fy,r:D.legR-.2}
      ], (x,y,inf,e)=> inf.s===0 && inf.t<.55 ? (e.edge?P.shortsD:P.shorts) : (e.edge?P.S:P.s), o);
    });
    // shoes
    legs.forEach(L=>{
      part(b, [{x1:L.fx-0.2+L.side*0.3,y1:L.fy+0.6,x2:L.fx+L.side*1.6,y2:L.fy+0.8,r:1.4}],
        (x,y,inf,e)=> y>=Math.round(L.fy+1.6) ? P.sole : (e.edge?P.shoeD:P.shoe), o);
    });
    // pelvis / shorts
    part(b, [{x1:hipX-D.hipW,y1:hipY-.3,x2:hipX+D.hipW,y2:hipY-.3,r:2.3}],
      (x,y,inf,e)=> e.edge?P.shortsD:P.shorts, o);
    // torso
    part(b, [{x1:hipX+Math.sin(lean)*1.2,y1:hipY-1.6,x2:neckX,y2:neckY+1.4,r:D.torsoR}],
      (x,y,inf,e)=> e.edge?P.shirtD:P.shirt, o);
    // arms (drawn after torso so they overlap it)
    [[-1,shLX,pose.la,pose.le],[1,shRX,pose.ra,pose.re]].forEach(([side,sx,a,eb])=>{
      const [ex,ey,hx,hy] = limb(sx, shY, side, a||0, eb||0, D.upper, D.fore);
      part(b, [
        {x1:sx,y1:shY,x2:ex,y2:ey,r:D.armR+.25},
        {x1:ex,y1:ey,x2:hx,y2:hy,r:D.armR},
        {x1:hx,y1:hy,r:D.armR+.35,z:1}
      ], (x,y,inf,e)=> inf.s===0 && inf.t<.6 ? (e.edge?P.shirtD:P.shirt) : (e.edge?P.S:P.s), o);
      if(pose.hold) pose.hold(b, hx, hy, side);
    });
    // head
    const rows = headRows(m, pose.face||"normal");
    stamp(b, rows, P, neckX - 8 + (pose.hx||0), neckY - rows.length + 2.5 + (pose.hy||0), false);
    return {neckX, neckY};
  }

  /* --- animation clips: keyframes {t (0-1), pose}; looped --- */
  const lerp = (a,b,t)=>a+(b-a)*t;
  const ease = t => t<.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2;
  function samplePose(clip, phase){
    const k = clip.keys; let i = 0;
    while(i<k.length-1 && phase>=k[i+1].t) i++;
    const A = k[i], B = k[(i+1)%k.length];
    const span = (i+1<k.length ? B.t : 1+k[0].t) - A.t;
    const t = clip.linear ? (phase-A.t)/span : ease((phase-A.t)/span);
    const p = {};
    for(const key in A.p){ const a=A.p[key], bb=B.p[key];
      p[key] = typeof a==="number" && typeof bb==="number" ? lerp(a,bb,t) : (t<.5?a:bb); }
    return p;
  }

  const STAND = {x:15,y:27,lean:0,la:6,le:4,ra:6,re:4,ll:4,lk:0,rl:4,rk:0,hy:0,face:"normal"};
  const pose = o => Object.assign({}, STAND, o);
  const CLIPS = {
    idle:  {dur:1800, keys:[{t:0,p:pose({})},{t:.5,p:pose({y:27.6,la:8,ra:8,le:8,re:8,hy:.4})}]},
    wave:  {dur:900, keys:[
      {t:0,  p:pose({ra:150,re:-30,la:10,lean:-2})},
      {t:.5, p:pose({ra:140,re:20,la:12,lean:-3,y:27.4})}]},
    cheer: {dur:700, keys:[
      {t:0,  p:pose({y:28.6,la:22,ra:22,le:-30,re:-30,lk:40,rk:40,ll:14,rl:14,lean:0,face:"happy"})},
      {t:.35,p:pose({y:23,la:160,ra:160,le:-10,re:-10,ll:8,rl:8,lk:0,rk:0,face:"happy",hy:-.5})},
      {t:.68,p:pose({y:25,la:150,ra:150,le:0,re:0,ll:6,rl:6,face:"happy"})},
      {t:.86,p:pose({y:27,la:60,ra:60,le:30,re:30,ll:8,rl:8,lk:10,rk:10,face:"happy"})}]},
  };

  /* =====================================================
     ICONS (exercise pictograms), rasterised + outlined
     ===================================================== */
  const IRON = "#454D59", IRONL = "#6E7885", IRONH = "#A5AFBA";
  function icon(kind, color){
    const b = new Buf(20,20), o = "#1B1F27", c = color||"#5B8CFF", cd = shade(c,-.3);
    const metal = (x,y,inf,e)=> e.top ? IRONH : e.edge ? IRON : IRONL;
    const accent = (x,y,inf,e)=> e.edge ? cd : c;
    const fig = (x,y,inf,e)=> inf.s===0 ? (e.edge?"#E09A70":"#F7C9A0") : (e.edge?cd:c);
    if(kind==="kettlebell"){
      part(b,[{x1:10,y1:6.5,r:4.6, cut:(x,y)=>Math.hypot(x+.5-10,y+.5-6.5)<2.4 || y>7}],metal,o);
      part(b,[{x1:10,y1:12.5,r:5.6}],(x,y,inf,e)=> e.top||(x<8&&y<11) ? IRONH : e.edge ? IRON : IRONL,o);
      part(b,[{x1:7,y1:14,x2:13,y2:14,r:.9}],accent,null);
    } else if(kind==="dumbbell"){
      part(b,[{x1:4,y1:10,x2:16,y2:10,r:1.1}],metal,o);
      part(b,[{x1:4,y1:6.5,x2:4,y2:13.5,r:2.1},{x1:16,y1:6.5,x2:16,y2:13.5,r:2.1}],accent,o);
    } else if(kind==="farmer"){
      [5.5,14.5].forEach(x=>{
        part(b,[{x1:x,y1:3,x2:x,y2:8,r:.9}],metal,o);
        part(b,[{x1:x,y1:11,x2:x,y2:15,r:3}],accent,o);
      });
    } else if(kind==="abwheel"){
      part(b,[{x1:3,y1:12,x2:17,y2:12,r:1}],(x,y,inf,e)=>e.edge?"#C9D2DC":"#FFFFFF",o);
      part(b,[{x1:10,y1:12,r:5.6}],accent,o);
      part(b,[{x1:10,y1:12,r:2.2}],metal,o);
    } else if(kind==="pushup"){
      const skin = (x,y,inf,e)=> e.edge?"#E09A70":"#F7C9A0";
      part(b,[{x1:1,y1:17.5,x2:19,y2:17.5,r:.7}],()=>IRONL,null);
      part(b,[{x1:12,y1:12.6,x2:17.5,y2:15.6,r:1.3}],(x,y,inf,e)=>e.edge?"#1F2531":"#2E3646",o);
      part(b,[{x1:6.5,y1:10.6,x2:12.5,y2:12.8,r:1.9}],accent,o);
      part(b,[{x1:7,y1:11,x2:7,y2:16.3,r:1.05}],skin,o);
      part(b,[{x1:3.8,y1:9,r:2.5}],skin,o);
    } else if(kind==="pullup"){
      part(b,[{x1:1,y1:2.5,x2:19,y2:2.5,r:1}],metal,o);
      part(b,[{x1:10,y1:7,r:2.4},{x1:10,y1:9,x2:10,y2:15,r:1.9},{x1:8.5,y1:15,x2:8.5,y2:18.5,r:1},{x1:11.5,y1:15,x2:11.5,y2:18.5,r:1}],fig,o);
      part(b,[{x1:5,y1:3,x2:7.5,y2:9.5,r:1},{x1:15,y1:3,x2:12.5,y2:9.5,r:1}],fig,o);
    } else if(kind==="timer"){
      part(b,[{x1:10,y1:2.5,x2:10,y2:4,r:1.2}],metal,o);
      part(b,[{x1:10,y1:11.5,r:6.6}],(x,y,inf,e)=>e.edge?"#C9D2DC":"#FFFFFF",o);
      part(b,[{x1:10,y1:11.5,x2:10,y2:7.5,r:.6},{x1:10,y1:11.5,x2:12.5,y2:11.5,r:.6}],accent,null);
    }
    return b;
  }
  function iconFor(ex){
    const n = (ex.name||"").toLowerCase();
    if(/kettle|\bkb\b|swing/.test(n)) return "kettlebell";
    if(/push/.test(n)) return "pushup";
    if(/pull|chin/.test(n)) return "pullup";
    if(/farmer|carry|walk/.test(n)) return "farmer";
    if(/ab ?wheel|roll ?out/.test(n)) return "abwheel";
    if(ex.type==="time") return "timer";
    return "dumbbell";
  }

  /* =====================================================
     ANIMATED CANVASES
     ===================================================== */
  const live = new Set();
  let raf = 0;
  function loop(now){
    raf = 0;
    live.forEach(a=>{ if(!a.canvas.isConnected){ live.delete(a); return; } a.tick(now); });
    if(live.size) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if(!raf && live.size) raf = requestAnimationFrame(loop); };

  /* mascot(canvas, {clip, fps, blink}) → controller with .play(name, {once, then}) */
  function mascot(canvas, opts={}){
    const W = 30, H = 38;
    const ctl = {canvas, clip: opts.clip||"idle", start: performance.now(), fps: opts.fps||12,
      lastFrame:-1, nextBlink: performance.now()+1500+Math.random()*2500, blinkUntil:0, once:null,
      still: !!opts.still};
    ctl.play = (name, o={}) => { ctl.clip = name; ctl.start = performance.now(); ctl.once = o.once ? (o.then||"idle") : null;
      ctl.lastFrame = -1; ctl.loops = o.loops||1; kick(); return ctl; };
    ctl.tick = now => {
      const clip = CLIPS[ctl.clip] || CLIPS.idle;
      let el = now - ctl.start;
      if(ctl.once && el >= clip.dur*ctl.loops){ ctl.play(ctl.once); el = 0; return; }
      const reduce = typeof Juice!=="undefined" && Juice.reduced();
      const frame = Math.floor(el / (1000/ctl.fps));
      if(now > ctl.nextBlink){ ctl.blinkUntil = now + 130; ctl.nextBlink = now + 2200 + Math.random()*3200; }
      const blinking = now < ctl.blinkUntil;
      const key = frame + (blinking?"b":"");
      if(key===ctl.lastFrame) return;
      ctl.lastFrame = key;
      const phase = (ctl.still || (reduce && ctl.clip==="idle")) ? 0 : (el % clip.dur) / clip.dur;
      const p = samplePose(clip, Math.floor(phase*clip.dur/(1000/ctl.fps))*(1000/ctl.fps)/clip.dur);
      if(blinking && p.face==="normal") p.face = "blink";
      const b = new Buf(W,H);
      drawMascot(b, p);
      paint(canvas, b);
    };
    live.add(ctl); kick();
    return ctl;
  }

  function drawIcon(canvas, ex){ paint(canvas, icon(iconFor(ex), ex.color)); }

  return {Buf, part, stamp, paint, shade, icon, iconFor, drawIcon, mascot, drawMascot, CLIPS, PIP, pose, samplePose};
})();
