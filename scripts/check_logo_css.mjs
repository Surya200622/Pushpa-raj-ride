import fs from 'node:fs';
const css = fs.readFileSync('kanpur-game-main/assets/index-BQ2_sybp.css', 'utf8');
for (const pat of [/\.pm header[^}]*}/g, /\.logo[^}]*}/g, /\.chaib[^}]*}/g, /#load \.lg[^}]*}/g, /\.mm header[^}]*}/g]) {
  console.log(`\n${pat}:`);
  console.log((css.match(pat) || []).join('\n'));
}
