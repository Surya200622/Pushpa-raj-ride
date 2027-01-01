import fs from 'fs';

const SRC_MAP = 'd:/download/gully-rush-coimbatore/scripts/.kanpur_voice_source.json';
const CACHE_PATH = 'd:/download/gully-rush-coimbatore/scripts/.tamil_translations.json';

const source = JSON.parse(fs.readFileSync(SRC_MAP, 'utf8'));
const cache = fs.existsSync(CACHE_PATH) ? JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')) : {};

const pending = [...new Set(Object.values(source).map((e) => e.hi).filter((h) => h && !cache[h]))];
console.log(`Cached=${Object.keys(cache).length}, Pending=${pending.length}`);

// Polish literary Tamil output into natural spoken Coimbatore (Kongu) Tamil for crisp street TTS!
function polishCoimbatoreTamil(ta) {
  let s = ta.trim();
  const swaps = [
    [/வாருங்கள்/g, 'வாங்கண்ணா'],
    [/போங்கள்/g, 'போங்க'],
    [/செல்லுங்கள்/g, 'போங்க'],
    [/நில்லுங்கள்/g, 'நில்லுங்க'],
    [/பாருங்கள்/g, 'பாருங்க'],
    [/சொல்லுங்கள்/g, 'சொல்லுங்க'],
    [/கொடுங்கள்/g, 'குடுங்க'],
    [/கேளுங்கள்/g, 'கேளுங்க'],
    [/எடுத்துக்கொள்ளுங்கள்/g, 'எடுத்துக்கோங்க'],
    [/ஓட்டுங்கள்/g, 'ஓட்டுங்க'],
    [/பார்க்கவும்/g, 'பாருங்க'],
    [/செய்யுங்கள்/g, 'பண்ணுங்க'],
    [/செய்கிறீர்கள்/g, 'பண்றீங்க'],
    [/இருக்கிறீர்கள்/g, 'இருக்கீங்க'],
    [/வருகிறீர்கள்/g, 'வர்றீங்க'],
    [/போகிறீர்கள்/g, 'போறீங்க'],
    [/இருக்கிறேன்/g, 'இருக்கேன்'],
    [/வருகிறேன்/g, 'வர்றேன்'],
    [/போகிறேன்/g, 'போறேன்'],
    [/இருக்கிறது/g, 'இருக்கு'],
    [/உள்ளது/g, 'இருக்கு'],
    [/இல்லை, இல்லையா\?/g, 'இல்லையா?'],
    [/அவர்கள்/g, 'அவங்க'],
    [/நீங்கள்/g, 'நீங்க'],
    [/நாங்கள்/g, 'நாங்க'],
    [/உங்கள்/g, 'உங்க'],
    [/எங்கள்/g, 'எங்க'],
    [/என்னுடைய/g, 'என்னோட'],
    [/உன்னுடைய/g, 'உன்னோட'],
    [/சகோதரா/g, 'அண்ணா'],
    [/நண்பரே/g, 'மாப்ள'],
    [/மிகவும்/g, 'ரொம்ப'],
    [/கொஞ்சம் கவனமாக/g, 'கொஞ்சம் பாத்து'],
    [/கவனமாக/g, 'பாத்து'],
    [/வேகமாக/g, 'ஸ்பீடா'],
    [/மெதுவாக/g, 'மெதுவா'],
    [/வண்டி ஓட்டு/g, 'வண்டிய ஓட்டு'],
    [/கான்பூர்/g, 'கோவை'],
    [/கிரீன் பார்க்/g, 'ரேஸ் கோர்ஸ்'],
  ];
  for (const [re, rep] of swaps) s = s.replace(re, rep);
  // Strip any leftover Devanagari characters if any slipped through
  s = s.replace(/[\u0900-\u097F]+/g, '').replace(/\s+/g, ' ').trim();
  return s || ta.trim();
}

async function translateOne(hi) {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=hi&tl=ta&dt=t&q=' +
    encodeURIComponent(hi);
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw = Array.isArray(data?.[0]) ? data[0].map((seg) => seg[0] || '').join('') : '';
      if (!raw.trim()) throw new Error('Empty translation');
      cache[hi] = polishCoimbatoreTamil(raw);
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  return false;
}

let cursor = 0;
let done = 0;
let failed = 0;
const CONCURRENCY = 12;

async function worker() {
  while (cursor < pending.length) {
    const idx = cursor++;
    const ok = await translateOne(pending[idx]);
    if (ok) done++;
    else failed++;
    if ((done + failed) % 100 === 0) {
      fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
      console.log(`Progress: ${done + failed}/${pending.length} (ok=${done}, fail=${failed})`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
console.log(`DONE! Translated=${done}, Failed=${failed}, TotalCached=${Object.keys(cache).length}`);
const sample = Object.entries(cache).slice(0, 6);
for (const [h, t] of sample) console.log(`  HI: ${h}\n  TA: ${t}`);
