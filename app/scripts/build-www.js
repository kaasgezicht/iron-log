/* Copies the web app (repo root) into app/www for the Android build.
   - adds capacitor.js (the plugin bridge) to index.html
   - writes build.json so the app knows which web bundle it is running
   Usage: node scripts/build-www.js [buildNumber] */
const fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "../.."), out = path.resolve(__dirname, "../www");
const build = +(process.argv[2] || process.env.SPORTON_BUILD || 0);

fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
const copy = (rel) => fs.cpSync(path.join(root, rel), path.join(out, rel), {recursive: true});
["index.html", "manifest.webmanifest", "css", "js", "icons"].forEach(copy);
fs.copyFileSync(require.resolve("@capacitor/core/dist/capacitor.js"), path.join(out, "capacitor.js"));

let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
if (!html.includes('src="capacitor.js"')) {
  // first script on the page, so window.Capacitor exists before the app starts
  html = html.replace(/<script src="js\//, '<script src="capacitor.js"></script>\n<script src="js/');
}
fs.writeFileSync(path.join(out, "index.html"), html);
fs.writeFileSync(path.join(out, "build.json"), JSON.stringify({build, made: new Date().toISOString()}));
console.log("www ready, build", build);
