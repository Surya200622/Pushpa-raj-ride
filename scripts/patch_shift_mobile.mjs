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

if (js.includes('__PUSHPA_MOBILE_ARROWS__')) {
  console.log('SKIP: __PUSHPA_MOBILE_ARROWS__ already applied');
} else {
  // 1. Add a.al (arrow left) / a.ar (arrow right) state and smooth steering buttons inside #tc
  js = replaceExact(
    js,
    'a=t.tc={x:0,y:0,f:0,b:0,h:0,r:0,look:0,mx:0,my:0}',
    '/*__PUSHPA_MOBILE_ARROWS__*/a=t.tc={x:0,y:0,al:0,ar:0,f:0,b:0,h:0,r:0,look:0,mx:0,my:0}',
    'Add left/right arrow steering flags to touch state',
  );

  // Add Left & Right arrow buttons container inside #tc right after the joystick div
  js = replaceExact(
    js,
    'm(`gas`,`Gas`,',
    'let arw=document.createElement(`div`);arw.className=`arrows`,c.append(arw),m(`al`,`◀`,()=>{a.al=1},()=>{a.al=0},arw,`arr`),m(`ar`,`▶`,()=>{a.ar=1},()=>{a.ar=0},arw,`arr`),m(`gas`,`Gas`,',
    'Create clickable Left/Right arrow driving buttons in bottom-left corner',
  );

  // Show Left/Right arrow buttons cleanly when driving (or hide joystick .st while driving so arrows own bottom-left)
  js = replaceExact(
    js,
    '#tc .st.on i{background:var(--sig)}',
    '#tc .st.on i{background:var(--sig)}#tc{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}#tc button{-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(6px)}#tc .arrows{position:absolute;left:calc(1rem + env(safe-area-inset-left));bottom:calc(1.1rem + env(safe-area-inset-bottom));display:none;gap:14px;align-items:center;z-index:5;pointer-events:auto}#tc.drv .arrows{display:flex}#tc.drv .st{display:none}#tc .arrows button.arr{position:static;width:78px;height:78px;border-radius:18px;font-size:30px;font-weight:800;background:#0b0c0fb8;box-shadow:inset 0 0 0 2px #ffffff66,0 8px 20px #00000066;transition:transform .08s,background .08s}#tc .arrows button.arr.dn{background:var(--sig);color:#fff;transform:scale(.93);box-shadow:0 4px 14px #e6242d80}#tc .gas{width:96px;height:96px;font-size:17px;font-weight:800}#tc .brk{width:80px;height:80px;font-size:15px;font-weight:700}#tc .hrn,#tc .use,#tc .drf{width:62px;height:62px}',
    'Style big clickable Left/Right arrow controls and refined mobile touch buttons',
  );

  // Toggle .drv class on #tc when player is in a vehicle vs on foot + smooth arrow steering merge
  js = replaceExact(
    js,
    't.steer=t.steer||(s&&!e.flying?Math.sign(a.x)*Math.abs(a.x)**1.35:a.x)',
    'c.classList.toggle(`drv`,!!(i.v&&!e.flying));let _as=(a.ar?1:0)-(a.al?1:0);t.steer=t.steer||(_as!==0?_as:(s&&!e.flying?Math.sign(a.x)*Math.abs(a.x)**1.35:a.x))',
    'Toggle driving arrow mode and feed Left/Right arrows into vehicle steering',
  );

  // Clear arrow flags inside x() (reset joystick/steering state on release)
  js = replaceExact(
    js,
    'a.x=a.y=0,d.style.transform=``,u.style.transform=``',
    'a.x=a.y=a.al=a.ar=0,d.style.transform=``,u.style.transform=``',
    'Clear Left/Right arrow flags when resetting touch state',
  );

  // Add Recover (G) and Skip Trip (J) inside mobile More drawer when driving
  js = replaceExact(
    js,
    '[`Work`,`KeyT`],[`Set upright`,`KeyG`]',
    '[`Work`,`KeyT`],[`Recover`,`KeyG`],[`Skip Trip`,`KeyJ`]',
    'Add Recover and Skip Trip buttons to mobile More drawer',
  );

  // Add quick Work (T) button in the top bar for one-tap mobile job toggle
  js = replaceExact(
    js,
    'm(`pho`,`Phone`,()=>{g.classList.add(`hide`)},()=>s(`Tab`),h,``)',
    'm(`wrk`,`Work`,()=>{g.classList.add(`hide`)},()=>s(`KeyT`),h,``),m(`pho`,`Phone`,()=>{g.classList.add(`hide`)},()=>s(`Tab`),h,``)',
    'Add quick Work button to mobile top bar',
  );

  // 2. Make mobile WebGL rendering smoother by capping pixel ratio gently on touch devices
  js = replaceExact(
    js,
    'iO.setPixelRatio(Z.touch?Math.min(1.5,devicePixelRatio||1):',
    'iO.setPixelRatio(Z.touch?Math.min(1.15,devicePixelRatio||1):',
    'Smooth mobile WebGL frame pacing via gentler DPR cap on touch devices',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('OK: Saved', jsPath);
}

// Bump cache buster in play.html -> ?v=12
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=12');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('OK: Bumped play.html index-CdHvFLdu.js -> ?v=12');

// Sync to dist/kanpur-game
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('OK: Synced patched JS & HTML to dist/kanpur-game');
}
