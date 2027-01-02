import fs from 'node:fs';
const css = fs.readFileSync('kanpur-game-main/assets/index-BQ2_sybp.css', 'utf8');
for (const pat of [
  /#load[^{]*{[^}]*}/g,
  /\.ims[^{]*{[^}]*}/g,
  /@keyframes pan{[^}]*}/g,
  /\.mm[^{]*{[^}]*}/g,
  /\/\* PUSHPA_RAJ_RIDE_BRANDING \*\/[\s\S]*/g,
]) {
  console.log(`\n=== ${pat} ===`);
  console.log((css.match(pat) || []).join('\n'));
}
