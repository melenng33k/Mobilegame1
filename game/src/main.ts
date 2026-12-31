// game/src/main.ts — point d'entrée : le jeu Fracas. Un tap depuis n'importe quel écran lance la partie.
import './style.css';
import { Engine } from './core/engine';
import { Input } from './core/input';
import { Game } from './game/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLDivElement;
const engine = new Engine(canvas);
const input = new Input(canvas);
const game = new Game(engine, input, ui);
(window as unknown as { __game: Game }).__game = game;

// Service worker seulement dans les builds (jamais en /dev/, pour ne pas servir un cache périmé)
if (import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker?.register('./sw.js').catch(() => {}));
}

engine.start();
console.log('[fracas] prêt', `${innerWidth}×${innerHeight}`, 'dpr', devicePixelRatio, 'niveau', game.level);
