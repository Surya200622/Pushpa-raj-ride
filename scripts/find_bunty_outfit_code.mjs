import fs from 'node:fs';
import path from 'node:path';
const dir = 'kanpur-game-main/assets';
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const needle of ['hoodie_red', 'kurta_maroon', 'bunty']) {
    let idx = s.indexOf(needle);
    if (idx !== -1) console.log(f, needle, '->', s.slice(Math.max(0, idx - 60), idx + 140).replace(/\s+/g, ' '));
  }
}
