/* Copy checks for the coach line bank. Run: node tests/coach.test.js
   - every mascot has lines for every moment in every mode
   - gentle-mode lines never use "only", "just", "even", "at least" or "!!!"
   - every form tip names a body part and a pause point */
const fs = require("fs"), vm = require("vm"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/coach.js"), "utf8");
const ctx = {state:{settings:{}}, Pixel:{iconFor:()=>"dumbbell"}, usesWeight:()=>false, console};
vm.createContext(ctx);
vm.runInContext(src + "\nthis.Coach = Coach;", ctx);
const {LINES, TIPS, MODES, BANNED} = ctx.Coach;
const moments = Object.keys(LINES.pip);
let fails = 0;
const fail = msg => { fails++; console.log("✗ " + msg); };
for(const m in LINES){
  for(const mo of moments){
    for(const md of MODES){
      const list = (LINES[m][mo]||{})[md];
      if(!list || !list.length) fail(`${m}.${mo}.${md} has no lines`);
      if(md==="gentle") (list||[]).forEach(t=>{ if(BANNED.test(t)) fail(`gentle line uses a banned word: ${m}.${mo}: "${t}"`); });
      if(md==="gentle" && mo!=="finishUp" && mo!=="finishDown" && mo!=="finishSame") (list||[]).forEach(t=>{ if(/\{what\}/.test(t)) fail(`gentle line names the set size: ${m}.${mo}: "${t}"`); });
    }
  }
}
const SPOTS = ["hips","core","shoulders","head","feet","knees","hands"];
for(const k in TIPS) TIPS[k].forEach(t=>{
  if(!SPOTS.includes(t.spot)) fail(`tip "${t.t}" has unknown spot ${t.spot}`);
  if(t.at!==null && !(t.at>=0 && t.at<=1)) fail(`tip "${t.t}" has bad pause point`);
});
console.log(fails ? `${fails} problem(s)` : `ok: ${Object.keys(LINES).length} mascot(s), ${moments.length} moments × ${MODES.length} modes, ${Object.values(TIPS).flat().length} tips`);
process.exit(fails ? 1 : 0);
