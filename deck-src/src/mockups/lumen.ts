// Maquette 2 — « Lumen » : quatre anneaux tournent autour d'une source de lumière. Un tap fige l'anneau actif ;
// quand tous sont figés, un rayon part du centre : il ne sort que si toutes les ouvertures sont alignées.
import * as THREE from 'three';
import { Mock } from './base';
import type { Pt } from '../../../game/src/core/input';
import { sfx } from '../../../game/src/core/audio';

const GAP = 1.05; // rad : ouverture de chaque anneau (~60°)
const TAU = Math.PI * 2;

export class Lumen extends Mock {
  meta = { id: 2, title: 'Lumen', tagline: 'Tourne les anneaux, laisse passer la lumière', rule: 'Un tap fige l’anneau · aligne les ouvertures' };
  private rings: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; speed: number; angle: number; locked: boolean; radius: number; ok: boolean; shake: number; color: number }[] = [];
  private active = 0;
  private phase: 'turn' | 'beam' | 'fail' | 'win' = 'turn';
  private beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 12), new THREE.MeshBasicMaterial({ color: 0xff8c42 }));
  private beamLen = 0;
  private timer = 0;
  private core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  private light = new THREE.PointLight(0xffa94d, 0, 30);

  build() {
    this.setupWorld(0x0d0b1a, 40, 80);
    const scene = this.engine.scene;
    this.engine.camera.position.set(0, 1.6, 15);
    this.shaker.setRest(0, 1.6, 15);
    this.engine.camera.lookAt(0, 0, 0);
    const radii = [1.5, 2.2, 2.9, 3.6];
    const colors = [0x8338ec, 0x3a86ff, 0xff006e, 0x8338ec];
    radii.forEach((r, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: colors[i], emissive: colors[i], emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.2 });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 20, 96, TAU - GAP), mat);
      // bouchons jaunes aux deux bords de l'ouverture (repère visuel)
      const cap = new THREE.MeshStandardMaterial({ color: 0xffbe0b, emissive: 0xffbe0b, emissiveIntensity: 0.8 });
      const arc = TAU - GAP;
      for (const a of [0, arc]) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), cap);
        c.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        mesh.add(c);
      }
      scene.add(mesh);
      this.rings.push({ mesh, mat, speed: 0, angle: 0, locked: false, radius: r, ok: false, shake: 0, color: colors[i] });
    });
    this.beam.rotation.z = -Math.PI / 2; // cylindre → axe X
    this.beam.visible = false;
    scene.add(this.beam);
    scene.add(this.core);
    scene.add(this.light);
    this.reset();
    this.flashHint(this.meta.rule);
  }

  private reset() {
    this.rings.forEach((r, i) => {
      r.locked = false; r.ok = false; r.shake = 0;
      r.mat.color.set(r.color); r.mat.emissive.set(r.color);
      r.angle = Math.random() * TAU;
      r.speed = (0.9 + Math.random() * 0.8) * (i % 2 ? -1 : 1) * (1 + this.score * 0.08);
    });
    this.active = 0;
    this.phase = 'turn';
    this.beam.visible = false;
    this.light.intensity = 0;
  }

  /** Centre angulaire de l'ouverture (dans le repère monde) par rapport au rayon (angle 0 = vers la droite). */
  private gapCenter(r: { angle: number }): number {
    const center = r.angle + Math.PI + (TAU - GAP) / 2;
    const d = ((center + Math.PI) % TAU + TAU) % TAU - Math.PI; // écart à l'angle 0, dans [-π, π]
    return Math.abs(d);
  }

  onTap(_p: Pt) {
    if (this.phase !== 'turn') return;
    const r = this.rings[this.active];
    if (!r) return;
    r.locked = true;
    r.speed = 0;
    this.hit(0.15, 0.5);
    sfx('tap', 0.3 + this.active * 0.15);
    this.active++;
    if (this.active >= this.rings.length) {
      this.phase = 'beam';
      this.beamLen = 0;
      this.beam.visible = true;
      this.beam.scale.set(1, 0.001, 1);
    }
  }

  update(dt: number, t: number) {
    for (const [i, r] of this.rings.entries()) {
      if (!r.locked) r.angle += r.speed * dt;
      r.mesh.rotation.z = r.angle;
      // l'anneau actif pulse ; les figés restent lumineux ; le raté tremble en rouge
      const active = this.phase === 'turn' && i === this.active;
      r.mat.emissiveIntensity = active ? 0.45 + Math.sin(t * 10) * 0.25 : r.ok ? 0.9 : 0.35;
      if (r.shake > 0) { r.shake -= dt; r.mat.color.set(0xff3b3b); r.mat.emissive.set(0xff3b3b); r.mesh.position.x = Math.sin(t * 60) * 0.08; }
      else { r.mesh.position.x = 0; }
    }
    this.core.scale.setScalar(1 + Math.sin(t * 6) * 0.08);

    if (this.phase === 'beam') {
      this.beamLen += 16 * dt;
      for (const r of this.rings) {
        if (!r.ok && this.beamLen >= r.radius - 0.3) {
          const aligned = this.gapCenter(r) < GAP / 2 - 0.22;
          if (aligned) {
            r.ok = true;
            r.mat.color.set(0xffbe0b); r.mat.emissive.set(0xffbe0b);
            this.particles.burst(new THREE.Vector3(r.radius, 0, 0), 0xffbe0b, 16, { speed: 3, up: 1.5, size: 0.14, life: 0.5 });
            sfx('score', 0.5 + this.rings.indexOf(r) * 0.1);
          } else {
            this.phase = 'fail';
            r.shake = 0.8;
            this.timer = 0;
            this.hit(0.5, 0.3);
            sfx('fail', 0.4);
            this.flashHint('BLOQUÉ · on réessaie');
            break;
          }
        }
      }
      this.beam.scale.set(1, Math.max(0.001, Math.min(this.beamLen, 7.5)), 1);
      this.beam.position.set(this.beam.scale.y / 2, 0, 0);
      this.light.position.set(Math.min(this.beamLen, 7.5), 0, 1.5);
      this.light.intensity = 6;
      if (this.phase === 'beam' && this.beamLen > 6.2) {
        this.phase = 'win';
        this.timer = 0;
        this.setScore(this.score + 1);
        this.hit(0.35, 0.7);
        sfx('win', 0.5 + Math.min(0.5, this.score * 0.05));
        this.flashHint('LUMEN · +1');
        this.particles.burst(new THREE.Vector3(6.5, 0, 0), 0xff8c42, 40, { speed: 5, up: 3, size: 0.18, life: 0.8 });
      }
    } else {
      this.light.intensity = Math.max(0, this.light.intensity - dt * 12);
    }
    if (this.phase === 'win' || this.phase === 'fail') {
      this.timer += dt;
      if (this.timer > 1.0) this.reset();
    }
    if (this.phase === 'turn') this.flashHint(this.active === 0 ? this.meta.rule : `Anneau ${this.active + 1} / ${this.rings.length}`);
    this.baseUpdate(dt, t);
  }
}
