import fs from 'node:fs';
const all = JSON.parse(fs.readFileSync('scripts/tamil_batches/all_unique.json', 'utf8'));
const row = all.find(r => r.id === 305);
const src = JSON.parse(fs.readFileSync('scripts/.kanpur_voice_source.json', 'utf8'));
const done = JSON.parse(fs.readFileSync('scripts/.tamil_synth_done.json', 'utf8'));
const keys = Object.entries(src).filter(([, v]) => v.hi === row.hi).map(([k]) => k);
const nextDone = done.filter(k => !keys.includes(k));
fs.writeFileSync('scripts/.tamil_synth_done.json', JSON.stringify(nextDone), 'utf8');
console.log('Queued regen for keys:', keys, 'sampleFile:', row.sampleFile);
