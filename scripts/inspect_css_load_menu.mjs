import fs from 'node:fs';
const css = fs.readFileSync('kanpur-game-main/assets/index-BQ2_sybp.css', 'utf8');
const idx = css.indexOf('#load');
console.log(css.slice(Math.max(0, idx - 200), Math.min(css.length, idx + 3000)));
