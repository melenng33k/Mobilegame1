// scripts/serve.mjs — serveur de dev (`npm run dev`), port 3000 (seul port transmis par l'Aperçu z.ai).
//   /            → Builds/index.html (liste des builds)
//   /Build vN/    → builds publiés (statique)
//   /dev/         → le jeu en développement, servi par Vite en mode middleware (aucun build à lancer)
//
// - Compatible « compression Gzip + Decompression Fallback » : les .gz sont servis bruts
//   (Content-Type: application/gzip, sans Content-Encoding).
// - MIME types exacts pour .wasm / .js / .json / .webmanifest / .mp3 …

import http from 'node:http';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve, normalize, sep } from 'node:path';
import { networkInterfaces } from 'node:os';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = resolve(process.cwd(), 'Builds');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.br': 'application/brotli',
  '.data': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

// /deck/ → deck/ (site statique du deck public), /img/ et /slides/ relatifs restent sous deck/
const DECK = resolve(process.cwd(), 'deck');
function serveFrom(rootDir, urlPath, req, res) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const rel = normalize(decoded).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  let full = join(rootDir, rel);
  if (full !== rootDir && !full.startsWith(rootDir + sep)) { res.writeHead(403); res.end('Forbidden'); return; }
  try { if (statSync(full).isDirectory()) full = join(full, 'index.html'); } catch {}
  if (!existsSync(full)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404: ' + decoded); return; }
  const st = statSync(full);
  res.writeHead(200, { 'Content-Type': MIME[extname(full).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
  if (req.method === 'HEAD') { res.end(); return; }
  if (st.size < 64 * 1024) { readFile(full).then((b) => res.end(b)); } else { createReadStream(full).pipe(res); }
}

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const rel = normalize(decoded).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  const full = join(ROOT, rel);
  if (!full.startsWith(ROOT + sep) && full !== ROOT) return null;
  return full;
}

// Vite en mode middleware : /dev/ est transformé à la demande (TS, imports, CSS), sans build.
let vite = null;
try {
  const { createServer } = await import('vite');
  vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'spa' });
} catch (e) {
  console.warn('Vite indisponible (/dev/ désactivé) :', e.message);
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = req.url || '/';
  try {
    const path = url.split('?')[0];
    if (vite && /^\/dev(\/|$)/.test(path)) {
      vite.middlewares(req, res);
      return;
    }
    if (/^\/deck(\/|$)/.test(path) && existsSync(DECK)) {
      serveFrom(DECK, path.replace(/^\/deck/, '/'), req, res);
      return;
    }
    let filePath = safePath(url);
    if (!filePath) { res.writeHead(403); res.end('Forbidden'); return; }
    try {
      if (statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
    } catch {}

    if (!existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found: ' + url);
      console.log(`[404] ${req.method} ${url}`);
      return;
    }

    const ext = extname(filePath).toLowerCase();
    const st = statSync(filePath);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
    };
    // Fichiers pré-compressés livrés bruts (Decompression Fallback) ; sinon .gz transparent si présent.
    if (ext !== '.gz' && ext !== '.br') {
      const gz = filePath + '.gz';
      if (existsSync(gz) && /gzip/.test(req.headers['accept-encoding'] || '')) {
        res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': statSync(gz).size, 'Vary': 'Accept-Encoding' });
        createReadStream(gz).pipe(res);
        return;
      }
    }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    if (st.size < 64 * 1024) res.end(await readFile(filePath));
    else createReadStream(filePath).pipe(res);
    console.log(`[200] ${req.method} ${url} (${st.size} o, ${Date.now() - started} ms)`);
  } catch (err) {
    console.error('[ERR]', url, err.message);
    if (!res.headersSent) { res.writeHead(500); res.end('500 ' + err.message); } else res.end();
  }
});

server.listen(PORT, HOST, () => {
  const nets = Object.entries(networkInterfaces())
    .flatMap(([name, addrs]) => (addrs || []).map(a => ({ name, ...a })))
    .filter(a => a.family === 'IPv4' && !a.internal);
  console.log(`\n  Serveur de dev prêt → http://${HOST}:${PORT}/  (racine : ${ROOT})`);
  console.log('  /dev/ → jeu en développement (Vite, sans build)');
  if (existsSync(DECK)) console.log('  /deck/ → deck public (slides + maquettes jouables)');
  console.log('  Aperçu z.ai : panneau Aperçu (port 3000 transmis par la passerelle).\n');
  for (const n of nets) console.log(`  Réseau local  http://${n.address}:${PORT}/  (${n.name})`);
  console.log('');
});
