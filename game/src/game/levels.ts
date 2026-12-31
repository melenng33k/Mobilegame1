// game/src/game/levels.ts — générateur de niveaux : motif, dimensions, matières par rangée, bloc faible.
// Progression : 12 blocs au niveau 1 → ~48 ; verre → bois → pierre ; balancement plus rapide.
import type { BlockSpec, LevelSpec, Material } from './types';

const BW = 1.0, BH = 0.7; // taille d'un bloc (unités monde)
export const TOWER_X = 2.0;

type Pattern = 'wall' | 'pyramid' | 'columns' | 'arch';
const PATTERNS: Pattern[] = ['wall', 'pyramid', 'columns', 'arch'];

/** PRNG déterministe pour que le niveau n soit toujours le même (rejouable, testable). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeLevel(n: number): LevelSpec {
  const level = Math.max(1, n);
  const w = level < 4 ? 3 : 4;
  const h = 3 + Math.min(7, level);
  const pattern = PATTERNS[(level - 1) % PATTERNS.length];
  const rand = rng(level * 7919 + 17);
  const blocks: BlockSpec[] = [];
  const cells: { c: number; r: number }[] = [];

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      let on = true;
      if (pattern === 'pyramid') { const half = r > h * 0.66 ? Math.floor((r - h * 0.66) / 2) + 1 : 0; on = c >= half && c < w - half; }
      if (pattern === 'columns') on = c % 2 === 0 || r === h - 1 || r === 0;
      if (pattern === 'arch') on = !(r >= 1 && r <= 2 && c === Math.floor((w - 1) / 2));
      if (on) cells.push({ c, r });
    }
  }

  // Matter by row: bottom third stone from level 4, middle wood from level 2, top glass.
  const weakIndex = Math.floor(rand() * cells.length);
  cells.forEach((cell, i) => {
    const f = h > 1 ? cell.r / (h - 1) : 1; // 0 = bas, 1 = haut
    let material: Material;
    if (level >= 4 && f < 0.34) material = 'stone';
    else if (level >= 2 && f < 0.67) material = 'wood';
    else if (level >= 3) material = 'wood';
    else material = 'glass';
    const variants = material === 'stone' ? 3 : 2;
    blocks.push({
      x: TOWER_X + (cell.c - (w - 1) / 2) * (BW + 0.04),
      y: BH / 2 + cell.r * (BH + 0.02),
      w: BW, h: BH, material,
      variant: Math.floor(rand() * variants),
      weak: i === weakIndex,
    });
  });

  return {
    n: level, blocks, width: w * (BW + 0.04), height: h * (BH + 0.02),
    swingSpeed: Math.min(4.0, 2.6 + 0.08 * (level - 1)),
  };
}
