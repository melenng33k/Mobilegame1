// scripts/site.mjs — « npm run site » : assemble site/ (publié sur GitHub Pages) = index.html + Builds/ + deck/.
import { cpSync, rmSync, existsSync, mkdirSync } from 'node:fs';

rmSync('site', { recursive: true, force: true });
mkdirSync('site', { recursive: true });
cpSync('index.html', 'site/index.html');
if (existsSync('Builds')) cpSync('Builds', 'site/Builds', { recursive: true });
if (existsSync('deck')) cpSync('deck', 'site/deck', { recursive: true });
console.log('site/ assemblé (index.html, Builds/, deck/)');
