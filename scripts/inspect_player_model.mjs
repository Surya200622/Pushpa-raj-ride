import fs from 'node:fs';
const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');
for (const pat of [/hero\.glb|player\.glb|people\/[a-zA-Z0-9._-]+/g, /outfits|outfit|shirt|gamchha|clothes/gi]) {
  const m = [...js.matchAll(pat)];
  console.log(`\n=== ${pat}: ${m.length} hits ===`);
  for (const h of m.slice(0, 20)) {
    console.log(`  [${h.index}] ${js.slice(Math.max(0, h.index - 60), Math.min(js.length, h.index + 120)).replace(/\s+/g, ' ')}`);
  }
}
