import fs from 'node:fs';
const s = fs.readFileSync('kanpur-game-main/assets/geo3-CH69DF-L.js', 'utf8');
const idx = s.indexOf('async function cr(');
console.log('=== geo3.js cr() + instantiate ===');
console.log(s.slice(Math.max(0, idx - 1600), Math.min(s.length, idx + 2200)));
