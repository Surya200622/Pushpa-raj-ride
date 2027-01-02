import fs from 'node:fs';
import path from 'node:path';

const root = 'kanpur-game-main';
const jsPath = path.join(root, 'assets', 'index-CdHvFLdu.js');
const cssPath = path.join(root, 'assets', 'index-BQ2_sybp.css');
const creditsPath = path.join(root, 'CREDITS.md');

let js = fs.readFileSync(jsPath, 'utf8');

function replaceExact(src, target, replacement, label) {
  const idx = src.indexOf(target);
  if (idx === -1) {
    throw new Error(`Target not found for ${label}: ${target.slice(0, 80)}`);
  }
  const second = src.indexOf(target, idx + target.length);
  if (second !== -1) {
    throw new Error(`Target appeared multiple times for ${label}`);
  }
  console.log(`  OK: ${label} @ ${idx}`);
  return src.slice(0, idx) + replacement + src.slice(idx + target.length);
}

console.log('Patching index-CdHvFLdu.js...');

// 1. Logo markup helper (new transparent Pushpa Raj Ride logo 960x803)
js = replaceExact(
  js,
  'rw=(e=``)=>`<img class="logo ${e}" src="./ui/logo.webp" width="960" height="398" alt="GTA Kanpur">`',
  'rw=(e=``)=>`<img class="logo ${e}" src="./ui/logo.webp?v=2" width="960" height="803" alt="Pushpa Raj Ride">`',
  'Logo helper rw()'
);

// 2. Loading screen slideshow count (4 uploaded Pushpa Raj Ride wallpapers) & cache-bust
js = replaceExact(
  js,
  'rD=5,',
  'rD=4,',
  'Loading wallpaper count rD=4'
);
js = replaceExact(
  js,
  'e.src=`./ui/load-${l+1}.webp`',
  'e.src=`./ui/load-${l+1}.webp?v=2`',
  'Loading wallpaper cache-bust'
);

// 3. Main menu markup: remove Siddhanth Kapoor / Rockstar / Ek chai pila do donation button
js = replaceExact(
  js,
  '<div class="mm"><header>${rw()}</header><nav></nav><button data-f class="chaib">${TE}<span><b>Ek chai pila do</b>Game free hai, free rahega</span></button><section class="sheet hide"><h2></h2><div class="body"></div></section><footer><span class="keys"><span><kbd>↑</kbd><kbd>↓</kbd>Move</span><span><kbd>Enter</kbd>Select</span><span class="esc hide"><kbd>Esc</kbd>Back</span></span><small><a href="./about" target="_blank">Made by Siddhanth Kapoor</a> Fan-made game, not connected to Rockstar Games. Characters and story are fictional. Map © OpenStreetMap contributors.</small></footer></div>',
  '<div class="mm"><header>${rw()}</header><nav></nav><section class="sheet hide"><h2></h2><div class="body"></div></section><footer><span class="keys"><span><kbd>↑</kbd><kbd>↓</kbd>Move</span><span><kbd>Enter</kbd>Select</span><span class="esc hide"><kbd>Esc</kbd>Back</span></span><small>Pushpa Raj Ride · Characters and story are fictional. Map © OpenStreetMap contributors.</small></footer></div>',
  'Main menu markup (remove Kanpur/chai/Siddhanth)'
);

// 4. Pause menu markup: remove Made by Siddhanth Kapoor & Ek chai pila do button
js = replaceExact(
  js,
  '<a class="by" href="./about" target="_blank">Made by Siddhanth Kapoor</a><button data-f class="chaib">${TE}Ek chai pila do</button><button data-f class="quit">Main menu</button>',
  '<button data-f class="quit">Main menu</button>',
  'Pause menu footer (remove Siddhanth/chai)'
);

// 5. Safely remove .chaib onclick handlers now that buttons are gone
js = replaceExact(
  js,
  'r(`.pm .chaib`).onclick=()=>{S=``,x.forEach(e=>{e.classList.remove(`on`),e.removeAttribute(`aria-current`)}),a.querySelector(`footer .keys`).innerHTML=``,h(`chai`,l),g(l)},r(`.mm .chaib`).onclick=e=>_(`chai`,`Ek chai pila do`,e.currentTarget),',
  '',
  'Remove .chaib click bindings'
);

// 6. Remove toast promoting "Ek chai pila do" while preserving mission completion push
js = replaceExact(
  js,
  'a&&(this.s.done.push(e.d.id),this.s.done.length===3||this.s.done.length===8)&&setTimeout(()=>t.hud.toast(`Enjoying it? "Ek chai pila do" is in the menu. Game free hai, free rahega.`,`info`),15e3);',
  'a&&this.s.done.push(e.d.id);',
  'Remove Ek chai pila do toast (keep done.push)'
);

// 7. Neutralize remaining Kanpur identity strings in menus/toasts
js = replaceExact(
  js,
  '`That is not a Kanpur save file`',
  '`That is not a valid save file`',
  'Save error text'
);
js = replaceExact(
  js,
  '`Champion talker of Kanpur`',
  '`Champion talker of the city`',
  'Talker rank title'
);

// 8. Also check the loading screen first-run city splash? Keep gameplay map untouched, only menu/load!
fs.writeFileSync(jsPath, js, 'utf8');

console.log('Patching index-BQ2_sybp.css...');
let css = fs.readFileSync(cssPath, 'utf8');
// Append targeted overrides at end of CSS so the 960x803 Pushpa Raj Ride logo looks bold & balanced
const marker = '/* PUSHPA_RAJ_RIDE_BRANDING */';
if (!css.includes(marker)) {
  css += `\n${marker}
#load .lg{width:min(17.5rem,24vw);top:2rem;left:3rem;filter:drop-shadow(0 10px 26px rgba(0,0,0,.72))}
.mm header{width:min(13.5rem,20vw);filter:drop-shadow(0 8px 20px rgba(0,0,0,.68))}
.mm nav{padding-bottom:1.2rem}
.mm nav button{padding:.34rem .8rem;font-size:1.52rem}
.pm header .logo{flex:none;width:4.4rem;filter:drop-shadow(0 4px 12px rgba(0,0,0,.55))}
#load .by,.chaib{display:none!important}
@media(max-width:900px){
  #load .lg{width:13rem;top:1.2rem;left:1.5rem}
  .mm header{width:9.5rem}
  .pm header .logo{width:3.6rem}
}
`;
  fs.writeFileSync(cssPath, css, 'utf8');
  console.log('  OK: Appended Pushpa Raj Ride logo/menu CSS overrides');
} else {
  console.log('  SKIP: CSS marker already present');
}

// 9. Update CREDITS.md heading cleanly while preserving third-party attributions
console.log('Patching CREDITS.md...');
let credits = fs.readFileSync(creditsPath, 'utf8');
if (credits.startsWith('# Kanpur: Bhaukaal City - credits')) {
  credits = '# Pushpa Raj Ride - credits' + credits.slice('# Kanpur: Bhaukaal City - credits'.length);
  fs.writeFileSync(creditsPath, credits, 'utf8');
  console.log('  OK: Updated CREDITS.md heading');
} else {
  console.log('  NOTE: CREDITS.md heading already updated or different');
}
console.log('All patches applied successfully!');
