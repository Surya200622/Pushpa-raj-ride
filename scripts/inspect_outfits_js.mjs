import fs from 'node:fs';
const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');
for (const pat of [/ug=\{[^}]{0,500}/g, /hoodie_red/g]) {
  const m = [...js.matchAll(pat)];
  console.log(`\n=== ${pat}: ${m.length} hits ===`);
  for (const h of m.slice(0, 10)) {
    console.log(`  [${h.index}] ${js.slice(Math.max(0, h.index - 120), Math.min(js.length, h.index + 240)).replace(/\s+/g, ' ')}`);
  }
}
const modelsJs = fs.readFileSync('kanpur-game-main/assets/models-CHDbM8y2.js', 'utf8');
for (const pat of [/hoodie_red|outfit|bunty|cloth/gi]) {
  const m = [...modelsJs.matchAll(pat)];
  console.log(`\n=== models.js ${pat}: ${m.length} hits ===`);
  for (const h of m.slice(0, 15)) {
    console.log(`  [${h.index}] ${modelsJs.slice(Math.max(0, h.index - 80), Math.min(modelsJs.length, h.index + 160)).replace(/\s+/g, ' ')}`);
  }
}
