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
      // profile, facing right. Eye: rows 9-10 cols 10-11. Mouth row 12 col 12.
      side: [
        ".......oo.......",
        "......ohho......",
        "....ooohhooo....",
        "...ohhhhhhhhoo..",
        "..ohhhhhhhhhhho.",
        ".obbbbbbbbbbbbbo",
        "obBBBBBBBBBBBBBo",
        "obhhhhsssssssso.",
        "ohhhhhsssssssso.",
        "ohhhhoSssswesso.",
        "ohhhhoSssseessso",
        ".ohhhhossssssSo.",
        ".ohhhhsccsssmso.",
        "..oSSsssssssso..",
        "...oSSSsssSSo...",
        "....ooooooooo..."
      ],
    },
    dims: { upper:4.2, fore:4, thigh:4.2, shin:4, torso:7, shoulderW:4.7, hipW:2.2, armR:1.5, legR:1.7, torsoR:3.6 }
  };

  /* =====================================================
     THE CAST. Every mascot uses Pip's skeleton and face grid
     (eyes at rows 10-11, cols 4-5 / 10-11; mouth row 12,
     cols 7-8; side eye rows 9-10 cols 10-11, mouth row 12
     col 12), so every face and every exercise works for all.
     extra(b, at, layer): add-ons drawn "back" (behind the body)
     or "front" (after the head), with spring lag in at.lag.
     ===================================================== */
  const JUNO = {
    name: "Juno", crop: true, legsCovered: true,
    pal: {
      o:"#1B1F27", h:"#2B2340", H:"#463966", b:"#2EC4B6", B:"#1E9488",
      s:"#E8B48A", S:"#C98B62", e:"#1B1F27", w:"#FFFFFF", c:"#F28C8C", m:"#9C2F3C", t:"#FF8FA0",
      shirt:"#FF6FA8", shirtD:"#D94F87", shorts:"#3B3561", shortsD:"#2A254A",
      shoe:"#FFFFFF", shoeD:"#C9D2DC", sole:"#2EC4B6"
    },
    head: {
      normal: [
        "................",
        ".....oooooo.....",
        "...oohhhhhhoo...",
        "..ohhhhhhhhhho..",
        ".ohhhhhhhhhhhho.",
        ".obbbbbbbbbbbbo.",
        "obBBBBBBBBBBBBbo",
        "ohhhhhhhhhhhhhho",
        "ohhshhhsshhhshho",
        "ohsssssssssssSho",
        "ohsewesssswееsho".replace(/е/g,"e"),
        "ohsseesssseesSho",
        "ohccsssmmsssccho",
        ".ohSssssssssShо.".replace(/о/g,"o"),
        "..ohSSssssSSho..",
        "...oooooooooo..."
      ],
      side: [
        "................",
        "....oooooo......",
        "..oohhhhhhoo....",
        ".ohhhhhhhhhhoo..",
        ".ohhhhhhhhhhhho.",
        ".obbbbbbbbbbbbbo",
        "obBBBBBBBBBBBBBo",
        "ohhhhhhhhhhhhho.",
        "ohhhhhhssssssso.",
        "ohhhhoSssswesso.",
        "ohhhhoSssseessso",
        "ohhhhhossssssSo.",
        "ohhhhhsccsssmso.",
        ".ohhoSssssssso..",
        "..oooSSsssSSo...",
        "....ooooooooo..."
      ],
    },
    dims: { upper:4.1, fore:3.9, thigh:4.2, shin:4, torso:7, shoulderW:4.4, hipW:2.1, armR:1.35, legR:1.55, torsoR:3.3 },
    voice: {f:640, type:"triangle"},
    extra(b, at, layer){
      if(layer!=="back") return;
      const P = this.pal, L = at.lag, sw = Math.sin(at.t*2.4)*.5;
      // a high ponytail with a teal scrunchie; it trails behind every movement
      const p0 = at.view==="side" ? {x:at.hx-6.2, y:at.hy-4.5} : {x:at.hx+5.4, y:at.hy-5};
      const dir = at.view==="side" ? -1 : 1;
      const p1 = {x:p0.x + dir*2.2 - L.x*.5 + sw*.3, y:p0.y + 2.6 - L.y*.4};
      const p2 = {x:p1.x + dir*.9 - L.x*.9 + sw, y:p1.y + 3.2 - L.y*.7};
      part(b, [{x1:p0.x,y1:p0.y,x2:p1.x,y2:p1.y,r:1.7},{x1:p1.x,y1:p1.y,x2:p2.x,y2:p2.y,r:1.25}],
        (x,y,inf,e)=> e.edge ? P.h : (inf.s===0 && inf.t<.3 ? P.H : P.h), P.o);
      part(b, [{x1:p0.x,y1:p0.y,r:1.1}], ()=>P.b, P.o, {thin:true});
    }
  };
  const MISO = {
    name: "Miso",
    pal: {
      o:"#1B1F27", h:"#C96A1E", H:"#C96A1E", b:"#F4A64A", B:"#D9822B",
      s:"#F4A64A", S:"#D9822B", e:"#1B1F27", w:"#FFFFFF", c:"#FFB3B3", m:"#9C2F3C", t:"#FF8FA0",
      z:"#FFF1DC", n:"#FF8FA0",
      shirt:"#2EC4B6", shirtD:"#1E9488", shorts:"#2E3646", shortsD:"#1F2531",
      shoe:"#FFF1DC", shoeD:"#E8D2B0", sole:"#FFB3B3"
    },
    head: {
      normal: [
        ".oo..........oo.",
        ".oSo........oSo.",
        ".oScoooooooocSo.",
        ".osssshhhhsssso.",
        "osssshsshsshssso",
        "osssssssssssssso",
        "osssssssssssssSo",
        "osssssssssssssSo",
        "osssssssssssssSo",
        "osssssssssssssSo",
        "ossswesssswessSo",
        "ossseesnnseessSo",
        "oeczzzzmmzzzzceo",
        ".oSzzzzzzzzzzSo.",
        "..oSSzzzzzzSSo..",
        "...oooooooooo..."
      ],
      side: [
        ".....oo....oo...",
        "....oSco..ocSo..",
        "...oSSSoooSSSo..",
        "..ossshhhhsssso.",
        ".osssshsshsssso.",
        ".ossssssssssssso",
        "osssssssssssssso",
        "osssssssssssssso",
        "oSsssssssssssso.",
        "oSSssssssswesso.",
        "oSSssssssseesso.",
        ".oSsssssssssszno",
        ".oSssssccszzmzo.",
        "..oSSssssszzzo..",
        "...oSSSsszzzo...",
        "....ooooooooo..."
      ],
    },
    dims: { upper:4.1, fore:3.9, thigh:4.2, shin:4, torso:7, shoulderW:4.6, hipW:2.2, armR:1.6, legR:1.8, torsoR:3.8 },
    voice: {f:780, type:"triangle"},
    extra(b, at, layer){
      if(layer!=="back") return;
      const P = this.pal, L = at.lag, sw = Math.sin(at.t*2.2)*1.1;
      // a springy striped tail curling up from the hips
      const d = at.view==="side" ? -1 : 1, hx = at.hipX, hy = at.hipY;
      const p0 = {x:hx + d*2.2, y:hy + .3};
      const p1 = {x:hx + d*5.4 + sw*.4, y:hy - .6};
      const p2 = {x:hx + d*6.6 + sw - L.x*.8, y:hy - 4.2 - L.y*.6};
      const p3 = {x:hx + d*5.6 + sw*1.6 - L.x*1.2, y:hy - 7.4 - L.y};
      part(b, [{x1:p0.x,y1:p0.y,x2:p1.x,y2:p1.y,r:1.25},{x1:p1.x,y1:p1.y,x2:p2.x,y2:p2.y,r:1.25},{x1:p2.x,y1:p2.y,x2:p3.x,y2:p3.y,r:1.15}],
        (x,y,inf,e)=> inf.s===2 && inf.t>.55 ? P.z : ((inf.s + (inf.t>.5?1:0))%2 ? P.h : (e.edge ? P.S : P.s)), P.o);
    }
  };
  const HORN = "#F3E6C8", HORND = "#C9B994";
  const BJORN = {
    name: "Bjørn", legsCovered: true,
    pal: {
      o:"#1B1F27", h:"#D2691E", H:"#A34E14", b:"#A5AFBA", B:"#6E7885",
      s:"#F2B896", S:"#D98F6A", e:"#1B1F27", w:"#FFFFFF", c:"#F28C8C", m:"#6E1F2A", t:"#FF8FA0",
      shirt:"#8B5E3C", shirtD:"#6B4428", shorts:"#3E5C3A", shortsD:"#2C4329",
      shoe:"#5A3A22", shoeD:"#3E2716", sole:"#2A1A10"
    },
    head: {
      normal: [
        "......oooo......",
        "....oobbbboo....",
        "...obbbbbbbbo...",
        "..obbbbbbbbbbo..",
        ".obbbbbbbbbbbbo.",
        ".oBBwBBBBBBwBBo.",
        "ohhhhhhhhhhhhhho",
        "ohhssssssssssHho",
        "ohsssssssssssSho",
        "ohseeesssseeesho",
        "ohsswesssswessho",
        "ohsseesssseesSho",
        "ohhhhhhmmhhhhhho",
        ".ohhhhhhhhhhhHo.",
        "..ohhhhhhhhhHo..",
        "....ohhhhhHo...."
      ],
      side: [
        "......oooo......",
        "....oobbbboo....",
        "...obbbbbbbbo...",
        "..obbbbbbbbbbo..",
        ".obbbbbbbbbbbbo.",
        ".oBBwBBBBBBwBBBo",
        "ohhhhhhhhhhhhho.",
        "ohhhhhsssssssso.",
        "ohhhhhssseeeeso.",
        "ohhhhoSssswesso.",
        "ohhhhoSssseessso",
        "ohhhhhhssssssSo.",
        "ohhhhhhhhhhhmho.",
        ".ohhhhhhhhhhhho.",
        "..ohhhhhhhhhHo..",
        "....ohhhhhHo...."
      ],
    },
    dims: { upper:4.2, fore:4, thigh:4.2, shin:4, torso:7, shoulderW:5.3, hipW:2.5, armR:1.75, legR:1.9, torsoR:4.1 },
    voice: {f:190, type:"sawtooth"},
    extra(b, at, layer){
      const P = this.pal, L = at.lag;
      if(layer==="front"){
        // horns (historically wrong, he knows)
        const hornCol = (x,y,inf,e)=> inf.t>.7 && inf.s===1 ? "#FFFFFF" : e.edge ? HORND : HORN;
        if(at.view==="side"){
          const a = {x:at.hx-1.5, y:at.hy-4.6}, m = {x:at.hx-3.6, y:at.hy-7.4}, t = {x:at.hx-2.6, y:at.hy-10};
          part(b, [{x1:a.x,y1:a.y,x2:m.x,y2:m.y,r:1.2},{x1:m.x,y1:m.y,x2:t.x,y2:t.y,r:.7}], hornCol, P.o);
        } else [-1,1].forEach(d=>{
          const a = {x:at.hx+d*6.3, y:at.hy-3.2}, m = {x:at.hx+d*8.6, y:at.hy-5.6}, t = {x:at.hx+d*8.2, y:at.hy-9.2};
          part(b, [{x1:a.x,y1:a.y,x2:m.x,y2:m.y,r:1.2},{x1:m.x,y1:m.y,x2:t.x,y2:t.y,r:.7}], hornCol, P.o);
        });
        // beard braid with an iron bead, swinging behind the chin
        const c0 = at.view==="side" ? {x:at.hx+1.6, y:at.hy+7.2} : {x:at.hx, y:at.hy+8.2};
        const c1 = {x:c0.x - L.x*.7 + Math.sin(at.t*2)*.3, y:c0.y + 2.4 - L.y*.4};
        part(b, [{x1:c0.x,y1:c0.y,x2:c1.x,y2:c1.y,r:.85}], (x,y,inf,e)=> e.edge ? P.H : P.h, P.o, {thin:true});
        part(b, [{x1:c1.x,y1:c1.y+.6,r:.8}], ()=> "#A5AFBA", P.o, {thin:true});
      }
    }
  };
  const MASCOTS = {pip:PIP, juno:JUNO, miso:MISO, bjorn:BJORN};
  PIP.voice = {f:520, type:"square"};
  const cur = () => MASCOTS[(typeof state!=="undefined" && state.settings && state.settings.mascot) || "pip"] || PIP;
  const noLag = {x:0, y:0};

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
    if(face==="sad"){ put(12,6,"smms"); put(13,5,"sm"); put(13,9,"ms"); put(9,3,"e"); put(9,12,"e"); }
    if(face==="meh"){ put(10,4,"ss"); put(10,10,"ss"); put(11,4,"ee"); put(11,10,"ee"); put(12,6,"mmmm"); }
    if(face==="dizzy"){ put(9,3,"ese"); put(10,3,"ses"); put(11,3,"ese"); put(9,10,"ese"); put(10,10,"ses"); put(11,10,"ese"); put(12,6,"smms"); put(13,6,"mssm"); }
    // signature-move faces: asleep (closed, small mouth), wink, annoyed (half-lidded, flat mouth)
    if(face==="sleep"){ put(10,4,"ss"); put(10,10,"ss"); put(11,4,"ee"); put(11,10,"ee"); put(12,7,"ss"); }
    if(face==="wink"){ put(10,10,"ss"); put(11,10,"ee"); put(12,6,"mmmm"); put(13,7,"tt"); }
    if(face==="annoyed"){ put(10,4,"ee"); put(10,10,"ee"); put(12,6,"mmmm"); }
    return rows;
  }
  /* just the head, for faces in buttons */
  function drawHead(canvas, face, m=cur()){
    const b = new Buf(16,16); stamp(b, headRows(m, face), m.pal, 0, 0, false); paint(canvas, b);
  }
  function sideRows(m, face){
    const rows = m.head.side.slice();
    const put = (r, col, str) => { rows[r] = rows[r].slice(0,col) + str + rows[r].slice(col+str.length); };
    // eye: rows 9-10, cols 10-11. mouth: row 12, col 12
    if(face==="blink"){ put(9,10,"ss"); put(10,10,"ee"); }
    if(face==="happy"){ put(9,10,"ee"); put(10,9,"esse"); put(12,11,"mm"); put(13,11,"t"); }
    if(face==="effort"){ put(9,10,"ee"); put(10,10,"ss"); put(12,11,"mm"); }
    if(face==="o"){ put(12,12,"m"); put(13,11,"m"); }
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

  function drawMascot(b, pose, m=cur()){
    const P = m.pal, D = m.dims, o = P.o;
    const hipX = pose.x, hipY = pose.y;
    const lean = (pose.lean||0)*Math.PI/180;
    const neckX = hipX + Math.sin(lean)*D.torso, neckY = hipY - Math.cos(lean)*D.torso;
    const shY = neckY + 1.6;
    const shLX = neckX - D.shoulderW, shRX = neckX + D.shoulderW;
    const headAt = {view:"front", hx:neckX + (pose.hx||0), hy:neckY - 5.5 + (pose.hy||0), hipX, hipY, lag:pose.lag||noLag, t:pose.t||0};
    if(pose.bar!=null){ // pull-up bar, behind everything
      part(b, [{x1:-2,y1:pose.bar,x2:b.w+2,y2:pose.bar,r:1}], (x,y,inf,e)=> e.top ? IRONH : e.edge ? IRON : IRONL, o);
    }

    if(m.extra) m.extra(b, headAt, "back");
    // legs
    const legs = [-1,1].map(side=>{
      const hx = hipX + side*D.hipW, a = side<0 ? pose.ll : pose.rl, k = side<0 ? pose.lk : pose.rk;
      // knee bends "forward" (towards the viewer) so in front view it reads as the leg shortening
      const ft = side<0 ? pose.lf : pose.rf;   // a foot target keeps the foot planted (squats): knees go out
      const [kx,ky,fx,fy] = ft ? ik(hx, hipY, ft.x, ft.y, D.thigh, D.shin, side>0)
        : limb(hx, hipY, side, a||0, -(k||0)*0.5, D.thigh, D.shin - (k||0)/60);
      return {hx,kx,ky,fx,fy,side};
    });
    legs.forEach(L=>{
      part(b, [
        {x1:L.hx,y1:hipY,x2:L.kx,y2:L.ky,r:D.legR},
        {x1:L.kx,y1:L.ky,x2:L.fx,y2:L.fy,r:D.legR-.2}
      ], (x,y,inf,e)=> m.legsCovered || (inf.s===0 && inf.t<.55) ? (e.edge?P.shortsD:P.shorts) : (e.edge?P.S:P.s), o);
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
      (x,y,inf,e)=> m.crop && inf.t<.2 ? (e.edge?P.S:P.s) : (e.edge?P.shirtD:P.shirt), o);
    // arms (drawn after torso so they overlap it); pose.armFront: that arm goes over the head (paw to mouth, horn)
    if(pose.gob!=null) frontBell(b, neckX, neckY + pose.gob, pose.kb||2.6, o);   // under the hands, over the shirt
    const arms = [[-1,shLX,pose.la,pose.le],[1,shRX,pose.ra,pose.re]];
    const drawArm = ([side,sx,a,eb])=>{
      // fk < 1 foreshortens the forearm (pointing toward the viewer, e.g. mid-curl)
      // goblet hold: both hands on the bell's horns at the chest
      const al = pose.al||1, tgt = pose.gob!=null ? {x:neckX + side*1.5, y:neckY + pose.gob} : side<0 ? pose.lh : pose.rh;
      const carrying = pose.carry===side;
      // a hand target (e.g. gripping a bar) is reached with IK; elbows point outward
      const [ex,ey,hx,hy] = tgt ? ik(sx, shY, tgt.x, tgt.y, D.upper*al, D.fore*al, side>0)
        : limb(sx, shY, side, a||0, eb||0, D.upper*al, D.fore*al*(pose.fk==null?1:pose.fk));
      // one-handed carry: the bell hangs straight down from the hand, drawn first so the fist wraps the handle
      if(carrying) frontBell(b, hx, hy, pose.kb||3, o);
      part(b, [
        {x1:sx,y1:shY,x2:ex,y2:ey,r:D.armR+.25},
        {x1:ex,y1:ey,x2:hx,y2:hy,r:D.armR},
        {x1:hx,y1:hy,r:D.armR+.35,z:1}
      ], (x,y,inf,e)=> inf.s===0 && inf.t<.6 ? (e.edge?P.shirtD:P.shirt) : (e.edge?P.S:P.s), o);
      if(pose.hold) pose.hold(b, hx, hy, side);
      if(pose.db){
        part(b, [{x1:hx-1.8,y1:hy+.3,x2:hx+1.8,y2:hy+.3,r:.6}], (x,y,inf,e)=> e.edge?IRON:IRONL, o);
        part(b, [{x1:hx-2,y1:hy-.4,x2:hx-2,y2:hy+1,r:1.1},{x1:hx+2,y1:hy-.4,x2:hx+2,y2:hy+1,r:1.1}],
          (x,y,inf,e)=> e.top ? IRONH : e.edge ? IRON : IRONL, o);
      }
    };
    arms.forEach(A => { if(A[0]!==pose.armFront) drawArm(A); });
    // head
    const rows = headRows(m, pose.face||"normal");
    stamp(b, rows, P, neckX - 8 + (pose.hx||0), neckY - rows.length + 2.5 + (pose.hy||0), false);
    if(m.extra) m.extra(b, headAt, "front");
    arms.forEach(A => { if(A[0]===pose.armFront) drawArm(A); });
    return {neckX, neckY};
  }

  function frontBell(b, hx, hy, R, o){
    const cy = hy + .9 + R;
    // handle: two horns from the fist down into the bell
    part(b, [{x1:hx-1.5,y1:hy,x2:hx+1.5,y2:hy,r:.8},{x1:hx-1.5,y1:hy,x2:hx-R*.55,y2:cy-R*.6,r:.8},{x1:hx+1.5,y1:hy,x2:hx+R*.55,y2:cy-R*.6,r:.8}],
      (x,y,inf,e)=> e.edge?IRON:IRONL, o);
    part(b, [{x1:hx,y1:cy,r:R}], (x,y,inf,e)=> e.top ? IRONH : e.edge ? IRON : IRONL, o);
  }

  /* --- side view rig (facing right) ---
     Angles in degrees, world frame: 0 = pointing straight down, + = forward (to the right).
     Pose: x,y hip; lean (torso, + = forward); na/ne near arm + elbow flex; fa/fe far arm;
     nf/ff feet {x,y} (knees are solved with IK so feet stay planted);
     kb: kettlebell radius (drawn in both hands); face; hx/hy head offset. */
  const DEG = Math.PI/180;
  function ik(ax,ay,bx,by,l1,l2,bendFwd){
    let dx=bx-ax, dy=by-ay, d=Math.hypot(dx,dy);
    const max = l1+l2-0.05; if(d>max){ bx = ax+dx/d*max; by = ay+dy/d*max; dx=bx-ax; dy=by-ay; d=max; }
    const a = Math.acos(Math.max(-1,Math.min(1,(l1*l1+d*d-l2*l2)/(2*l1*d))));
    const base = Math.atan2(dy,dx), s = bendFwd ? -1 : 1;
    const kx = ax+Math.cos(base+s*a)*l1, ky = ay+Math.sin(base+s*a)*l1;
    return [kx,ky,bx,by];
  }
  const darkPal = {};
  function farPal(P){ if(!darkPal[P.s]){ const d={}; for(const k in P) d[k] = k==="o"?P.o:shade(P[k],-.16); darkPal[P.s]=d; } return darkPal[P.s]; }

  function drawSide(b, pose, m=cur()){
    const P = m.pal, D = m.dims, o = P.o, F = farPal(P);
    const hipX = pose.x, hipY = pose.y, lean = (pose.lean||0)*DEG;
    const tl = D.torso*0.95;
    const neckX = hipX + Math.sin(lean)*tl, neckY = hipY - Math.cos(lean)*tl;
    const shX = neckX - Math.sin(lean)*1.6, shY = neckY + Math.cos(lean)*1.6;
    const nf = pose.nf || {x:hipX+.5, y:hipY+8}, ff = pose.ff || {x:hipX-.8, y:hipY+8};
    const hcx0 = neckX + Math.sin(lean)*4.6, hcy0 = neckY - Math.cos(lean)*4.6;
    const headAt = {view:"side", hx:hcx0 + .5 + (pose.hx||0), hy:hcy0 - .4 + (pose.hy||0), hipX, hipY, lag:pose.lag||noLag, t:pose.t||0};
    if(m.extra) m.extra(b, headAt, "back");

    const leg = (foot, C) => {
      const hx = hipX, hy = hipY + .4;
      const [kx,ky,ax,ay] = ik(hx,hy,foot.x,foot.y,D.thigh,D.shin,true);
      part(b, [{x1:hx,y1:hy,x2:kx,y2:ky,r:D.legR+.1},{x1:kx,y1:ky,x2:ax,y2:ay,r:D.legR-.2}],
        (x,y,inf,e)=> m.legsCovered || (inf.s===0 && inf.t<.55) ? (e.edge?C.shortsD:C.shorts) : (e.edge?C.S:C.s), o);
      // shoe: 0 = pointing forward on the floor, 70 = on the toes (plank), 180 = pointing back (kneeling)
      const sa = (pose.shoeA||0)*DEG, sx = Math.cos(sa), sy = Math.sin(sa);
      part(b, [{x1:ax-.4*sx,y1:ay+.5,x2:ax+2.2*sx,y2:ay+.5+2.2*sy,r:1.35}],
        (x,y,inf,e)=> (!pose.shoeA && y>=Math.round(ay+1.6)) ? C.sole : (e.edge?C.shoeD:C.shoe), o);
    };
    const al = pose.al||1;
    // ab wheel: hands sit on a wheel that rolls on the floor; the arm angle follows from shoulder height
    let wheel = null;
    if(pose.wheel){
      const R = pose.wheel, wy = (pose.floor||36.8) - R, L = (D.upper+D.fore)*al*.97;
      const dy = wy - shY, a = dy>=L ? 0 : Math.acos(Math.max(-1, dy/L));
      wheel = {x: shX + Math.sin(a)*L, y: wy, R};
    }
    const arm = (a, eb, C, len=al, tgt) => {
      let ex, ey, hx, hy, r2;
      if(tgt){ [ex,ey,hx,hy] = ik(shX, shY, tgt.x, tgt.y, D.upper*len, D.fore*len, !!pose.elbowFwd); r2 = Math.atan2(hx-ex, hy-ey); }
      else {
        const r1 = a*DEG; r2 = (a+(eb||0))*DEG;
        ex = shX + Math.sin(r1)*D.upper*len; ey = shY + Math.cos(r1)*D.upper*len;
        hx = ex + Math.sin(r2)*D.fore*len; hy = ey + Math.cos(r2)*D.fore*len;
      }
      part(b, [{x1:shX,y1:shY,x2:ex,y2:ey,r:D.armR+.25},{x1:ex,y1:ey,x2:hx,y2:hy,r:D.armR},{x1:hx,y1:hy,r:D.armR+.35,z:1}],
        (x,y,inf,e)=> inf.s===0 && inf.t<.6 ? (e.edge?C.shirtD:C.shirt) : (e.edge?C.S:C.s), o);
      return [hx,hy,r2];
    };
    const nh = wheel ? {x:wheel.x, y:wheel.y} : pose.nh, fh = wheel ? {x:wheel.x-.6, y:wheel.y} : pose.fh;
    leg(ff, F);
    if(pose.fa!=null || fh) arm(pose.fa, pose.fe, F, al, fh);
    part(b, [{x1:hipX-.3,y1:hipY-.2,x2:hipX+.6,y2:hipY-.2,r:2.6}], (x,y,inf,e)=> e.edge?P.shortsD:P.shorts, o);
    part(b, [{x1:hipX+Math.sin(lean)*1.4,y1:hipY-Math.cos(lean)*1.4,x2:neckX,y2:neckY+Math.cos(lean)*1.1,r:D.torsoR-.2}],
      (x,y,inf,e)=> m.crop && inf.t<.2 ? (e.edge?P.S:P.s) : (e.edge?P.shirtD:P.shirt), o);
    // the head follows the line of the spine, so a hip hinge reads clearly
    const rows = sideRows(m, pose.face||"normal");
    const hcx = neckX + Math.sin(lean)*4.6, hcy = neckY - Math.cos(lean)*4.6;
    stamp(b, rows, P, hcx - 7.5 + (pose.hx||0), hcy - 8.4 + (pose.hy||0), false);
    if(m.extra) m.extra(b, headAt, "front");
    // arms + bell pass between the legs in a hike: then the near leg covers them
    const inner = (pose.inner||0) >= .5;
    if(!inner) leg(nf, P);
    if(pose.kb){
      // the bell hangs from the hands along the line of the arms
      const r2 = (pose.na + (pose.ne||0))*DEG;
      const hx = shX + Math.sin(pose.na*DEG)*D.upper + Math.sin(r2)*D.fore, hy = shY + Math.cos(pose.na*DEG)*D.upper + Math.cos(r2)*D.fore;
      // swinging: the bell follows the arms; held still (kbDown) it hangs straight down
      const bd = pose.kbDown!=null ? lerp(r2, 0, pose.kbDown) : r2;
      const ux = Math.sin(bd), uy = Math.cos(bd), R = pose.kb;
      const cx = hx + ux*(R+1.2), cy = hy + uy*(R+1.2);
      part(b, [{x1:hx-uy*1.2,y1:hy+ux*1.2,x2:hx+uy*1.2,y2:hy-ux*1.2,r:.9},{x1:hx+ux*.4,y1:hy+uy*.4,x2:cx,y2:cy,r:R*.55}],
        (x,y,inf,e)=> e.edge?IRON:IRONL, o);
      part(b, [{x1:cx,y1:cy,r:R}], (x,y,inf,e)=> e.top ? IRONH : e.edge ? IRON : IRONL, o);
    }
    if(wheel){
      // arm first, then the wheel over it, then the hand on the handle: the wheel stays readable
      arm(pose.na, pose.ne, P, al, nh);
      const W = wheel, spin = -W.x / W.R;
      part(b, [{x1:W.x,y1:W.y,r:W.R}], (x,y,inf,e)=> e.top ? "#FF8A8E" : e.edge ? "#C83A44" : "#FF5A5F", o);
      part(b, [{x1:W.x,y1:W.y,r:W.R*.42}], ()=> IRONL, null);
      b.set(Math.round(W.x + Math.cos(spin)*W.R*.72 - .5), Math.round(W.y + Math.sin(spin)*W.R*.72 - .5), "#FFFFFF");
      part(b, [{x1:W.x,y1:W.y-.2,r:1.25}], (x,y,inf,e)=> e.edge?P.S:P.s, o, {thin:true});
    }
    else if(pose.na!=null || nh) arm(pose.na, pose.ne, P, al, nh);
    if(inner) leg(nf, P);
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
      if(typeof a==="number" && typeof bb==="number") p[key] = lerp(a,bb,t);
      else if(a && bb && typeof a==="object") p[key] = {x:lerp(a.x,bb.x,t), y:lerp(a.y,bb.y,t)};
      else p[key] = t<.5?a:bb; }
    return p;
  }

  const STAND = {x:15,y:27,lean:0,la:6,le:4,ra:6,re:4,ll:4,lk:0,rl:4,rk:0,hy:0,face:"normal"};
  const pose = o => Object.assign({}, STAND, o);
  const SIDE = {view:"side", x:18, y:27, lean:2, na:4, ne:4, fa:2, fe:4, nf:{x:18.6,y:35}, ff:{x:17.2,y:35}, face:"normal"};
  const side = o => Object.assign({}, SIDE, o);
  /* ----- bodyweight poses, built from geometry so the body line stays true ----- */
  const FLOOR = 36.8;
  // push-up: feet, hips and shoulders on one straight line at angle th (deg above the floor); hands planted
  const PUSH_FOOT = {x:4, y:35.4}, PUSH_HAND = {x:15.8, y:FLOOR-1.7};
  function plank(th, o={}){
    const r = th*DEG, L = 8.0;
    const x = PUSH_FOOT.x + Math.cos(r)*L, y = PUSH_FOOT.y - Math.sin(r)*L - .4;
    return side(Object.assign({x, y, lean:90-th, nf:{...PUSH_FOOT}, ff:{x:PUSH_FOOT.x-.8, y:PUSH_FOOT.y},
      nh:{...PUSH_HAND}, fh:{x:PUSH_HAND.x-.8, y:PUSH_HAND.y}, al:.9, shoeA:70, na:null, fa:null}, o));
  }
  // ab wheel: kneeling, knee on the floor as a pivot; th = thigh angle from vertical
  const KNEE = {x:11.5, y:FLOOR-1.6}, AB_FOOT = {x:7.4, y:FLOOR-1.3};
  function kneel(th, lean, o={}){
    const r = th*DEG, x = KNEE.x + Math.sin(r)*4.2, y = KNEE.y - Math.cos(r)*4.2 - .4;
    return side(Object.assign({x, y, lean, nf:{...AB_FOOT}, ff:{x:AB_FOOT.x-.8, y:AB_FOOT.y}, wheel:3.4, floor:FLOOR,
      al:.98, shoeA:180, na:null, fa:null}, o));
  }
  // pull-up (front view, taller canvas): hands fixed on the bar, long cartoon arms
  const BAR = 17, GRIP = 9.6;
  function hang(lift, o={}){
    const hipY = 38.8 - lift;
    return pose(Object.assign({x:20, y:hipY, bar:BAR, al:1.96, lh:{x:20-GRIP, y:BAR+.6}, rh:{x:20+GRIP, y:BAR+.6},
      ll:3, rl:3, lk:18, rk:18}, o));
  }

  // squat (front view): d = depth 0..1
  const SQ_FOOT = 4.8;
  function squat(d, o={}){
    const x = 20, fy = 35.2;
    return pose(Object.assign({x, y:27 + d*4.6, lf:{x:x-SQ_FOOT, y:fy}, rf:{x:x+SQ_FOOT, y:fy},
      la:8 + d*44, ra:8 + d*44, le:2 - d*150, re:2 - d*150, hy:d*.6}, o));
  }

  // one-handed farmer walk (suitcase carry), front view, walking toward you.
  // s = -1: bell in the hand on screen-left (mirror view: your left hand), +1: screen-right.
  // Torso stays tall with a small counter-lean away from the bell; the free arm floats out for balance.
  function suitcase(s, o={}){
    const bell = {a:14, e:-2}, free = {a:30, e:14};
    const L = s<0 ? bell : free, R = s<0 ? free : bell;
    return pose(Object.assign({x:20, lean:-s*3.5, carry:s, kb:2.6, la:L.a, le:L.e, ra:R.a, re:R.e,
      lf:{x:17.8, y:35.2}, rf:{x:22.2, y:35.2}, hx:-s*.3}, o));
  }
  function carryWalk(s){
    const lift = {y:33.4}, fr = s<0 ? 2 : -2;   // free arm swings a little with each step
    const P = (o)=>suitcase(s, o), fa = s<0 ? "ra" : "la";
    return {dur:860, keys:[
      {t:0,   p:P({y:27.2})},
      {t:.25, p:P({y:26.6, x:20.5, lf:{x:18, ...lift}, [fa]:30+fr})},
      {t:.5,  p:P({y:27.2})},
      {t:.75, p:P({y:26.6, x:19.5, rf:{x:22, ...lift}, [fa]:30-fr})}]};
  }

  const CLIPS = {
    pushHold: {dur:2000, keys:[{t:0,p:plank(32)},{t:.5,p:plank(31,{hy:.3})}]},
    // lower with control, a short pause, then press up
    pushUp: {dur:1000, keys:[
      {t:0,   p:plank(32)},
      {t:.45, p:plank(7.5, {hy:-3.6, face:"effort"})},
      {t:.55, p:plank(7.5, {hy:-3.6, face:"effort"})},
      {t:.85, p:plank(31)}]},
    abHold: {dur:2000, keys:[{t:0,p:kneel(0, 45)},{t:.5,p:kneel(0, 46, {hy:.3})}]},
    // roll out slowly with a flat back, roll back in by pulling with the abs
    abRoll: {dur:1800, keys:[
      {t:0,   p:kneel(0, 45)},
      {t:.45, p:kneel(50, 78, {hy:-3, face:"effort"})},
      {t:.55, p:kneel(50, 78, {hy:-3, face:"effort"})},
      {t:.9,  p:kneel(2, 47)}]},
    pullHang: {dur:2200, keys:[{t:0,p:hang(0)},{t:.5,p:hang(.4,{lk:22,rk:22})}]},
    // dead hang → chin over the bar, controlled lowering
    pullUp: {dur:1300, keys:[
      {t:0,   p:hang(0)},
      {t:.4,  p:hang(16, {face:"effort", lk:26, rk:26, ll:6, rl:6})},
      {t:.52, p:hang(16, {face:"happy", lk:26, rk:26, ll:6, rl:6})},
      {t:.9,  p:hang(.6)}]},
    dbHold: {dur:1800, keys:[{t:0,p:pose({x:20,la:12,ra:12,le:2,re:2,db:1})},{t:.5,p:pose({x:20,y:27.5,la:13,ra:13,le:4,re:4,db:1,hy:.4})}]},
    dbCurl: {dur:1100, keys:[
      {t:0,  p:pose({x:20,la:12,ra:12,le:2,re:2,fk:1,db:1})},
      {t:.2, p:pose({x:20,la:10,ra:10,le:-10,re:-10,fk:.2,db:1,face:"effort"})},
      {t:.42,p:pose({x:20,la:8,ra:8,le:-172,re:-172,fk:.9,db:1,face:"effort"})},
      {t:.56,p:pose({x:20,la:8,ra:8,le:-174,re:-174,fk:.9,db:1,face:"effort"})},
      {t:.78,p:pose({x:20,la:10,ra:10,le:-10,re:-10,fk:.2,db:1})}]},
    kbHold: {dur:1800, keys:[{t:0,p:side({kb:3, na:10, fa:10, ne:62, fe:62, kbDown:1})},{t:.5,p:side({kb:3, y:27.4, na:11, fa:11, ne:60, fe:60, kbDown:1, hy:.3})}]},
    // Hardstyle swing: hike (hips back, shins vertical-ish, bell behind the knees) → hip snap →
    // float at chest height with straight arms → let it fall back into the hinge.
    kbSwing: {dur:1150, keys:[
      {t:0,   p:side({x:14.2, y:28.6, lean:64, na:-24, ne:0, fa:-24, fe:0, kb:3, face:"effort", inner:1})},
      {t:.24, p:side({x:16.4, y:27.6, lean:30, na:22, ne:0, fa:22, fe:0, kb:3, face:"effort", inner:0})},
      {t:.40, p:side({x:18.4, y:26.9, lean:-4, na:80, ne:0, fa:80, fe:0, kb:3, face:"normal"})},
      {t:.52, p:side({x:18.4, y:26.9, lean:-3, na:92, ne:0, fa:92, fe:0, kb:3, face:"o"})},
      {t:.72, p:side({x:17.6, y:27.1, lean:6, na:38, ne:0, fa:38, fe:0, kb:3, face:"normal"})},
      {t:.88, p:side({x:15.4, y:28.1, lean:42, na:-6, ne:0, fa:-6, fe:0, kb:3, face:"effort", inner:1})}]},
    // generic bodyweight squat (front view): feet planted, knees track out, arms reach forward to balance
    squatHold: {dur:1900, keys:[{t:0,p:squat(0)},{t:.5,p:squat(.06,{hy:.3})}]},
    squat: {dur:1200, keys:[
      {t:0,   p:squat(0)},
      {t:.42, p:squat(1, {face:"effort"})},
      {t:.54, p:squat(1, {face:"effort"})},
      {t:.9,  p:squat(.02)}]},
    // goblet squat: the kettlebell held at the chest by its horns, elbows down, chest up
    gobletHold: {dur:1900, keys:[{t:0,p:squat(0,{gob:3.4, kb:2.6})},{t:.5,p:squat(.06,{gob:3.4, kb:2.6, hy:.3})}]},
    goblet: {dur:1300, keys:[
      {t:0,   p:squat(0, {gob:3.4, kb:2.6})},
      {t:.44, p:squat(1, {gob:3.4, kb:2.6, face:"effort"})},
      {t:.56, p:squat(1, {gob:3.4, kb:2.6, face:"effort"})},
      {t:.9,  p:squat(.02, {gob:3.4, kb:2.6})}]},
    carryLHold: {dur:1900, keys:[{t:0,p:suitcase(-1)},{t:.5,p:suitcase(-1,{y:27.4, hy:.3})}]},
    carryRHold: {dur:1900, keys:[{t:0,p:suitcase(1)},{t:.5,p:suitcase(1,{y:27.4, hy:.3})}]},
    carryLWalk: carryWalk(-1),
    carryRWalk: carryWalk(1),
    // timed holds without weight (planks etc.): straight-arm plank with a tiny effort tremble
    plankHold: {dur:2000, keys:[{t:0,p:plank(32)},{t:.5,p:plank(31.6,{hy:.2})}]},
    plankWork: {dur:500, keys:[{t:0,p:plank(32,{face:"effort"})},{t:.5,p:plank(31.4,{face:"effort", hy:.4})}]},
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

  /* ----- signature moves: each coach has their own (see Chatter) -----
     front view, hips at x 15 / y 27 on the 30×38 canvas */
  const HX = 15, HY = 27, NECK = HY - 7;
  const mouth = (dx=1.6) => ({x:HX+dx, y:NECK-2.2});
  // Bjørn's drinking horn, held in the right hand (screen right)
  const horn = (b, hx, hy, side) => {
    if(side<0) return;
    part(b, [{x1:hx+.2,y1:hy-.6,x2:hx+2.6,y2:hy-3.2,r:1.25},{x1:hx+2.6,y1:hy-3.2,x2:hx+4.2,y2:hy-3.6,r:.75}],
      (x,y,inf,e)=> inf.s===0 && inf.t<.3 ? "#C9A227" : e.top ? "#FFF3D6" : e.edge ? "#C8B48A" : "#EFE2C2", "#1B1F27");
  };
  const S_ = o => pose(o);
  Object.assign(CLIPS, {
    /* Pip: jumping jacks, a little backflip (the canvas spins in CSS), happy bounce */
    pipJacks: {dur:900, keys:[
      {t:0,   p:S_({la:8, ra:8, ll:4, rl:4, face:"happy"})},
      {t:.25, p:S_({y:25.2, la:95, ra:95, le:-5, re:-5, ll:12, rl:12, face:"happy"})},
      {t:.5,  p:S_({y:26.8, la:150, ra:150, le:10, re:10, ll:30, rl:30, face:"happy"})},
      {t:.75, p:S_({y:25.2, la:95, ra:95, le:-5, re:-5, ll:12, rl:12, face:"happy"})}]},
    pipFlip: {dur:1300, keys:[
      {t:0,   p:S_({})},
      {t:.15, p:S_({y:29.4, la:30, ra:30, le:-40, re:-40, lk:50, rk:50, ll:10, rl:10, face:"effort"})},
      {t:.32, p:S_({y:22.5, la:150, ra:150, le:10, re:10, ll:4, rl:4, face:"happy"})},
      {t:.5,  p:S_({y:22.5, la:60, ra:60, le:-90, re:-90, lk:110, rk:110, ll:20, rl:20, face:"o"})},
      {t:.68, p:S_({y:23.5, la:150, ra:150, le:-10, re:-10, lk:20, rk:20, face:"happy"})},
      {t:.82, p:S_({y:29.2, la:100, ra:100, le:0, re:0, lk:50, rk:50, ll:12, rl:12, face:"happy"})},
      {t:.94, p:S_({la:150, ra:150, le:-20, re:-20, face:"happy"})}]},
    pipBounce: {dur:700, keys:[
      {t:0,  p:S_({y:28.2, lk:24, rk:24, la:20, ra:20, face:"happy"})},
      {t:.45,p:S_({y:25, la:40, ra:40, le:-30, re:-30, face:"happy", hy:-.4})},
      {t:.8, p:S_({y:27, la:14, ra:14, face:"happy"})}]},
    pipDizzy: {dur:1000, keys:[
      {t:0,  p:S_({lean:-8, hx:-.8, la:30, ra:20, face:"dizzy"})},
      {t:.5, p:S_({lean:8, hx:.8, la:20, ra:30, face:"dizzy", y:27.4})}]},

    /* Juno: overhead side stretch, ponytail flip (hands on hips), a knowing look */
    junoStretch: {dur:2400, keys:[
      {t:0,   p:S_({la:145, ra:145, le:12, re:12, face:"blink"})},
      {t:.3,  p:S_({la:150, ra:110, le:20, re:30, lean:-10, hx:-.6, face:"blink"})},
      {t:.5,  p:S_({la:145, ra:145, le:12, re:12, face:"blink"})},
      {t:.8,  p:S_({la:110, ra:150, le:30, re:20, lean:10, hx:.6, face:"blink"})}]},
    junoFlip: {dur:1200, keys:[
      {t:0,   p:S_({la:40, le:-100, ra:40, re:-100, ll:6, rl:6})},
      {t:.3,  p:S_({la:40, le:-100, ra:40, re:-100, ll:6, rl:6, hx:-1.6, hy:.5, lean:-4})},
      {t:.42, p:S_({la:40, le:-100, ra:40, re:-100, ll:6, rl:6, hx:1.8, hy:-.4, lean:4, face:"wink"})},
      {t:.85, p:S_({la:40, le:-100, ra:40, re:-100, ll:6, rl:6, hx:.4, face:"wink"})}]},
    junoLook: {dur:1600, keys:[
      {t:0,  p:S_({la:40, le:-100, ra:40, re:-100, face:"annoyed", hx:.3})},
      {t:.5, p:S_({la:40, le:-100, ra:40, re:-100, face:"annoyed", hx:.3, hy:.2})}]},

    /* Miso: big stretch + yawn, paw lick, curl-up nap, annoyed hiss */
    misoStretch: {dur:2200, keys:[
      {t:0,  p:S_({})},
      {t:.25,p:S_({la:140, ra:140, le:14, re:14, y:26.4, hy:-.3, face:"o", ll:8, rl:8})},
      {t:.6, p:S_({la:146, ra:146, le:12, re:12, y:26.2, hy:-.4, face:"o", ll:8, rl:8})},
      {t:.8, p:S_({la:20, ra:20, face:"blink"})}]},
    misoLick: {dur:1600, keys:[
      {t:0,  p:S_({rh:mouth(3.4), armFront:1, hx:-.6, face:"blink"})},
      {t:.25,p:S_({rh:{x:HX+3.6,y:NECK-.8}, armFront:1, hx:-.8, hy:.3, face:"sleep"})},
      {t:.5, p:S_({rh:mouth(3.4), armFront:1, hx:-.6, face:"blink"})},
      {t:.75,p:S_({rh:{x:HX+3.6,y:NECK-.8}, armFront:1, hx:-.8, hy:.3, face:"sleep"})}]},
    misoNap: {dur:2600, keys:[
      {t:0,  p:S_({y:30.6, lk:70, rk:70, ll:22, rl:22, lh:{x:HX-1.8,y:30}, rh:{x:HX+1.8,y:30}, hy:1.2, face:"sleep"})},
      {t:.5, p:S_({y:30.9, lk:70, rk:70, ll:22, rl:22, lh:{x:HX-1.8,y:30.2}, rh:{x:HX+1.8,y:30.2}, hy:1.5, face:"sleep"})}]},
    misoHiss: {dur:600, keys:[
      {t:0,  p:S_({la:70, ra:70, le:70, re:70, y:27.6, face:"annoyed", lean:-3})},
      {t:.5, p:S_({la:80, ra:80, le:80, re:80, y:27.2, face:"o", lean:3})}]},

    /* Bjørn: double-biceps flex, chest pound, a drink from the horn: SKÅL! */
    bjornFlex: {dur:1600, keys:[
      {t:0,  p:S_({la:20, ra:20, face:"normal"})},
      {t:.2, p:S_({la:92, ra:92, le:88, re:88, y:27.8, lk:10, rk:10, ll:10, rl:10, face:"effort"})},
      {t:.55,p:S_({la:96, ra:96, le:92, re:92, y:27.9, lk:12, rk:12, ll:10, rl:10, face:"effort", hy:.3})},
      {t:.75,p:S_({la:92, ra:92, le:88, re:88, y:27.5, ll:8, rl:8, face:"happy"})}]},
    bjornPound: {dur:700, keys:[
      {t:0,   p:S_({lh:{x:HX-1.2,y:NECK+2.4}, ra:30, re:-40, face:"happy"})},
      {t:.25, p:S_({lh:{x:HX-3.6,y:NECK+3.6}, rh:{x:HX+1.2,y:NECK+2.4}, face:"happy", hy:.3})},
      {t:.5,  p:S_({la:30, le:-40, rh:{x:HX+1.2,y:NECK+2.4}, face:"o"})},
      {t:.75, p:S_({lh:{x:HX-1.2,y:NECK+2.4}, rh:{x:HX+3.6,y:NECK+3.6}, face:"happy", hy:.3})}]},
    bjornSkal: {dur:2400, keys:[
      {t:0,  p:S_({ra:40, re:-60, hold:horn})},
      {t:.2, p:S_({rh:mouth(1.8), armFront:1, hold:horn, hy:-.4, face:"blink"})},
      {t:.45,p:S_({rh:mouth(1.8), armFront:1, hold:horn, hy:-.6, face:"sleep"})},
      {t:.62,p:S_({ra:172, re:-4, hold:horn, face:"happy", y:26.6})},
      {t:.85,p:S_({ra:168, re:-8, hold:horn, face:"happy", y:27})}]},
  });
  const MOVES = {
    pip:   {jacks:{clip:"pipJacks", loops:3}, flip:{clip:"pipFlip", loops:1, spin:true}, bounce:{clip:"pipBounce", loops:2}, dizzy:{clip:"pipDizzy", loops:3}},
    juno:  {stretch:{clip:"junoStretch", loops:1}, flip:{clip:"junoFlip", loops:1}, look:{clip:"junoLook", loops:2}},
    miso:  {stretch:{clip:"misoStretch", loops:1}, lick:{clip:"misoLick", loops:2}, nap:{clip:"misoNap", loops:3, zzz:true}, hiss:{clip:"misoHiss", loops:3}},
    bjorn: {flex:{clip:"bjornFlex", loops:1}, pound:{clip:"bjornPound", loops:3}, skal:{clip:"bjornSkal", loops:1, shout:"SKÅL!"}},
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
    } else if(kind==="trophy"){
      const gold = (x,y,inf,e)=> e.top||x<9 ? "#FFE680" : e.edge ? "#C99A00" : "#FFD23F";
      part(b,[{x1:5,y1:6,x2:5,y2:8.5,r:2.2},{x1:15,y1:6,x2:15,y2:8.5,r:2.2}],gold,o);
      part(b,[{x1:5,y1:6.5,x2:5,y2:8,r:.9},{x1:15,y1:6.5,x2:15,y2:8,r:.9}],()=>c,null);
      part(b,[{x1:10,y1:5,x2:10,y2:8.5,r:4.4}],gold,o);
      part(b,[{x1:10,y1:12,x2:10,y2:14.5,r:1}],gold,o);
      part(b,[{x1:7,y1:16.2,x2:13,y2:16.2,r:1.3}],(x,y,inf,e)=>e.edge?"#3A2E1A":"#6B5530",o);
    } else if(kind==="timer"){
      part(b,[{x1:10,y1:2.5,x2:10,y2:4,r:1.2}],metal,o);
      part(b,[{x1:10,y1:11.5,r:6.6}],(x,y,inf,e)=>e.edge?"#C9D2DC":"#FFFFFF",o);
      part(b,[{x1:10,y1:11.5,x2:10,y2:7.5,r:.6},{x1:10,y1:11.5,x2:12.5,y2:11.5,r:.6}],accent,null);
    }
    return b;
  }
  function iconFor(ex){
    const n = (ex.name||"").toLowerCase();
    if(/kettle|\bkb\b|swing|goblet/.test(n)) return "kettlebell";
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
    const W = opts.w||30, H = opts.h||38;
    const ctl = {canvas, face: null, clip: opts.clip||"idle", kb: opts.kb||0, dx: opts.dx||0, onLoop: null, loopN: 0, start: performance.now(), fps: opts.fps||12,
      lastFrame:-1, nextBlink: performance.now()+1500+Math.random()*2500, blinkUntil:0, once:null,
      still: !!opts.still, speed: 1, freeze: null};
    ctl.play = (name, o={}) => { ctl.clip = name; ctl.start = performance.now(); ctl.once = o.once ? (o.then||"idle") : null;
      ctl.lastFrame = -1; ctl.loops = o.loops||1; ctl.loopN = 0; ctl.freeze = null; kick(); return ctl; };
    /* where a body part is right now, in canvas pixels (for pointing at it, e.g. a form tip) */
    ctl.spot = (name) => spot(samplePose(CLIPS[ctl.clip] || CLIPS.idle, ctl.freeze!=null ? ctl.freeze : 0), name, ctl.dx);
    ctl.redraw = () => { ctl.lastFrame = -1; kick(); };
    ctl.tick = now => {
      const clip = CLIPS[ctl.clip] || CLIPS.idle;
      let el = (now - ctl.start) * (ctl.speed||1);
      const n = Math.floor(el/clip.dur);
      if(n!==ctl.loopN){ ctl.loopN = n; if(ctl.onLoop) ctl.onLoop(n); }
      if(ctl.once && el >= clip.dur*ctl.loops){ ctl.play(ctl.once); el = 0; return; }
      const reduce = typeof Juice!=="undefined" && Juice.reduced();
      const frame = Math.floor(el / (1000/ctl.fps));
      if(now > ctl.nextBlink){ ctl.blinkUntil = now + 130; ctl.nextBlink = now + 2200 + Math.random()*3200; }
      const blinking = now < ctl.blinkUntil;
      const key = frame + (blinking?"b":"") + (ctl.face||"");
      if(key===ctl.lastFrame) return;
      ctl.lastFrame = key;
      const phase = ctl.freeze!=null ? ctl.freeze : (ctl.still || (reduce && ctl.clip==="idle")) ? 0 : (el % clip.dur) / clip.dur;
      const p = samplePose(clip, Math.floor(phase*clip.dur/(1000/ctl.fps))*(1000/ctl.fps)/clip.dur);
      if(ctl.face && (p.face==="normal" || p.face==="happy")) p.face = ctl.face;
      if(blinking && p.face==="normal") p.face = "blink";
      // secondary motion: a damped spring chases the head, extras trail by the difference
      const hp = spot(p, "head", ctl.dx), dt = Math.min(.1, (now - (ctl.lt||now))/1000); ctl.lt = now;
      const sp = ctl.sp || (ctl.sp = {x:hp.x, y:hp.y, vx:0, vy:0});
      sp.vx += ((hp.x - sp.x)*140 - sp.vx*11)*dt; sp.vy += ((hp.y - sp.y)*140 - sp.vy*11)*dt;
      sp.x += sp.vx*dt; sp.y += sp.vy*dt;
      const cl = v => Math.max(-3.5, Math.min(3.5, v));
      p.lag = {x: cl(hp.x - sp.x), y: cl(hp.y - sp.y)}; p.t = now/1000;
      const b = new Buf(W,H);
      if(p.kb && ctl.kb) p.kb = ctl.kb;
      p.x += ctl.dx;
      if(p.view==="side"){ if(p.nf) p.nf = {x:p.nf.x+ctl.dx, y:p.nf.y}; if(p.ff) p.ff = {x:p.ff.x+ctl.dx, y:p.ff.y}; drawSide(b, p, ctl.m || cur()); }
      else drawMascot(b, p, ctl.m || cur());
      paint(canvas, b);
    };
    live.add(ctl); kick();
    return ctl;
  }

  function spot(p, name, dx=0){
    const D = PIP.dims, lean = (p.lean||0)*DEG, x = p.x + dx, y = p.y;
    const nx = x + Math.sin(lean)*D.torso, ny = y - Math.cos(lean)*D.torso;
    const side = p.view==="side";
    const head = side ? {x:nx + Math.sin(lean)*4.6 + (p.hx||0), y:ny - Math.cos(lean)*4.6 + (p.hy||0)} : {x:nx + (p.hx||0), y:ny - 5 + (p.hy||0)};
    const foot = p.nf || p.lf || {x, y:y+8};
    const hand = p.nh || p.lh || (p.gob!=null ? {x:nx, y:ny + p.gob} : null);
    const at = {
      hips: {x, y},
      core: {x: x + (nx-x)*.42, y: y + (ny-y)*.42},
      shoulders: {x: x + (nx-x)*.9, y: y + (ny-y)*.9},
      head, feet: {x: foot.x + (side ? 0 : dx), y: foot.y},
      knees: {x: (x + foot.x)/2, y: (y + foot.y)/2},
      hands: hand ? {x: hand.x, y: hand.y} : {x: x + (nx-x)*.9 + (side ? 2 : -5), y: y + 1},
    };
    return at[name] || at.core;
  }

  function drawIcon(canvas, ex){ paint(canvas, icon(iconFor(ex), ex.color)); }
  /* the coach changed: every live mascot that follows the setting draws again */
  function redrawAll(){ live.forEach(a=>{ if(!a.m){ a.sp = null; a.redraw(); } }); }

  return {MASCOTS, MOVES, cur, redrawAll, Buf, part, stamp, paint, shade, icon, iconFor, drawIcon, drawHead, mascot, drawMascot, drawSide, CLIPS, PIP, pose, side, samplePose};
})();
