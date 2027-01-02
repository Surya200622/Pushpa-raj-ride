import fs from 'node:fs';
const js = fs.readFileSync('kanpur-game-main/assets/index-CdHvFLdu.js', 'utf8');

for (const [label, start, end] of [
  ['load tips & stages (907500-912000)', 907500, 912000],
  ['menu setup (949800-954000)', 949800, 954000],
  ['menu buttons/footer check (954000-957607)', 954000, 957607],
]) {
  console.log(`\n=== ${label} ===`);
  console.log(js.slice(start, end));
}

// Check Siddhanth / chai / about / Rockstar
for (const pat of [/Siddhanth/gi, /Ek chai/gi, /chai pila/gi, /Rockstar/gi, /Fan-made/gi, /\.\/about/gi, /buymeacoffee|ko-fi|upi|razorpay/gi]) {
  const m = [...js.matchAll(pat)];
  console.log(`\nPattern ${pat}: ${m.length} matches`);
  for (const hit of m) {
    console.log(`  [${hit.index}] ${js.slice(Math.max(0, hit.index - 60), Math.min(js.length, hit.index + 100))}`);
  }
}
