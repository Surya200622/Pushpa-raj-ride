import fs from 'node:fs';
const oldTr = JSON.parse(fs.readFileSync('scripts/.tamil_translations.json', 'utf8'));
fs.writeFileSync('scripts/.tamil_translations_old_google.json', JSON.stringify(oldTr, null, 2), 'utf8');
console.log('Saved old Google Translate backup:', Object.keys(oldTr).length, 'entries');
