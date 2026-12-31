// scripts/build.mjs — « génère un build » : npm run build
//  1. Vite build → Builds/Build vN/ (N s'incrémente, on n'écrase jamais un build)
//  2. Builds/index.html régénéré (page d'accueil)
//  3. Test dans Chrome au format iPhone (scripts/test_build.mjs) → résumé
//  Le commit git + tag build-vN se font ensuite à la main (voire docs/PIPELINE.md).
import { build } from 'vite';
import { readdirSync, existsSync, readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = resolve(process.cwd(), 'Builds');
if (!existsSync(ROOT)) mkdirSync(ROOT, { recursive: true });
const existing = readdirSync(ROOT).filter(d => /^Build v\d+$/i.test(d));
const N = existing.reduce((m, d) => Math.max(m, Number(/v(\d+)/i.exec(d)[1]) || 0), 0) + 1;
const OUT = join(ROOT, `Build v${N}`);
process.env.BUILD_OUT = OUT;

console.log(`Build v${N} → ${OUT}`);
await build({ base: './', logLevel: 'warn' });

// Service worker versionné par build : le cache se vide à chaque nouveau build.
const sw = join(OUT, 'sw.js');
if (existsSync(sw)) writeFileSync(sw, readFileSync(sw, 'utf8').replace('__SW_VERSION', JSON.stringify(`build-v${N}-${Date.now()}`)));

await import('./builds_index.mjs');

// Résumé : fichiers + poids
const files = readdirSync(OUT, { recursive: true }).filter(f => statSync(join(OUT, f)).isFile());
let total = 0;
for (const f of files) { const s = statSync(join(OUT, f)).size; total += s; console.log(`  ${(s / 1024).toFixed(1).padStart(8)} Ko  ${f}`); }
console.log(`  Total : ${(total / 1024).toFixed(0)} Ko`);

// Test dans Chrome (iPhone 13) : charge, console, erreurs, capture (jamais en CI : pas de Chrome)
if (process.env.CI) { console.log('CI : test Chrome sauté.'); process.exit(0); }
const test = spawnSync('node', ['scripts/test_build.mjs', `http://127.0.0.1:3000/${encodeURIComponent(`Build v${N}`)}/`, '--out', `/tmp/render/build-v${N}.png`, '--wait', '3000'], { encoding: 'utf8' });
console.log(test.stdout.slice(0, 1500));
if (test.status !== 0) { console.error('Test Chrome en échec :', test.stderr.slice(0, 800)); process.exit(1); }
console.log(`\nBuild v${N} prêt et testé. Reste à faire : git commit + tag build-v${N}.`);
