// game/src/game/hud.ts — HUD en DOM (texte net, zéro texture) : score, niveau, boules, indice, carte de résultat, flash, textes flottants.
import * as THREE from 'three';
import { isMuted, setMuted } from '../core/audio';

export interface PanelSpec { title: string; sub?: string; button: string; tone?: 'win' | 'fail' | 'over' }

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export class Hud {
  onButton: (() => void) | null = null;
  panelVisible = false;
  private scoreEl: HTMLDivElement;
  private levelEl: HTMLDivElement;
  private ballsEl: HTMLDivElement;
  private bestEl: HTMLDivElement;
  private hintEl: HTMLDivElement;
  private panelEl: HTMLDivElement;
  private titleEl: HTMLDivElement;
  private subEl: HTMLDivElement;
  private btnEl: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;
  private flashEl: HTMLDivElement;
  private floatLayer: HTMLDivElement;
  private scale = { v: 1, vel: 0 };

  constructor(root: HTMLElement) {
    const el = (css: string, tag = 'div') => { const e = document.createElement(tag) as HTMLDivElement; e.style.cssText = `font-family:${FONT};` + css; root.appendChild(e); return e; };
    const top = 'calc(env(safe-area-inset-top) + 14px)';
    this.scoreEl = el(`position:absolute;left:0;right:0;top:${top};text-align:center;font-weight:800;font-size:54px;line-height:1;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.3);transition:transform .08s;transform-origin:50% 0`);
    this.levelEl = el(`position:absolute;left:calc(env(safe-area-inset-left) + 14px);top:${top};padding:6px 12px;border-radius:999px;background:rgba(0,0,0,.4);color:#fff;font-weight:700;font-size:13px;letter-spacing:.1em`);
    this.bestEl = el(`position:absolute;left:calc(env(safe-area-inset-left) + 14px);top:calc(${top} + 34px);color:rgba(255,255,255,.6);font-weight:600;font-size:12px;letter-spacing:.06em`);
    this.ballsEl = el(`position:absolute;right:calc(env(safe-area-inset-right) + 14px);top:calc(${top} + 56px);text-align:right;font-size:16px;letter-spacing:4px;color:#ff6b35;text-shadow:0 2px 0 rgba(0,0,0,.3)`);
    this.hintEl = el(`position:absolute;left:24px;right:24px;bottom:calc(env(safe-area-inset-bottom) + 26px);text-align:center;font-weight:700;font-size:13px;letter-spacing:.14em;color:rgba(255,255,255,.85);transition:opacity .25s;text-transform:uppercase`);
    this.muteBtn = el('position:absolute;right:calc(env(safe-area-inset-right) + 12px);top:' + top + ';width:44px;height:44px;border-radius:22px;border:0;background:rgba(0,0,0,.4);font-size:18px;color:#fff;padding:0', 'button') as unknown as HTMLButtonElement;
    this.muteBtn.textContent = isMuted() ? '🔇' : '🔊';
    this.muteBtn.onclick = () => { setMuted(!isMuted()); this.muteBtn.textContent = isMuted() ? '🔇' : '🔊'; };
    this.floatLayer = el('position:absolute;inset:0;overflow:hidden');
    this.flashEl = el('position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none');
    this.panelEl = el('position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,10,20,.45);backdrop-filter:blur(6px)');
    this.titleEl = document.createElement('div');
    this.subEl = document.createElement('div');
    this.btnEl = document.createElement('button');
    this.panelEl.append(this.titleEl, this.subEl, this.btnEl);
    this.btnEl.onclick = () => this.onButton?.();
    this.setLevel(1); this.setScore(0, false); this.setBalls(3); this.setBest(0); this.hint('');
  }

  private stylePanel(spec: PanelSpec) {
    const accent = spec.tone === 'fail' ? '#ff3b3b' : '#ff6b35';
    this.panelEl.style.flexDirection = 'column';
    this.titleEl.style.cssText = `font-family:${FONT};font-weight:800;font-size:40px;line-height:1.05;color:#fff;text-align:center;text-shadow:0 3px 0 rgba(0,0,0,.3)`;
    this.subEl.style.cssText = `font-family:${FONT};font-weight:600;font-size:16px;color:rgba(255,255,255,.85);margin:14px 0 28px;text-align:center`;
    this.btnEl.style.cssText = `font-family:${FONT};font-weight:800;font-size:17px;letter-spacing:.08em;text-transform:uppercase;color:#fff;background:${accent};border:0;border-radius:999px;padding:16px 34px;box-shadow:0 10px 30px rgba(255,107,53,.35)`;
  }

  setScore(n: number, bump = true) {
    this.scoreEl.textContent = `${n}`;
    if (bump) this.scale.vel += 7;
  }
  setLevel(n: number) { this.levelEl.textContent = `NIVEAU ${n}`; }
  setBalls(n: number) { this.ballsEl.textContent = '●'.repeat(Math.max(0, n)) + '○'.repeat(Math.max(0, 3 - n)); }
  setBest(n: number) { this.bestEl.textContent = n > 0 ? `Record ${n}` : ''; }
  hint(text: string) { this.hintEl.textContent = text; this.hintEl.style.opacity = text ? '1' : '0'; }
  flash(alpha = 0.35, color = '#fff') {
    this.flashEl.style.background = color;
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = String(alpha);
    requestAnimationFrame(() => { this.flashEl.style.transition = 'opacity .35s'; this.flashEl.style.opacity = '0'; });
  }
  float(text: string, x: number, y: number, color = '#fff', size = 22) {
    const d = document.createElement('div');
    d.textContent = text;
    d.style.cssText = `position:absolute;left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;transform:translate(-50%,-50%);font-family:${FONT};font-weight:800;font-size:${size}px;color:${color};text-shadow:0 2px 0 rgba(0,0,0,.35);animation:fracas-float .9s ease-out forwards;pointer-events:none;white-space:nowrap`;
    this.floatLayer.appendChild(d);
    setTimeout(() => d.remove(), 950);
  }
  showPanel(spec: PanelSpec) {
    this.stylePanel(spec);
    this.titleEl.textContent = spec.title;
    this.subEl.textContent = spec.sub ?? '';
    this.btnEl.textContent = spec.button;
    this.panelEl.style.display = 'flex';
    this.panelVisible = true;
    this.hint('');
  }
  hidePanel() { this.panelEl.style.display = 'none'; this.panelVisible = false; }

  update(dt: number) {
    // petit « pop » du score par ressort
    this.scale.vel += (1 - this.scale.v) * 260 * dt;
    this.scale.vel *= Math.exp(-12 * dt);
    this.scale.v += this.scale.vel * dt;
    this.scoreEl.style.transform = `scale(${1 + (this.scale.v - 1) * 0.5})`;
  }

  /** Coordonnées écran (0..1, origine en haut à gauche) d'un point 3D pour les textes flottants. */
  private static tmp = new THREE.Vector3();
  static screenPos(v: { x: number; y: number; z: number }, camera: THREE.Camera) {
    const p = Hud.tmp.set(v.x, v.y, v.z).project(camera);
    return { x: p.x * 0.5 + 0.5, y: -p.y * 0.5 + 0.5 };
  }
}

// Animation des textes flottants (injectée une fois)
if (!document.getElementById('fracas-float-style')) {
  const st = document.createElement('style');
  st.id = 'fracas-float-style';
  st.textContent = '@keyframes fracas-float{0%{opacity:0;transform:translate(-50%,-50%) scale(.6)}15%{opacity:1;transform:translate(-50%,-60%) scale(1.1)}100%{opacity:0;transform:translate(-50%,-140%) scale(1)}}';
  document.head.appendChild(st);
}
