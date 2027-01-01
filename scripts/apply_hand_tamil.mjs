import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bDir = path.join(root, 'scripts', 'tamil_batches');
const allUnique = JSON.parse(fs.readFileSync(path.join(bDir, 'all_unique.json'), 'utf8'));

const mergedById = {};
for (const f of ['ta_batch1.json', 'ta_batch2.json', 'ta_batch3.json', 'ta_batch4.json', 'ta_batch5.json']) {
  const data = JSON.parse(fs.readFileSync(path.join(bDir, f), 'utf8'));
  for (const [k, v] of Object.entries(data)) {
    mergedById[k] = String(v).trim();
  }
}

const outMap = {};
const missing = [];
for (const row of allUnique) {
  const ta = mergedById[String(row.id)];
  if (!ta) {
    missing.push({ id: row.id, prefix: row.prefix, hi: row.hi });
  } else {
    outMap[row.hi] = ta;
  }
}

if (missing.length > 0) {
  console.error('MISSING IDs:', missing.length, missing.slice(0, 20));
  process.exit(1);
}

const trPath = path.join(root, 'scripts', '.tamil_translations.json');
fs.writeFileSync(trPath, JSON.stringify(outMap, null, 2), 'utf8');
console.log('Wrote .tamil_translations.json with', Object.keys(outMap).length, 'hand-written spoken Tamil entries! (0 missing)');

// Also fix fallback presetTa entries in .kanpur_voice_source.json
const srcPath = path.join(root, 'scripts', '.kanpur_voice_source.json');
const srcRaw = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
const fallbackFixes = {
  'voice/call_sabzi_1.mp3': 'காய்கறி! ஃப்ரெஷ்ஷான காய்கறி வாங்க வாங்க!',
  'voice/call_sabzi_2.mp3': 'கீரை, தக்காளி, வெங்காயம்! வாங்கண்ணா வாங்க!',
  'voice/call_sabzi_3.mp3': 'ஃப்ரெஷ் காய்கறி வந்திருக்கு, வாங்கக்கா!',
  'voice/call_kabadi_1.mp3': 'பழைய பேப்பர், இரும்பு, பிளாஸ்டிக் இருந்தா குடுங்கண்ணா!',
  'voice/call_kabadi_2.mp3': 'பழைய சாமான், பேப்பர், இரும்பு வாங்குவோம்!',
  'voice/call_chai_1.mp3': 'சூடான டீ! இஞ்சி டீ வாங்க வாங்க!',
  'voice/call_chai_2.mp3': 'சூடா டீ, காபி, வடை ரெடியா இருக்கு!',
  'voice/call_auto_1.mp3': 'ஆட்டோ! எங்க போகணும்ண்ணா? ஏறுங்க!',
  'voice/call_auto_2.mp3': 'ஆட்டோ! வாங்கண்ணா, சீக்கிரம் ஏறுங்க!',
  'voice/call_auto_3.mp3': 'ஆட்டோ, ஆட்டோ! எங்க போகணும்?',
  'voice/call_auto_4.mp3': 'வாங்கண்ணா, ஆட்டோ ரெடி! ஏறுங்க!',
  'voice/call_chaat.mp3': 'சூடான பானிபூரி, மசால் பூரி வாங்க!',
  'voice/call_phal.mp3': 'ஃப்ரெஷ் பழம்! ஆப்பிள், வாழைப்பழம், மாம்பழம் வாங்க!',
  'voice/call_moongfali.mp3': 'வேர்க்கடலை! சூடான வேர்க்கடலை வாங்க!',
  'voice/m04_talk_01.mp3': 'கொஞ்சம் பாருங்கண்ணா, இந்த கரண்ட் வேலைய முடிச்சிட்டு போலாம்.',
  'voice/m04_talk_02.mp3': 'இங்க பாருடா, எத்தனை நேரமா கரண்ட் இல்ல!',
};

let fixedCount = 0;
for (const [key, entry] of Object.entries(srcRaw)) {
  const f = entry.file;
  if (fallbackFixes[f]) {
    entry.presetTa = fallbackFixes[f];
    fixedCount++;
  }
}
fs.writeFileSync(srcPath, JSON.stringify(srcRaw, null, 2), 'utf8');
console.log('Fixed', fixedCount, 'fallback presetTa entries in .kanpur_voice_source.json');
