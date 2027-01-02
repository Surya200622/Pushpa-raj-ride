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

if (js.includes('__PUSHPA_PLOCK_ESC_FIX__')) {
  console.log('SKIP: __PUSHPA_PLOCK_ESC_FIX__ already applied');
} else {
  // 1. Guard pointerlockchange so it NEVER auto-pauses / re-opens the Map right after resuming with Esc or clicking Resume
  js = replaceExact(
    js,
    'document.addEventListener(`pointerlockchange`,()=>{document.pointerLockElement?this.lk=1:this.lk&&(this.lk=0,!e.playing||e.hud.choosing||e.hud.map||e.ph||e.phone?.on||e.pause())})',
    '/*__PUSHPA_PLOCK_ESC_FIX__*/document.addEventListener(`pointerlockchange`,()=>{document.pointerLockElement?this.lk=1:this.lk&&(this.lk=0,!e.playing||e.menu?.open||performance.now()<(e._escCool||0)||e.hud.choosing||e.hud.map||e.ph||e.phone?.on||e.pause())})',
    'Guard pointerlockchange against auto-pause during Esc/Resume cooldown',
  );

  // 2. Reset this.lk = 0 when pausing so stale pointer-lock state can never trigger on resume
  js = replaceExact(
    js,
    'Z.pause=()=>{wO.map||wO.choosing||Z.ph||!Z.playing||(Z.phone?.on&&Z.phone.close(),Z.playing=!1,Z.paused=!0,',
    'Z.pause=()=>{wO.map||wO.choosing||Z.ph||!Z.playing||(Z.input&&(Z.input.lk=0),Z.phone?.on&&Z.phone.close(),Z.playing=!1,Z.paused=!0,',
    'Clear pointer-lock flag lk when pausing',
  );

  // 3. Extend resume cooldown to 650ms and clear lk on Esc resume
  js = replaceExact(
    js,
    'D.paused?(e._escCool=performance.now()+220,m()):f&&v()',
    'D.paused?(e._escCool=performance.now()+650,e.input&&(e.input.lk=0),m()):f&&v()',
    'Extend Esc resume cooldown to 650ms and clear lk',
  );

  // 4. Also clear lk and apply 650ms cooldown when closing menu via mouse click (Resume button)
  js = replaceExact(
    js,
    'close(){n.stop(),D.open=!1,D.paused=!1,p(),l.innerHTML=``,t.classList.add(`hide`),document.activeElement?.blur?.(),CC(e)}',
    'close(){n.stop(),D.open=!1,D.paused=!1,e._escCool=performance.now()+650,e.input&&(e.input.lk=0),p(),l.innerHTML=``,t.classList.add(`hide`),document.activeElement?.blur?.(),CC(e)}',
    'Apply 650ms cooldown and clear lk in D.close() for mouse Resume clicks',
  );

  fs.writeFileSync(jsPath, js, 'utf8');
  console.log('OK: Saved', jsPath);
}

// Bump cache buster in play.html -> ?v=13
const htmlPath = path.join(GAME, 'play.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/index-CdHvFLdu\.js(\?v=\d+)?/, 'index-CdHvFLdu.js?v=13');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('OK: Bumped play.html index-CdHvFLdu.js -> ?v=13');

// Sync to dist/kanpur-game
if (fs.existsSync(DIST)) {
  for (const rel of ['assets/index-CdHvFLdu.js', 'play.html']) {
    fs.copyFileSync(path.join(GAME, rel), path.join(DIST, rel));
  }
  console.log('OK: Synced patched JS & HTML to dist/kanpur-game');
}
