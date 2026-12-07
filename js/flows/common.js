"use strict";
/* =======================================================
   UI building blocks shared by every flow:
   stepper (tap / hold / drag / type), odometer digits,
   feel faces, tags + note, set pips, floating text, rest.
   ======================================================= */
const UI = (() => {
  const h = (tag, cls, html) => { const e = document.createElement(tag); if(cls) e.className = cls; if(html!=null) e.innerHTML = html; return e; };

  /* ---------- odometer: digits roll when the value changes ---------- */
  function odometer(el, text, dir){
    const old = el.dataset.v || "";
    el.dataset.v = text;
    if(Juice.reduced() || !old || old.length!==text.length){
      el.innerHTML = [...text].map(c=>'<span class="od"><span>'+c+'</span></span>').join(""); return;
    }
    const cells = el.querySelectorAll(".od");
    [...text].forEach((c,i)=>{
      if(old[i]===c) return;
      const cell = cells[i];
      // finish any roll still in flight, so fast taps never leave ghost digits
      while(cell.children.length > 1) cell.firstElementChild.remove();
      const prev = cell.firstElementChild, nxt = h("span", null, c);
      prev.getAnimations().forEach(a=>a.cancel());
      cell.appendChild(nxt);
      const up = dir>=0 ? -1 : 1;
      nxt.animate([{transform:`translateY(${-up*100}%)`},{transform:"translateY(0)"}], {duration:170, easing:"cubic-bezier(.2,1.4,.4,1)"});
      const a = prev.animate([{transform:"translateY(0)"},{transform:`translateY(${up*100}%)`}], {duration:170, easing:"ease-in", fill:"forwards"});
      a.onfinish = () => prev.remove();
    });
  }

  /* ---------- stepper ----------
     opts: {label, value, step, min, max, decimals, unit, onChange(v), big} */
  function stepper(opts){
    const o = Object.assign({step:1, min:0, max:999, decimals:0, unit:""}, opts);
    let v = o.value;
    const root = h("div", "stp"+(o.big?" big":""));
    root.dataset.noswipe = "1";
    root.innerHTML =
      '<div class="stp-label">'+o.label+'</div>'+
      '<div class="stp-row">'+
        '<button class="pxbtn stp-btn" data-d="-1" aria-label="Less '+o.label+'"><span class="face">−</span></button>'+
        '<div class="stp-val" tabindex="0" role="spinbutton" aria-label="'+o.label+'"><span class="stp-num"></span><span class="stp-unit">'+o.unit+'</span></div>'+
        '<button class="pxbtn stp-btn" data-d="1" aria-label="More '+o.label+'"><span class="face">+</span></button>'+
      '</div>';
    const num = root.querySelector(".stp-num"), valBox = root.querySelector(".stp-val");
    const fmt = x => o.decimals ? String(+x.toFixed(o.decimals)) : String(Math.round(x));
    const clamp = x => Math.max(o.min, Math.min(o.max, Math.round(x/o.step)*o.step));
    function show(dir){
      odometer(num, fmt(v), dir);
      valBox.setAttribute("aria-valuenow", v);
    }
    function set(nv, dir, quiet){
      nv = +clamp(nv).toFixed(4);
      if(nv===v){ if(!quiet && dir) bump(dir); return; }
      const d = nv > v ? 1 : -1; v = nv; show(d);
      if(!quiet){ Juice.sfx("tick"); Juice.haptic("tap"); }
      if(o.onChange) o.onChange(v, d);
    }
    function bump(dir){ Juice.anim(valBox, [{transform:`translateX(${dir*6}px)`},{transform:"none"}], "bouncy"); }
    show(0);

    /* hold to repeat, speeding up */
    root.querySelectorAll(".stp-btn").forEach(b=>{
      let t = null, n = 0;
      const d = +b.dataset.d;
      const stop = () => { clearTimeout(t); t = null; b.classList.remove("down"); };
      const go = () => { n++; set(v + d*o.step, d); t = setTimeout(go, Math.max(45, 170 - n*14)); };
      b.addEventListener("pointerdown", ev=>{ ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add("down"); n = 0;
        set(v + d*o.step, d); Juice.anim(valBox,[{transform:"scale(1.08)"},{transform:"scale(1)"}],"bouncy"); t = setTimeout(go, 380); });
      ["pointerup","pointercancel","lostpointercapture"].forEach(e=>b.addEventListener(e, stop));
      b.addEventListener("click", ev=>ev.preventDefault());
      b.addEventListener("keydown", ev=>{ if(ev.key==="Enter"||ev.key===" "){ ev.preventDefault(); set(v + d*o.step, d); } });
    });

    /* drag the number sideways to scrub; tap it to type */
    let x0=null, start=0, moved=false, pid=null;
    valBox.addEventListener("pointerdown", ev=>{ x0 = ev.clientX; start = v; moved = false; pid = ev.pointerId; valBox.setPointerCapture(pid); });
    valBox.addEventListener("pointermove", ev=>{
      if(x0==null || ev.pointerId!==pid) return;
      const dx = ev.clientX - x0;
      if(!moved && Math.abs(dx) < 8) return;
      moved = true; valBox.classList.add("scrub");
      set(start + Math.round(dx/18)*o.step, dx>0?1:-1);
    });
    const end = ev=>{
      if(x0==null) return; x0 = null; valBox.classList.remove("scrub");
      if(!moved && ev.type==="pointerup") edit();
    };
    valBox.addEventListener("pointerup", end); valBox.addEventListener("pointercancel", end);
    valBox.addEventListener("keydown", ev=>{
      if(ev.key==="ArrowUp"||ev.key==="ArrowRight"){ ev.preventDefault(); set(v+o.step,1); }
      if(ev.key==="ArrowDown"||ev.key==="ArrowLeft"){ ev.preventDefault(); set(v-o.step,-1); }
      if(ev.key==="Enter"){ ev.preventDefault(); edit(); }
    });
    function edit(){
      const inp = h("input","stp-input"); inp.inputMode = o.decimals ? "decimal" : "numeric"; inp.value = fmt(v);
      inp.setAttribute("aria-label", o.label);
      valBox.appendChild(inp); inp.focus(); inp.select();
      const done = () => { const n = parseFloat(inp.value.replace(",", "."));
        inp.remove(); if(isFinite(n)) set(n, n>v?1:-1); };
      inp.addEventListener("blur", done, {once:true});
      inp.addEventListener("keydown", ev=>{ if(ev.key==="Enter") inp.blur(); if(ev.key==="Escape"){ inp.value = fmt(v); inp.blur(); } });
    }
    return {el:root, get:()=>v, set:(x)=>set(x,0,true)};
  }

  /* ---------- feel faces ---------- */
  const FEELS = [
    {v:1, face:"happy",  label:"Easy"},
    {v:2, face:"normal", label:"Good"},
    {v:3, face:"effort", label:"Hard"},
    {v:4, face:"dizzy",  label:"Max"},
  ];
  function feelPicker(value, onChange){
    const root = h("div","feel"); root.dataset.noswipe = "1";
    root.setAttribute("role","radiogroup"); root.setAttribute("aria-label","How did it feel?");
    let cur = value||0;
    FEELS.forEach(f=>{
      const b = h("button","pxbtn feel-b");
      b.type = "button"; b.setAttribute("role","radio"); b.setAttribute("aria-checked", cur===f.v);
      b.innerHTML = '<span class="face"><canvas class="px"></canvas><span>'+f.label+'</span></span>';
      Pixel.drawHead(b.querySelector("canvas"), f.face);
      b.onclick = () => {
        cur = cur===f.v ? 0 : f.v;
        root.querySelectorAll(".feel-b").forEach(x=>x.setAttribute("aria-checked", x===b && cur===f.v));
        Juice.note(440 + f.v*110, .07, "triangle", .06); Juice.haptic("select");
        Juice.anim(b.querySelector("canvas"), [{transform:"translateY(-6px) scale(1.15)"},{transform:"none"}], "bouncy");
        if(onChange) onChange(cur);
      };
      root.appendChild(b);
    });
    return {el:root, get:()=>cur};
  }

  /* ---------- tags + note ---------- */
  const TAGS = ["felt strong","good form","tired","sore","new PB?"];
  function tagsNote(onChange){
    const root = h("div","tags"); root.dataset.noswipe = "1";
    const sel = new Set(); let note = "";
    TAGS.forEach(t=>{
      const b = h("button","tag", escapeHTML(t)); b.type = "button"; b.setAttribute("aria-pressed","false");
      b.onclick = () => { sel.has(t) ? sel.delete(t) : sel.add(t); b.setAttribute("aria-pressed", sel.has(t));
        Juice.sfx("tap"); Juice.haptic("tap"); Juice.anim(b,[{transform:"scale(.9)"},{transform:"none"}],"bouncy"); onChange && onChange(); };
      root.appendChild(b);
    });
    const pen = h("button","tag pen",'✎ note'); pen.type = "button";
    const ta = h("textarea","note-ta"); ta.placeholder = "Anything to remember? Tempo, form, mood…"; ta.rows = 2; ta.hidden = true;
    ta.setAttribute("aria-label","Note");
    pen.onclick = () => { ta.hidden = !ta.hidden; if(!ta.hidden){ ta.focus(); Juice.anim(ta,[{opacity:0,transform:"scaleY(.6)"},{opacity:1,transform:"none"}],"snappy"); } Juice.sfx("tap"); };
    ta.oninput = () => { note = ta.value; pen.classList.toggle("has", !!note.trim()); };
    root.appendChild(pen);
    const wrap = h("div","tagwrap"); wrap.appendChild(root); wrap.appendChild(ta);
    return {el:wrap, tags:()=>[...sel], note:()=>note.trim()};
  }

  /* ---------- set pips ---------- */
  function setPips(done, label){
    const root = h("div","setpips");
    let p = ""; for(let i=0;i<done;i++) p += '<span class="pip on"></span>';
    p += '<span class="pip next"></span>';
    root.innerHTML = '<span class="pips">'+p+'</span><span class="setlbl">'+label+'</span>';
    return root;
  }
  function popLastPip(root){
    const pips = root.querySelectorAll(".pip.on"); const last = pips[pips.length-1];
    if(last) Juice.anim(last, [{transform:"scale(0)"},{transform:"scale(1.4)"},{transform:"scale(1)"}], "bouncy");
  }

  /* ---------- floating "+360 kg" ---------- */
  function floater(text, x, y, color){
    if(Juice.reduced()) return;
    const f = h("div","floater", escapeHTML(text));
    if(color) f.style.color = color;
    f.style.left = x+"px"; f.style.top = y+"px";
    document.body.appendChild(f);
    f.animate([{transform:"translate(-50%,0) scale(.6)",opacity:0},{transform:"translate(-50%,-30px) scale(1.15)",opacity:1,offset:.25},
      {transform:"translate(-50%,-80px) scale(1)",opacity:0}], {duration:1100, easing:"cubic-bezier(.2,.8,.3,1)"}).onfinish = () => f.remove();
  }

  /* ---------- rest timer (pixel segment bar) ---------- */
  function rest(seconds, onDone){
    const root = h("div","rest");
    root.innerHTML = '<div class="rest-lbl">Rest</div><div class="rest-time"></div><div class="rest-bar"></div>'+
      '<div class="rest-adj"><button class="tag" data-a="-15">−15s</button><button class="tag" data-a="15">+15s</button></div>';
    const bar = root.querySelector(".rest-bar"), time = root.querySelector(".rest-time");
    const SEG = 20; for(let i=0;i<SEG;i++) bar.appendChild(h("span"));
    let end = Date.now() + seconds*1000, total = seconds*1000, done = false, timer = null, lastS = -1;
    let seen = false;
    function tick(){
      if(root.isConnected) seen = true;
      else if(seen){ clearInterval(timer); return; }   // view was removed
      const left = Math.max(0, end - Date.now()), s = Math.ceil(left/1000);
      if(s!==lastS){ lastS = s; time.textContent = fmtTime(s); if(s<=3 && s>0) Juice.note(660, .05, "square", .03); }
      const filled = Math.round((1 - left/total) * SEG);
      [...bar.children].forEach((c,i)=>c.classList.toggle("on", i<filled));
      if(left<=0 && !done){ done = true; clearInterval(timer); root.classList.add("ready");
        time.textContent = "Go!"; Juice.sfx("ready"); Juice.haptic("alarm"); onDone && onDone(); }
    }
    root.querySelectorAll("[data-a]").forEach(b=>b.onclick = () => {
      end = Math.max(Date.now()+1000, end + (+b.dataset.a)*1000); total = Math.max(total, end - Date.now());
      if(done){ done = false; root.classList.remove("ready"); timer = setInterval(tick, 100); }
      Juice.sfx("tap"); tick();
    });
    timer = setInterval(tick, 100); tick();
    return {el:root, stop:()=>clearInterval(timer)};
  }

  return {h, odometer, stepper, feelPicker, FEELS, tagsNote, setPips, popLastPip, floater, rest};
})();
