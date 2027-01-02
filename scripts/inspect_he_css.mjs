import fs from 'node:fs';
const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');
for (const fn of ['function hE(', 'function mE(', 'function _E(']) {
  const idx = js.indexOf(fn);
  console.log(`\n=== ${fn} [${idx}] ===`);
  console.log(js.slice(idx, idx + 1500));
}
const vEidx = js.indexOf('var vE=');
const vEend = js.indexOf('.split(', vEidx);
console.log('\n=== full vE ===');
console.log(js.slice(vEidx, vEend + 40));
