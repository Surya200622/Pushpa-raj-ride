import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcPath = path.join(root, 'scripts', '.kanpur_voice_source.json');
const trPath = path.join(root, 'scripts', '.tamil_translations.json');
const outDir = path.join(root, 'scripts', 'tamil_batches');
fs.mkdirSync(outDir, { recursive: true });

const srcRaw = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
const src = Array.isArray(srcRaw) ? srcRaw : Object.values(srcRaw);
const tr = fs.existsSync(trPath) ? JSON.parse(fs.readFileSync(trPath, 'utf8')) : {};

const byHi = new Map();
const fallbacks = [];

for (const item of src) {
  const prefix = path.basename(item.file || '').split('_')[0];
  const hi = (item.hi || '').trim();
  if (!hi) {
    fallbacks.push({ file: item.file, gender: item.gender, voice: item.voice, mood: item.mood, en: item.en, ro: item.ro, presetTa: item.presetTa });
    continue;
  }
  if (!byHi.has(hi)) {
    byHi.set(hi, {
      id: byHi.size,
      prefix,
      count: 0,
      gender: item.gender,
      voice: item.voice,
      mood: item.mood,
      hi,
      ro: item.ro || '',
      en: item.en || '',
      oldTa: tr[hi] || '',
      sampleFile: item.file,
      prefixes: new Set([prefix]),
    });
  }
  const rec = byHi.get(hi);
  rec.count++;
  rec.prefixes.add(prefix);
}

const all = [...byHi.values()].map(r => ({
  id: r.id,
  prefix: r.prefix,
  prefixes: [...r.prefixes],
  count: r.count,
  gender: r.gender,
  voice: r.voice,
  mood: r.mood,
  hi: r.hi,
  ro: r.ro,
  en: r.en,
  sampleFile: r.sampleFile,
}));

// Save compact master index
fs.writeFileSync(path.join(outDir, 'all_unique.json'), JSON.stringify(all, null, 2), 'utf8');
fs.writeFileSync(path.join(outDir, 'fallbacks.json'), JSON.stringify(fallbacks, null, 2), 'utf8');

// Group by prefix counts
const counts = {};
for (const r of all) {
  counts[r.prefix] = (counts[r.prefix] || 0) + 1;
}
const sortedPrefixes = Object.entries(counts).sort((a, b) => b[1] - a[1]);
console.log('Total unique Hindi:', all.length, '| Fallbacks:', fallbacks.length);
console.log('Prefixes:', sortedPrefixes.map(([k, v]) => k + ':' + v).join(', '));

// Priority groups -> compact TSV-like text files for fast reading & editing
const p1Set = new Set(['ped', 'vehicle', 'driver', 'police', 'horn', 'aunty', 'student', 'carjack', 'wrong', 'speeding', 'uncle', 'cow', 'power', 'night', 'rain', 'player', 'chaiwala', 'shopkeeper', 'sk', 'call']);
const p1 = all.filter(r => p1Set.has(r.prefix));
const p2a = all.filter(r => !p1Set.has(r.prefix) && ['bk', 'fare'].includes(r.prefix));
const p2b = all.filter(r => !p1Set.has(r.prefix) && ['cs', 'ev', 'sch', 'egg'].includes(r.prefix));
const p2c = all.filter(r => !p1Set.has(r.prefix) && ['rg', 'radio', 'ch', 'mms'].includes(r.prefix));
const p2d = all.filter(r => !p1Set.has(r.prefix) && !['bk', 'fare', 'cs', 'ev', 'sch', 'egg', 'rg', 'radio', 'ch', 'mms'].includes(r.prefix));

function dumpTxt(name, rows) {
  const lines = rows.map(r => `${r.id}\t[${r.prefix}:${r.count}:${r.gender}:${r.mood || ''}]\tHI: ${r.hi}\tRO: ${r.ro}\tEN: ${r.en}`);
  fs.writeFileSync(path.join(outDir, name), lines.join('\n'), 'utf8');
  console.log(name, rows.length, 'lines');
}

dumpTxt('batch1_street.txt', p1);
dumpTxt('batch2_bk_fare.txt', p2a);
dumpTxt('batch3_cs_ev_sch_egg.txt', p2b);
dumpTxt('batch4_rg_radio_ch_mms.txt', p2c);
dumpTxt('batch5_missions.txt', p2d);
