import fs from 'node:fs';
const files = ['kanpur-game-main/assets/index-CdHvFLdu.js', 'kanpur-game-main/assets/models-CHDbM8y2.js', 'kanpur-game-main/assets/geo3-CH69DF-L.js'];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const pat of [/bunty/gi, /models\/people/gi, /LOD0_skin|LOD0_cloth|LOD0_hair|LOD0_eyes/g]) {
    const m = [...s.matchAll(pat)];
    if (m.length) {
      console.log(`\n${f} :: ${pat} (${m.length} hits)`);
      for (const h of m.slice(0, 6)) {
        console.log(' ', s.slice(Math.max(0, h.index - 60), Math.min(s.length, h.index + 120)).replace(/\s+/g, ' '));
      }
    }
  }
}
