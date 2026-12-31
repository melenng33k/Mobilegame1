// core/input.ts — entrée à un doigt (pointeur) : la souris remplace le doigt sur desktop.
// Coordonnées normalisées : x ∈ [0,1] de gauche à droite, y ∈ [0,1] de bas en haut.

export type Pt = { x: number; y: number };

export class Input {
  isDown = false;
  x = 0.5; // position courante (normalisée)
  y = 0.5;
  downX = 0.5; // position au début de l'appui
  downY = 0.5;
  downTime = 0;
  /** true si le doigt a bougé de plus de `threshold` depuis l'appui */
  moved = false;
  threshold = 0.03; // en fraction de la largeur d'écran

  onTap?: (p: Pt) => void;
  onDown?: (p: Pt) => void;
  onUp?: (p: Pt) => void;
  onMove?: (p: Pt) => void;

  constructor(el: HTMLElement) {
    const opts: AddEventListenerOptions = { passive: false };
    el.addEventListener('pointerdown', (e) => this.down(e), opts);
    el.addEventListener('pointermove', (e) => this.move(e), opts);
    el.addEventListener('pointerup', (e) => this.up(e), opts);
    el.addEventListener('pointercancel', (e) => this.up(e), opts);
    // Pas de menu contextuel ni de double-tap zoom sur iOS
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }

  private norm(e: PointerEvent): Pt {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
  }

  private down(e: PointerEvent) {
    e.preventDefault();
    const p = this.norm(e);
    this.isDown = true;
    this.moved = false;
    this.downX = this.x = p.x;
    this.downY = this.y = p.y;
    this.downTime = performance.now();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
    this.onDown?.(p);
  }

  private move(e: PointerEvent) {
    if (!this.isDown) return;
    e.preventDefault();
    const p = this.norm(e);
    this.x = p.x; this.y = p.y;
    if (Math.hypot(p.x - this.downX, p.y - this.downY) > this.threshold) this.moved = true;
    this.onMove?.(p);
  }

  private up(e: PointerEvent) {
    if (!this.isDown) return;
    e.preventDefault();
    const p = this.norm(e);
    this.isDown = false;
    const quick = performance.now() - this.downTime < 400;
    this.onUp?.(p);
    if (!this.moved && quick) this.onTap?.(p);
  }
}
