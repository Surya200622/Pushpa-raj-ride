import fs from 'node:fs';
const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');
const idx = js.indexOf('vE=');
console.log('=== vE= ===');
console.log(js.slice(Math.max(0, idx - 20), Math.min(js.length, idx + 2200)));

const crIdx = js.indexOf('credits(');
console.log('\n=== credits ===');
console.log(js.slice(Math.max(0, crIdx - 40), Math.min(js.length, crIdx + 1200)));

const altIdx = js.indexOf('credits:');
console.log('\n=== credits: ===');
if (altIdx > -1) console.log(js.slice(Math.max(0, altIdx - 40), Math.min(js.length, altIdx + 1200)));
