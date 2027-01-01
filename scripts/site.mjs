// scripts/site.mjs — « npm run site » : assemble site/ (publié sur GitHub Pages).
// La racine du site = le DERNIER build : l'URL ouvre directement le jeu, sans page intermédiaire.
// + Builds/ (historique des builds, liens relatifs) + deck/ (pitch public).
import { cpSync, rmSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

rmSync('site', { recursive: true, force: true });
mkdirSync('site', { recursive: true });

const builds = existsSync('Builds')
  ? readdirSync('Builds')
      .filter((d) => /^Build v\d+$/i.test(d) && existsSync(join('Builds', d, 'index.html')))
      .sort((a, b) => Number(/v(\d+)/i.exec(a)[1]) - Number(/v(\d+)/i.exec(b)[1]))
  : [];

if (builds.length) {
  // Le dernier build devient la racine (index.html, js/, assets/, sw.js, manifest, icône).
  cpSync(join('Builds', builds[builds.length - 1]), 'site', { recursive: true });
} else {
  cpSync('index.html', 'site/index.html'); // repli : page d'accueil
}
if (existsSync('Builds')) cpSync('Builds', 'site/Builds', { recursive: true });
if (existsSync('deck')) cpSync('deck', 'site/deck', { recursive: true });
console.log(`site/ assemblé (racine = ${builds[builds.length - 1] || 'index.html'}, + Builds/, deck/)`);
