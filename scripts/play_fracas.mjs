// scripts/play_fracas.mjs — joue une partie de Fracas dans Chrome headless (iPhone 13) et journalise l'état.
// Usage : node scripts/play_fracas.mjs [url] [--shots]
// Scénario : attend le bas du balancement → lâche → bilan → niveau suivant… puis des lâchers ratés volontaires
// jusqu'à la fin de partie. Affiche un journal JSON (état avant/après chaque action) et des captures.
import { chromium, devices } from '/home/z/.npm-global/lib/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith('--')) || 'http://127.0.0.1:3000/dev/';
const shots = args.includes('--shots');
mkdirSync('/tmp/render', { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/z/.agent-browser/browsers/chrome-159.0.8154.112/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
const console_ = [], errors = [];
page.on('console', (m) => console_.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => errors.push(String(e)));

const snap = () => page.evaluate(() => window.__game?.snapshot() ?? null);
const log = [];
const step = async (label, extra = {}) => { const s = await snap(); log.push({ label, ...s, ...extra }); console.error('step', label, JSON.stringify({ state: s?.state, level: s?.level, score: s?.score, balls: s?.balls, down: s?.down, total: s?.total, title: s?.panelTitle })); return s; };
const shot = (name) => (shots ? page.screenshot({ path: `/tmp/render/${name}.png` }) : Promise.resolve());

const waitUntilSwingBottom = async () => page.evaluate(() => new Promise((resolve) => {
  // attend que le pendulum passe près du bas de sa course (vitesse maximale vers la droite)
  const check = () => {
    const g = window.__game; if (!g) return requestAnimationFrame(check);
    const p = g.pendulum; const phase = g.phase; const a = p.angle(phase);
    if (Math.abs(a) < 0.08 && Math.cos(p.omega * phase) > 0) resolve(); else requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
}));
const waitTop = async () => page.evaluate(() => new Promise((resolve) => {
  // attend que le pendulum soit loin de la tour (extrémité gauche) : lâcher raté
  const check = () => {
    const g = window.__game; const p = g.pendulum;
    if (Math.sin(g.phase * p.omega) < -0.92) resolve(); else requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
}));

await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await step('chargement');
await shot('fracas_01_swing');

// Niveau 1 : bon timing
await waitUntilSwingBottom();
await page.touchscreen.tap(195, 500);
await page.waitForTimeout(900);
await step('lâcher bon', { downAfter900ms: (await snap()).down });
await shot('fracas_02_impact');
await page.waitForFunction(() => ['result', 'over', 'swing'].includes(window.__game.state) && window.__game.hud.panelVisible, null, { timeout: 9000 });
await step('bilan niveau 1');
await shot('fracas_03_result');
await page.waitForTimeout(700);
await page.touchscreen.tap(195, 500); // passe (bouton ou ailleurs)
await page.waitForTimeout(800);
await step('après « niveau suivant »');

// Niveau 2 : bon timing aussi
await waitUntilSwingBottom();
await page.touchscreen.tap(195, 500);
await page.waitForFunction(() => window.__game.hud.panelVisible, null, { timeout: 9000 });
await step('bilan niveau 2');
await page.waitForTimeout(700);
await page.touchscreen.tap(195, 500);
await page.waitForTimeout(500);
await step('entrée niveau 3');

// Ratés volontaires jusqu'à la fin de partie (3 boules) : lâcher quand la boule est loin de la tour
let guard = 0;
while (guard++ < 5) {
  await waitTop();
  await page.touchscreen.tap(195, 500);
  await page.waitForFunction(() => window.__game.hud.panelVisible, null, { timeout: 9000 });
  const s = await step(`raté ${guard}`);
  if (s.state === 'over') { await shot('fracas_04_over'); break; }
  await page.waitForTimeout(700);
  await page.touchscreen.tap(195, 500); // « Réessayer »
  await page.waitForTimeout(500);
  await step(`réessai ${guard}`);
}
// Rejouer : tout est remis à zéro
await page.waitForTimeout(700);
await page.touchscreen.tap(195, 500);
await page.waitForTimeout(800);
await step('rejoué');

// Journal JSON (état avant/après chaque action) + capture des erreurs ; exit 1 s'il y en a.
console.log(JSON.stringify({ url, log, console: console_.slice(0, 40), errors }, null, 2));
await browser.close();
process.exit(errors.length ? 1 : 0);
