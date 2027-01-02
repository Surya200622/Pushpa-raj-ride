import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/download/gully-rush-coimbatore';
const GAME = path.join(ROOT, 'kanpur-game-main');
const DIST = path.join(ROOT, 'dist/kanpur-game');

const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

const oldBlur = 'float e=smoothstep(.10,.62,length(r0*vec2(1.,.8)))*spd*.07;';
const newBlur = 'float e=smoothstep(.28,.75,length(r0*vec2(1.,.8)))*spd*.012;';

if (js.includes(newBlur)) {
  console.log('SKIP: Motion blur already reduced');
} else {
  const idx = js.indexOf(oldBlur);
  if (idx === -1) {
    throw new Error('Could not find motion blur shader line in index-CdHvFLdu.js');
  }
  js = js.slice(0, idx) + newBlur + js.slice(idx + oldBlur.length);
  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('OK: Reduced radial motion blur (0.10..0.62 * 0.07 -> 0.28..0.75 * 0.012)');
}

// Bump cache buster in play.html -> ?v=8
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=8');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('OK: Bumped play.html index-CdHvFLdu.js -> ?v=8');

// Sync to dist/kanpur-game if present
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('OK: Synced patched JS & HTML to dist/kanpur-game');
}
