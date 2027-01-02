import fs from 'node:fs';
import path from 'node:path';
const dir = 'character-model (1)/src/scene';
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.ts') && !x.endsWith('.test.ts'))) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  const imports = s.match(/from\s+['"][^'"]+['"]/g) || [];
  const urls = s.match(/['"]\/(?:assets|bunty)[^'"]*['"]/g) || [];
  console.log(`${f} (${s.length}B): imports=[${imports.join(', ')}] urls=[${urls.join(', ')}]`);
}
