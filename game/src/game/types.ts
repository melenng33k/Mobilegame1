// game/src/game/types.ts — matières, palette et spécifications de niveau.
export type Material = 'glass' | 'wood' | 'stone';

export interface BlockSpec {
  x: number; y: number; // centre (unités monde)
  w: number; h: number; // taille (unités monde)
  material: Material;
  variant: number; // index dans la palette de la matière
  weak: boolean; // bloc faible : slow-motion + ×2 quand la boule le touche
}

export interface LevelSpec {
  n: number;
  blocks: BlockSpec[];
  width: number; // largeur de la tour (unités monde)
  height: number; // hauteur de la tour
  swingSpeed: number; // ω du pendule (rad/s)
}

export const MATERIAL: Record<Material, { points: number; mass: number; pitch: number; opacity: number }> = {
  glass: { points: 10, mass: 0.3, pitch: 0.85, opacity: 0.78 },
  wood: { points: 20, mass: 0.6, pitch: 0.5, opacity: 1 },
  stone: { points: 30, mass: 1.4, pitch: 0.2, opacity: 1 },
};

export const PALETTE: Record<Material, number[]> = {
  glass: [0x9be7ff, 0x7fe0ff],
  wood: [0xffbe0b, 0xfb5607],
  stone: [0x8338ec, 0xff006e, 0x3a86ff],
};

export const COLORS = {
  bg: 0x1b1b2f, fog: 0x141426, floor: 0x2a2d44, platform: 0x3a3d5c,
  ball: 0xff6b35, chain: 0xd9dde8, pivot: 0xffbe0b, weakBody: 0xffffff, weakCore: 0xffbe0b,
  accent: 0xff6b35,
};
