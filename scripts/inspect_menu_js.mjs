import fs from 'node:fs';

const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');

for (const needle of ['ui/logo.webp', 'ui/load-', 'class="by"', 'class="mm"', 'id="menu"', 'Starting engine', 'Kanpur']) {
  let idx = js.indexOf(needle);
  if (idx === -1) { console.log(`NOT FOUND: ${needle}`); continue; }
  if (needle === 'Kanpur') {
    // Only show matches in the last 200KB (UI/menu/loading section)
    let count = 0;
    let p = 700000;
    console.log(`\n=== ${needle} (offset >= 700000) ===`);
    while ((p = js.indexOf(needle, p)) !== -1 && count < 40) {
      count++;
      console.log(`  [${p}] ${js.slice(Math.max(0, p - 100), Math.min(js.length, p + 140))}`);
      p += needle.length;
    }
    continue;
  }
  let p = 0, c = 0;
  console.log(`\n=== ${needle} ===`);
  while ((p = js.indexOf(needle, p)) !== -1 && c < 8) {
    c++;
    console.log(`  [${p}] ${js.slice(Math.max(0, p - 300), Math.min(js.length, p + 500))}`);
    p += needle.length;
  }
}
