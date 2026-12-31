// scripts/gh_export.mjs — « npm run gh:export » : miroir « texte uniquement » du projet dans gh-export/,
// prêt à être poussé sur GitHub via le connecteur (qui n'accepte que du texte).
// - exclut les binaires, les générés (Builds/, deck/, site/, tools/, node_modules)
// - images du deck : PNG → WebP (ffmpeg) → base64 dans download/img/<nom>.webp.b64 ; les slides référencent .webp
// - écrit gh-export/MANIFEST.json (chemins + tailles) pour la poussée par lots
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'gh-export');
rmSync(OUT, { recursive: true, force: true });

const tracked = execSync('git ls-files', { encoding: 'utf8' }).trim().split('\n');
const extra = ['README.md', 'index.html', '.github/workflows/pages.yml', 'scripts/site.mjs', 'scripts/gh_export.mjs'];
const skipPrefix = ['deck/', 'Builds/', 'site/', 'tools/', 'node_modules/', 'gh-export/'];
const skipExt = new Set(['.png', '.pptx', '.jpg', '.jpeg']);
const skipExact = new Set(['download/MARCHE.md', 'download/pitch-3-idees.pptx', 'package-lock.json']); // copie de livraison, binaire, lock (CI : npm install)
const files = [...new Set([...tracked, ...extra])].filter((f) =>
  !skipPrefix.some((p) => f.startsWith(p)) && !skipExt.has(extname(f).toLowerCase()) && !skipExact.has(f))
  .filter((f) => existsSync(join(ROOT, f)) && statSync(join(ROOT, f)).isFile());

const manifest = [];
const put = (rel, content) => {
  mkdirSync(dirname(join(OUT, rel)), { recursive: true });
  writeFileSync(join(OUT, rel), content);
  manifest.push({ path: rel, bytes: Buffer.byteLength(content) });
};
for (const f of files) {
  let content = readFileSync(join(ROOT, f), 'utf8');
  if (f.startsWith('download/slides/')) content = content.replace(/(\.\.\/img\/[A-Za-z0-9_-]+)\.png/g, '$1.webp');
  put(f, content);
}

// Images : WebP (384 px de large au plus, qualité 60) → base64
const IMG = join(ROOT, 'download', 'img');
const tmp = join(process.env.TMPDIR || '/tmp', 'gh-export-img');
mkdirSync(tmp, { recursive: true });
let images = 0;
for (const f of readdirSync(IMG)) {
  if (!f.endsWith('.png')) continue;
  const name = f.slice(0, -4);
  const out = join(tmp, `${name}.webp`);
  execSync(`ffmpeg -y -loglevel error -i ${join(IMG, f)} -vf "scale='min(384,iw)':-2" -c:v libwebp -quality 60 ${out}`);
  put(`download/img/${name}.webp.b64`, readFileSync(out).toString('base64'));
  images++;
}
// slides_brief.json : mêmes références .webp (cohérence avec les slides)
if (existsSync(join(OUT, 'download/slides/slides_brief.json'))) {
  const p = join(OUT, 'download/slides/slides_brief.json');
  writeFileSync(p, readFileSync(p, 'utf8').replace(/(\.\.\/img\/[A-Za-z0-9_-]+)\.png/g, '$1.webp'));
}

const total = manifest.reduce((a, m) => a + m.bytes, 0);
writeFileSync(join(OUT, 'MANIFEST.json'), JSON.stringify({ repo: 'melenng33k/Mobilegame1', branch: 'main', files: manifest.length, bytes: total, items: manifest }, null, 1));
console.log(`gh-export/ : ${manifest.length} fichiers, ${(total / 1024).toFixed(0)} Ko, ${images} images encodées`);
for (const m of manifest.filter((m) => m.bytes > 20000)) console.log(`  ${(m.bytes / 1024).toFixed(0).padStart(5)} Ko  ${m.path}`);
