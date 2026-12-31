// scripts/deck_build.mjs — « npm run deck:build » : deck-src → deck/ (statique), + slides HTML et images,
// + deck/slides.json lu par l'index. Les sources des slides sont dans download/slides/ (compétence pptx).
import { build } from 'vite';
import { readdirSync, existsSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SLIDES = join(ROOT, 'download', 'slides');
const IMG = join(ROOT, 'download', 'img');
const OUT = join(ROOT, 'deck');

// 1) Vite vide deck/ puis le remplit (index.html, mockup.html, js/, assets/)
await build({ configFile: join(ROOT, 'deck-src', 'vite.config.ts'), logLevel: 'warn' });

// 2) Slides HTML (une page 1280×720 par slide) + images référencées en ../img/
// Images : décodage des *.b64 (repo GitHub « texte uniquement ») si la version décodée manque.
if (existsSync(IMG)) {
  for (const f of readdirSync(IMG)) {
    if (!f.endsWith('.b64')) continue;
    const out = join(IMG, f.slice(0, -4));
    if (!existsSync(out)) writeFileSync(out, Buffer.from(readFileSync(join(IMG, f), 'utf8').replace(/\s+/g, ''), 'base64'));
  }
}

const brief = JSON.parse(readFileSync(join(SLIDES, 'slides_brief.json'), 'utf8'));
mkdirSync(join(OUT, 'slides'), { recursive: true });
copyFileSync(join(SLIDES, 'global.css'), join(OUT, 'slides', 'global.css'));
const out = [];
for (const s of brief.slides) {
  const name = s.output_path.split('/').pop();
  copyFileSync(join(SLIDES, name), join(OUT, 'slides', name));
  out.push({ file: `slides/${name}`, title: s.title, mockup: s.mockup ?? null, note: s.mockup_note ?? null });
}
if (existsSync(IMG)) {
  mkdirSync(join(OUT, 'img'), { recursive: true });
  for (const f of readdirSync(IMG)) if (/\.(png|webp|jpe?g|svg)$/i.test(f)) copyFileSync(join(IMG, f), join(OUT, 'img', f));
}

// 3) Manifeste lu par deck/index.html
writeFileSync(join(OUT, 'slides.json'), JSON.stringify(out, null, 2));
console.log(`deck/ construit : ${out.length} slides, ${out.filter((s) => s.mockup).length} maquettes`);
