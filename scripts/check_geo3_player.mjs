import fs from 'node:fs';
const s = fs.readFileSync('kanpur-game-main/assets/geo3-CH69DF-L.js', 'utf8');
for (const pat of [/function er\(/g, /bunty_LOD|lod0|lod1|alpha_mask/g]) {
  const m = [...s.matchAll(pat)];
  console.log(`\n=== ${pat}: ${m.length} hits ===`);
  for (const h of m.slice(0, 6)) {
    console.log(' ', s.slice(Math.max(0, h.index - 80), Math.min(s.length, h.index + 320)).replace(/\s+/g, ' '));
  }
}
