import fs from 'node:fs';
import path from 'node:path';

const root = 'kanpur-game-main';
const jsFile = path.join(root, 'assets', 'index-CdHvFLdu.js');
const cssFile = path.join(root, 'assets', 'index-BQ2_sybp.css');
const js = fs.readFileSync(jsFile, 'utf8');
const css = fs.readFileSync(cssFile, 'utf8');

console.log('JS size:', js.length, 'CSS size:', css.length);

// Find all references to ./ui/ or ui/
const uiRefs = [...new Set(js.match(/ui\/[a-zA-Z0-9._-]+/g) || [])];
const cssUiRefs = [...new Set(css.match(/ui\/[a-zA-Z0-9._-]+/g) || [])];
console.log('JS ui/ refs:', uiRefs);
console.log('CSS ui/ refs:', cssUiRefs);

// Find occurrences of GTA, Kanpur, Bhaukaal, title/menu strings
function showMatches(text, label, regex) {
  const matches = [];
  let m;
  let count = 0;
  while ((m = regex.exec(text)) !== null) {
    count++;
    if (matches.length < 40) {
      const start = Math.max(0, m.index - 80);
      const end = Math.min(text.length, m.index + m[0].length + 120);
      matches.push(`  [${m.index}] ${text.slice(start, end).replace(/\s+/g, ' ')}`);
    }
  }
  console.log(`\n=== ${label}: ${count} matches ===`);
  for (const s of matches) console.log(s);
}

showMatches(js, 'GTA', /GTA/gi);
showMatches(js, 'Bhaukaal', /Bhaukaal/gi);
showMatches(js, 'load-', /load-[0-9a-z._-]+/gi);
showMatches(js, 'logo.webp', /logo\.webp/gi);
showMatches(js, 'document.title', /document\.title[^;]{0,80}/g);
showMatches(js, 'Kanpur (in menu/title/about/credits context)', /.{0,30}(?:Kanpur|कानपुर).{0,30}/gi);
showMatches(css, 'CSS #load / .lg / .ims / menu', /(?:#load|\.lg|\.ims|#menu|\.menu|\.title|\.splash)[^}]{0,220}/g);
