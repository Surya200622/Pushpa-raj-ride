import fs from 'node:fs';
const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');

for (const name of ['wE=', 'nD=', 'rD=']) {
  const idx = js.indexOf(name);
  console.log(`\n=== ${name} [${idx}] ===`);
  console.log(js.slice(Math.max(0, idx - 40), Math.min(js.length, idx + 1500)));
}

console.log('\n=== menu code [950100..954500] ===');
console.log(js.slice(950100, 954500));
