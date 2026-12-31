// deck-src/src/mockups/base.ts — socle commun des maquettes : décor, HUD, audio, particules.
import * as THREE from 'three';
import type { Engine } from '../../../game/src/core/engine';
import type { Input, Pt } from '../../../game/src/core/input';
import { unlockAudio, sfx } from '../../../game/src/core/audio';
import { Particles, Shaker, Spring } from '../../../game/src/core/juice';

export interface MockMeta { id: number; title: string; tagline: string; rule: string }

export abstract class Mock {
  abstract meta: MockMeta;
  protected particles: Particles;
  protected shaker: Shaker;
  protected score = 0;
  protected scoreEl: HTMLDivElement;
  protected hintEl: HTMLDivElement;
  protected scoreSpring = new Spring(1, 300, 12);
  readonly elapsed = { value: 0 };

  constructor(protected engine: Engine, protected input: Input) {
    this.particles = new Particles(400);
    engine.scene.add(this.particles.mesh);
    this.shaker = new Shaker(engine.camera);
    const ui = document.createElement('div');
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
    document.body.appendChild(ui);
    this.scoreEl = document.createElement('div');
    this.scoreEl.style.cssText = 'position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top) + 16px);text-align:center;font-weight:800;font-size:54px;line-height:1;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.3)';
    this.hintEl = document.createElement('div');
    this.hintEl.style.cssText = 'position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 22px);text-align:center;font-weight:600;font-size:14px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.75)';
    ui.append(this.scoreEl, this.hintEl);
    this.setScore(0);
  }

  abstract build(): void;
  abstract update(dt: number, t: number): void;
  onTap(_p: Pt) {}
  onUp(_p: Pt) {}
  onMove(_p: Pt) {}
  unlock() { unlockAudio(); }
  protected hit(power = 0.4, pitch = 0.5) { this.shaker.add(power); sfx('hit', pitch); }

  protected setScore(n: number) {
    if (n !== this.score) { this.score = n; this.scoreSpring.velocity += 5; }
    this.scoreEl.textContent = `${n}`;
  }
  protected flashHint(text: string) { this.hintEl.textContent = text; }
  protected baseUpdate(dt: number, t: number) {
    this.particles.update(dt, t);
    this.shaker.update(dt, t);
    const p = this.scoreSpring.update(dt);
    this.scoreEl.style.transform = `scale(${1 + (p - 1) * 0.35})`;
  }
  /** Décor générique : fond uni + brume + lumières. */
  protected setupWorld(bg: number, fogNear = 24, fogFar = 60) {
    const scene = this.engine.scene;
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, fogNear, fogFar);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x30364a, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(4, 10, 6);
    scene.add(sun);
    this.shaker.setRest(0, 6, 14);
    this.engine.camera.lookAt(0, 3, 0);
  }
}
