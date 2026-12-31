// scripts/gh_payload.mjs — « node scripts/gh_payload.mjs <préfixe1> [<préfixe2>…] » : imprime le tableau JSON
// [{path, content}] prêt à coller dans push_files, depuis gh-export/ (contenu exact, échappement JSON).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const man = JSON.parse(readFileSync('gh-export/MANIFEST.json', 'utf8'));
const prefixes = process.argv.slice(2);
const items = man.items.filter((m) => prefixes.some((p) => m.path === p || m.path.startsWith(p)));
console.log(JSON.stringify(items.map((m) => ({ path: m.path, content: readFileSync(join('gh-export', m.path), 'utf8') }))));
console.error(`${items.length} fichiers, ${(items.reduce((a, m) => a + m.bytes, 0) / 1024).toFixed(0)} Ko →`, items.map((m) => m.path).join(' '));
