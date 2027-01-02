import fs from 'node:fs';
import path from 'node:path';

const filesToScan = [
  'kanpur-game-main/play.html',
  'dist/kanpur-game/play.html',
  'kanpur-game-main/assets/index-CdHvFLdu.js',
  'dist/kanpur-game/assets/index-CdHvFLdu.js',
  'src/components/GandhipuramCityView.tsx',
];

const needles = [
  /GTA Kanpur/gi,
  /Bhaukaal City/gi,
  /Made by Siddhanth/gi,
  /Rockstar Games/gi,
  /Ek chai pila do/gi,
  /That is not a Kanpur save file/gi,
];

for (const f of filesToScan) {
  const txt = fs.readFileSync(f, 'utf8');
  const hits = [];
  for (const rx of needles) {
    const m = txt.match(rx);
    if (m) hits.push(`${rx.source}:${m.length}`);
  }
  console.log(f, '=>', hits.length ? 'FOUND ' + hits.join(', ') : 'CLEAN');
}

for (const dir of ['kanpur-game-main/ui', 'dist/kanpur-game/ui']) {
  const items = ['load-1.webp','load-2.webp','load-3.webp','load-4.webp','logo.webp','icon-32.png','preview.jpg'];
  console.log(dir, items.map(n => `${n}:${Math.round(fs.statSync(path.join(dir, n)).size/1024)}KB`).join(' '));
}
