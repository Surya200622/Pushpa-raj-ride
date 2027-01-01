import fs from 'fs';
import path from 'path';

const ROOT = 'd:/download/gully-rush-coimbatore/kanpur-game-main';
const OUT_MAP = 'd:/download/gully-rush-coimbatore/scripts/.kanpur_voice_source.json';
fs.mkdirSync(path.dirname(OUT_MAP), { recursive: true });

const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio/manifest.json'), 'utf8'));
const voiceMeta = mf.voice;
const voiceKeys = Object.keys(voiceMeta);

// Gather every (id -> { hi, ro, en, mood, gender }) from ALL data/*.json files
const textById = new Map();
function addEntry(id, obj) {
  if (!id || typeof id !== 'string') return;
  const hi = typeof obj === 'string' ? obj : (obj.hi || obj.text || obj.line || '');
  const ro = typeof obj === 'object' && obj ? (obj.ro || obj.hinglish || '') : '';
  const en = typeof obj === 'object' && obj ? (obj.en || obj.result_en || '') : '';
  if (!hi && !ro && !en) return;
  if (!textById.has(id)) {
    textById.set(id, { hi: String(hi || ro || en).trim(), ro: String(ro).trim(), en: String(en).trim() });
  }
}

function walk(node, keyHint = '') {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item, i) => walk(item, `${keyHint}_${i}`));
    return;
  }
  if (typeof node.id === 'string') {
    if (typeof node.hi === 'string' || typeof node.text === 'string' || typeof node.line === 'string') {
      addEntry(node.id, node);
    }
    if (typeof node.audio === 'string') {
      const ak = node.audio.replace(/^voice\//, '').replace(/\.mp3$/, '');
      addEntry(ak, node);
    }
  }
  if (keyHint && (typeof node.hi === 'string' || typeof node.ro === 'string')) {
    addEntry(keyHint, node);
  }
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === 'string' && voiceMeta[k]) {
      addEntry(k, v);
    } else if (v && typeof v === 'object') {
      walk(v, k);
    }
  }
}

const jsonFiles = [
  'data/story/barks.json',
  'data/story/missions.json',
  'data/story/bakaiti.json',
  'data/story/easter_eggs.json',
  'data/story/extras.json',
  'data/story/radio.json',
  'data/story/ranga.json',
  'data/story/shop.json',
  'data/story/places.json',
  'data/story/signs.json',
  'data/scenes/lines.json',
  'data/school/lines.json',
  'data/school/quiz.json',
];

for (const jf of jsonFiles) {
  const full = path.join(ROOT, jf);
  if (fs.existsSync(full)) {
    walk(JSON.parse(fs.readFileSync(full, 'utf8')));
  }
}

// Resolve every one of the 1,467 manifest keys (exact -> strip @suffix -> fallback contextual)
const fallbackByPrefix = {
  call_sabzi: 'வணக்கம் அண்ணா! காய்கறி ஃப்ரெஷ்ஷா இருக்கு, வாங்க வாங்க!',
  call_kabadi: 'பழைய பேப்பர், இரும்பு, பிளாஸ்டிக் இருந்தா குடுங்கண்ணா!',
  call_chai: 'சூடான டீ, காபி, வடை ரெடியா இருக்கு வாங்க!',
  call_auto: 'ஆட்டோ! எங்க போகணும் அண்ணா? ஏறுங்க!',
  call_chaat: 'சூப்பர் பானி பூரி, மசால் பூரி வாங்க!',
  call_flower: 'ஃப்ரெஷ் மல்லிகைப்பூ, ரோஜாப்பூ வாங்கம்மா!',
  sk_no: 'இல்லண்ணா, இப்போ ஸ்டாக் இல்ல.',
  sk_yes: 'ஆமாங்கண்ணா, இருக்கு வாங்க!',
  sk_bye: 'சரிங்கண்ணா, போயிட்டு வாங்க!',
  m04_talk: 'கொஞ்சம் பாருங்கண்ணா, இந்த வேலைய முடிச்சிட்டு போலாம்.',
  m07: 'சீக்கிரம் போங்கண்ணா, நேரமாச்சு!',
  m08: 'இங்கதான் இருக்கு, பாத்து எடுங்க.',
  m09: 'ரெடியா இருங்க, இப்போ கிளம்பலாம்.',
  ped: 'ஏண்ணா, பாத்து போங்க!',
  driver: 'ஓரமா போங்கண்ணா, ஹாரன் அடிச்சா கேக்கலையா?',
  police: 'வண்டிய ஓரமா நிறுத்துங்க! லைசன்ஸ் எடுங்க.',
  horn: 'என்னண்ணா சும்மா ஹாரன் அடிச்சிட்டே இருக்கீங்க?',
  aunty: 'கொஞ்சம் பாத்து போங்க தம்பி!',
  student: 'செம மாப்ள, கெத்தா இருக்கு!',
  player: 'வழி விடுங்கண்ணா, அவசரம்!',
  vehicle: 'வண்டி சூப்பரா போகுதுண்ணா!',
  carjack: 'டேய்! என்னோட வண்டிய எங்கடா எடுக்குற?',
  wrong: 'ராங் ரூட்ல வரீங்கண்ணா, பாத்து ஓட்டுங்க!',
  speeding: 'கொஞ்சம் மெதுவா ஓட்டுங்கண்ணா!',
  fare: 'இறங்கிக்கோங்க, மீட்டர் காசு குடுங்கண்ணா.',
  shopkeeper: 'வாங்கண்ணா, என்ன வேணும் சொல்லுங்க?',
  chaiwala: 'ஒரு ஸ்ட்ராங் டீ போட்டுடுறேன்ண்ணா!',
};

const result = {};
let exact = 0;
let baseMatch = 0;
let fallback = 0;

for (const key of voiceKeys) {
  const meta = voiceMeta[key];
  let entry = textById.get(key);
  if (entry) {
    exact++;
  } else {
    const base = key.split('@')[0];
    entry = textById.get(base);
    if (entry) {
      baseMatch++;
    } else {
      // Try prefix match on fallback table
      const matchedPref = Object.keys(fallbackByPrefix).find((p) => key.startsWith(p));
      const taFallback = matchedPref
        ? fallbackByPrefix[matchedPref]
        : meta.gender === 'f'
        ? 'கொஞ்சம் பாத்து போங்கண்ணா!'
        : 'என்னங்கண்ணா, எல்லாம் நல்லா இருக்கா?';
      entry = { hi: '', ro: '', en: '', presetTa: taFallback };
      fallback++;
    }
  }
  result[key] = {
    file: meta.file,
    gender: meta.gender || 'm',
    voice: meta.voice || (meta.gender === 'f' ? 'f_mid' : 'm_mid'),
    mood: meta.mood || 'neutral',
    duration: meta.duration || 2.0,
    hi: entry.hi || '',
    ro: entry.ro || '',
    en: entry.en || '',
    presetTa: entry.presetTa || '',
  };
}

fs.writeFileSync(OUT_MAP, JSON.stringify(result, null, 2), 'utf8');
const uniqueHi = new Set(Object.values(result).map((r) => r.hi).filter(Boolean));
console.log(`Total=${voiceKeys.length} exact=${exact} baseMatch=${baseMatch} fallback=${fallback} uniqueHindi=${uniqueHi.size}`);
