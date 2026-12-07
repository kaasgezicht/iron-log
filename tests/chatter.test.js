// node tests/chatter.test.js : every coach has every kind of line, no unfilled {placeholders}
const fs = require("fs"), vm = require("vm");
const ctx = {state:{settings:{}}, console}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+"/../js/chatter.js","utf8")+";this.C=Chatter", ctx);
const L = ctx.C.L, KEYS = ["none","today","streak","since","best","total","week","morning","evening","night","moodUp","moodLow"];
const VARS = {n:3, ex:"swings", best:"20 kg", kg:"4 t", cmp:"a car", w:1, g:2};
let n = 0, fail = [];
for(const k of ["pip","juno","miso","bjorn"]){
  const M = L[k]; if(!M) { fail.push(k+": missing"); continue; }
  if(M.talk.length < 8) fail.push(k+": <8 talk lines");
  if(M.fact.length < 6) fail.push(k+": <6 facts");
  KEYS.forEach(c => { if(!(M.ctx[c]||[]).length) fail.push(k+": no ctx "+c); });
  if(M.poke.length!==3 || M.poke.some(p=>!p.length)) fail.push(k+": poke stages");
  const all = M.talk.concat(M.fact, ...Object.values(M.ctx), ...M.poke);
  all.forEach(t => { n++; const f = t.replace(/\{(\w+)\}/g,(m,x)=>VARS[x]!=null?VARS[x]:m); if(/\{\w+\}/.test(f)) fail.push(k+": unknown placeholder in "+t);
    if(k!=="bjorn" && /fuck/i.test(t)) fail.push(k+" swears: "+t); });
}
if(fail.length){ console.error(fail.join("\n")); process.exit(1); }
console.log("ok: "+n+" chatter lines");
