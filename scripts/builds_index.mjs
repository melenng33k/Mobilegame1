// scripts/builds_index.mjs — régénère Builds/index.html : la page d'accueil qui liste les builds.
// Usage : node scripts/builds_index.mjs  (relancé à chaque « génère un build »)

import { readdirSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(process.cwd(), 'Builds');
if (!existsSync(ROOT)) mkdirSync(ROOT, { recursive: true });

const builds = readdirSync(ROOT, { withFileTypes: true })
  .filter(d => d.isDirectory() && existsSync(join(ROOT, d.name, 'index.html')))
  .map(d => {
    const p = join(ROOT, d.name);
    const m = /^Build v(\d+)$/i.exec(d.name);
    return { name: d.name, n: m ? Number(m[1]) : 0, path: p, date: statSync(p).mtimeMs };
  })
  .sort((a, b) => b.n - a.n || b.date - a.date);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dmy = ms => new Date(ms).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

const items = builds.map(b => `
      <a class="build" href="${encodeURIComponent(b.name)}/">
        <span class="n">Build v${b.n || '?'}</span>
        <span class="d">${dmy(b.date)}</span>
        <span class="go">Jouer →</span>
      </a>`).join('');

const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#111111">
<title>Builds — jeu mobile</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin:0; font: 16px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background:#111; color:#eee;
         min-height:100vh; padding: calc(env(safe-area-inset-top) + 24px) 20px calc(env(safe-area-inset-bottom) + 24px); }
  h1 { font-size: 22px; margin: 0 0 16px; }
  .build { display:flex; align-items:center; gap:14px; padding:14px 16px; margin:10px 0; background:#1d1d1f; border-radius:14px;
           color:inherit; text-decoration:none; border:1px solid #2a2a2e; }
  .build:hover, .build:active { background:#26262a; }
  .n { font-weight:700; flex:1; }
  .d { color:#8e8e93; font-size:14px; }
  .go { color:#0a84ff; font-weight:600; }
  .empty { color:#8e8e93; }
  .top { display:flex; gap:10px; flex-wrap:wrap; margin:0 0 20px; }
  .top a { padding:10px 16px; border-radius:12px; background:#0a84ff; color:#fff; text-decoration:none; font-weight:600; font-size:15px; }
  .top a + a { background:#2c2c2e; }
</style>
</head>
<body>
  <nav class="top"><a href="../deck/">Pitch : 3 idées de jeu →</a>${process.env.CI ? '' : '<a href="../dev/">Jeu en développement →</a>'}</nav>
  <h1>Builds</h1>
  ${builds.length ? `<nav>${items}
      </nav>` : '<p class="empty">Aucun build pour l’instant. Ils apparaîtront ici à chaque « génère un build ».</p>'}
</body>
</html>
`;

writeFileSync(join(ROOT, 'index.html'), html);
console.log(`Builds/index.html écrit (${builds.length} build(s) : ${builds.map(b => b.name).join(', ') || 'aucun'})`);
