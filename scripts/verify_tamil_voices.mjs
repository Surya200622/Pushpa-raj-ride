import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dirs = [
  path.join(root, 'kanpur-game-main', 'audio', 'voice'),
  path.join(root, 'dist', 'kanpur-game', 'audio', 'voice'),
];

for (const d of dirs) {
  if (!fs.existsSync(d)) {
    console.log('MISSING DIR:', d);
    continue;
  }
  const files = fs.readdirSync(d).filter(f => f.toLowerCase().endsWith('.mp3'));
  let small = 0;
  let totalBytes = 0;
  for (const f of files) {
    const sz = fs.statSync(path.join(d, f)).size;
    totalBytes += sz;
    if (sz < 512) small++;
  }
  console.log(d, '=> mp3:', files.length, '| small(<512B):', small, '| totalMB:', (totalBytes / 1024 / 1024).toFixed(2));
}

const oldTr = JSON.parse(fs.readFileSync(path.join(root, 'scripts', '.tamil_translations_old_google.json'), 'utf8'));
const newTr = JSON.parse(fs.readFileSync(path.join(root, 'scripts', '.tamil_translations.json'), 'utf8'));
const all = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'tamil_batches', 'all_unique.json'), 'utf8'));

const sampleIds = [1, 5, 7, 59, 93, 105, 108, 130, 181, 207, 258, 305, 611, 633, 651, 965];
console.log('\n--- BEFORE (Google Translate Thuya/Broken) vs AFTER (Natural Spoken Tamil) ---');
for (const id of sampleIds) {
  const row = all.find(r => r.id === id);
  if (!row) continue;
  console.log(`[${row.prefix}:${row.gender}:${row.mood}] ${row.hi}`);
  console.log(`  OLD: ${oldTr[row.hi] || '(none)'}`);
  console.log(`  NEW: ${newTr[row.hi] || '(none)'}`);
}
