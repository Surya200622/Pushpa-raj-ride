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

if (js.includes('__PUSHPA_ESC_FIX__')) {
  console.log('SKIP: __PUSHPA_ESC_FIX__ already applied');
} else {
  // 1. Stop Escape/key events inside the Pause/Options/Map menu (D) from propagating to aD on the SAME keypress!
  js = replaceExact(
    js,
    'r=()=>{t.preventDefault(),t.stopPropagation()};if(t.code===`Escape`){if(r(),t.repeat)return;if(n)return document.activeElement.blur();D.paused?m():f&&v()}',
    '/*__PUSHPA_ESC_FIX__*/r=()=>{t.preventDefault(),t.stopPropagation(),t.stopImmediatePropagation()};if(t.code===`Escape`){if(r(),t.repeat)return;if(n)return document.activeElement.blur();D.paused?(e._escCool=performance.now()+220,m()):f&&v()}',
    'Stop Escape propagation from Pause/Map menu and add 220ms resume cooldown',
  );

  // 2. Prevent Tab inside the Pause/Map menu from toggling the in-game Phone behind it
  js = replaceExact(
    js,
    'if(D.paused&&(t.code===`KeyQ`||t.code===`KeyE`))return r(),T(t.code===`KeyQ`?-1:1);',
    'if(D.paused&&t.code===`Tab`)return r();if(D.paused&&(t.code===`KeyQ`||t.code===`KeyE`))return r(),T(t.code===`KeyQ`?-1:1);',
    'Swallow Tab while Pause/Map menu is open',
  );

  // 3. Guard aD.press('Escape') against menu cooldown and open menu state
  js = replaceExact(
    js,
    'if(e===`Escape`)n.map?n.toggleMap():t.ph?t.photo(!1):t.playing&&t.pause();',
    'if(e===`Escape`){if(t.menu?.open||performance.now()<(t._escCool||0))return;n.map?n.toggleMap():t.ph?t.photo(!1):t.playing&&t.pause()}',
    'Guard Escape in aD.press against menu re-open bounce',
  );

  // 4. Close the Phone cleanly when pausing so it never stays stuck open underneath the Pause/Map menu
  js = replaceExact(
    js,
    'Z.pause=()=>{wO.map||wO.choosing||Z.ph||!Z.playing||(Z.playing=!1,Z.paused=!0,',
    'Z.pause=()=>{wO.map||wO.choosing||Z.ph||!Z.playing||(Z.phone?.on&&Z.phone.close(),Z.playing=!1,Z.paused=!0,',
    'Close Phone cleanly when opening Pause/Map menu',
  );

  // 5. Also guard Tab in aD.press when menu is open
  js = replaceExact(
    js,
    'Tab:()=>t.phone?.toggle()',
    'Tab:()=>!t.menu?.open&&t.phone?.toggle()',
    'Guard Phone toggle while Pause/Map menu is open',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('OK: Saved', jsPath);
}

// Bump cache buster in play.html -> ?v=9
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=9');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('OK: Bumped play.html index-CdHvFLdu.js -> ?v=9');

// Sync to dist/kanpur-game
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('OK: Synced patched JS & HTML to dist/kanpur-game');
}
