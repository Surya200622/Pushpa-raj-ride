import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'd:/download/gully-rush-coimbatore';
const GAME = path.join(ROOT, 'kanpur-game-main');
const DIST = path.join(ROOT, 'dist/kanpur-game');

function replaceExact(src, target, replacement, label) {
  const idx = src.indexOf(target);
  if (idx === -1) {
    throw new Error(`Target not found for [${label}]: ${target.slice(0, 120)}`);
  }
  console.log(`  OK: ${label}`);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

const jsPath = path.join(GAME, 'assets/index-CdHvFLdu.js');
let js = fs.readFileSync(jsPath, 'utf8');

if (js.includes('__PUSHPA_GARAGE_3VEH__')) {
  console.log('SKIP: __PUSHPA_GARAGE_3VEH__ already applied');
} else {
  // 1. Auto-own all 3 Pushpa 2 brand vehicles (auto, bus, pajero) inside the in-game Garage (including existing saves)
  js = replaceExact(
    js,
    'Array.isArray(n.own)||(n.own=n.last||n.done.length?[`cycle`,`bike`,`car`,`erick`]:[`cycle`,`bike`]),n.fav||={}',
    '/*__PUSHPA_GARAGE_3VEH__*/Array.isArray(n.own)||(n.own=n.last||n.done.length?[`cycle`,`bike`,`car`,`erick`]:[`cycle`,`bike`]);for(let _pv of[`pushpa_auto`,`pushpa_bus`,`pushpa_pajero`])n.own.includes(_pv)||n.own.push(_pv);n.fav||={}',
    'Auto-include Pushpa 2 Auto, Bus, and Pajero in Garage owned list',
  );

  // 2. Always show Pushpa 2 Auto, Bus, and Pajero directly in Phone -> Mechanic menu for one-tap summoning
  js = replaceExact(
    js,
    'mech:()=>({t:`Mechanic`,top:r.v?`<p>Get off first, then he will bring another one.</p>`:`<p>Which one should he bring?</p>`,L:r.v?[]:[`cycle`,`bike`,`erick`,`car`].filter(A).map(t=>({a:`Your ${fD[t]}`,use:()=>{I(),e.call(t)}}))})',
    'mech:()=>({t:`Mechanic`,top:r.v?`<p>Get off first, then he will bring another one.</p>`:`<p>Your Garage — pick a vehicle to bring right to you.</p>`,L:r.v?[]:[{a:`Pushpa 2 Auto`,b:`Auto-rickshaw · Auto Driver job`,use:()=>{I(),e.call(`pushpa_auto`)}},{a:`DJ Pushpa 2 Bus`,b:`Tourist bus · Bus Driver job`,use:()=>{I(),e.call(`pushpa_bus`)}},{a:`Pushpa 2 Pajero`,b:`V46 SUV · High-speed ride`,use:()=>{I(),e.call(`pushpa_pajero`)}},...[`cycle`,`bike`,`erick`,`car`].filter(A).map(t=>({a:`Your ${fD[t]}`,use:()=>{I(),e.call(t)}}))]})',
    'List Pushpa 2 Auto, Bus, and Pajero directly in Phone Mechanic menu',
  );

  // 3. Polish labels in e_ garage catalog
  js = replaceExact(
    js,
    '[`pushpa_auto`,`Pushpa Auto`,0,`erick`],[`pushpa_bus`,`DJ Pushpa 2 Bus`,0,`car`],[`pushpa_pajero`,`Pushpa 2 Pajero`,0,`car`]',
    '[`pushpa_auto`,`Pushpa 2 Auto`,0,`erick`],[`pushpa_bus`,`DJ Pushpa 2 Bus`,0,`car`],[`pushpa_pajero`,`Pushpa 2 Pajero`,0,`car`]',
    'Ensure Pushpa 2 Auto label in garage catalog e_',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('OK: Saved', jsPath);
}

// Bump cache buster in play.html -> ?v=10
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=10');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('OK: Bumped play.html index-CdHvFLdu.js -> ?v=10');

// Sync to dist/kanpur-game
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('OK: Synced patched JS & HTML to dist/kanpur-game');
}
