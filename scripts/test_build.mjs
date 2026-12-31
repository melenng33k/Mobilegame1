// scripts/test_build.mjs — ouvre le dernier build (ou une URL donnée) dans Chrome headless
// au format iPhone, collecte console/erreurs/requêtes en échec, prend des captures.
//
// Usage : node scripts/test_build.mjs [url] [--out capture.png] [--wait 3000] [--click x,y]...
// Sans url : teste le dernier dossier Builds/Build vN/ qui contient un index.html.
// Ce script ne « joue » pas : il vérifie qu'un build se charge et tourne. Pour jouer,
// on passe par agent-browser (tap, glisser) — voir docs/PIPELINE.md.

import { chromium, devices } from '/home/z/.npm-global/lib/node_modules/playwright/index.mjs';
import { readdirSync, existsSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, def) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const waitMs = Number(arg('--wait', '4000'));
const out = arg('--out', '/tmp/render/capture.png');
const base = arg('--base', 'http://127.0.0.1:3000');

let url = args.find(a => !a.startsWith('--'));
if (!url) {
  const ROOT = resolve(process.cwd(), 'Builds');
  const builds = existsSync(ROOT) ? readdirSync(ROOT).filter(d => /^Build v\d+$/i.test(d) && existsSync(join(ROOT, d, 'index.html'))) : [];
  builds.sort((a, b) => Number(/v(\d+)/i.exec(b)[1]) - Number(/v(\d+)/i.exec(a)[1]));
  if (!builds.length) url = base + '/';
  else url = `${base}/${encodeURIComponent(builds[0])}/`;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/z/.agent-browser/browsers/chrome-159.0.8154.112/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const device = devices['iPhone 13'];
const context = await browser.newContext({ ...device });
const page = await context.newPage();

const console_ = [], errors = [], failed = [];
page.on('console', m => console_.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', e => errors.push(String(e)));
page.on('requestfailed', r => failed.push(`${r.url()} — ${r.failure()?.errorText}`));
page.on('response', r => { if (r.status() >= 400) failed.push(`${r.url()} — HTTP ${r.status()}`); });

let status = 'ok';
const t0 = Date.now();
try {
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(waitMs);
} catch (e) { status = 'goto-failed: ' + e.message; }

const title = await page.title().catch(() => '');
const frames = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 1000) r(n); else requestAnimationFrame(f); }; requestAnimationFrame(f); })).catch(() => -1);

// taps éventuels : --tap 200,400 (coordonnées CSS), chaînés de 600 ms
const taps = []; for (let i = 0; i < args.length; i++) if (args[i] === '--tap') taps.push(args[i + 1]);
for (const t of taps) {
  const [x, y] = t.split(',').map(Number);
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(600);
}

const evals = {};
for (let i = 0; i < args.length; i++) if (args[i] === '--eval') { const k = args[i + 1]; try { evals[k] = await page.evaluate(k); } catch (e) { evals[k] = 'ERR ' + e.message; } }

await page.screenshot({ path: out });
const report = {
  url, status, title, 'load+wait(ms)': Date.now() - t0, 'fps-1s(swiftshader)': frames,
  screenshot: out, evals, console: console_.slice(0, 60), errors, failed: failed.slice(0, 20),
};
console.log(JSON.stringify(report, null, 2));
await browser.close();
process.exit(status === 'ok' ? 0 : 1);
