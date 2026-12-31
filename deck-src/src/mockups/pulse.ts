// Maquette 3 — « Pulse » : des billes arrivent au rythme (112 BPM) sur un anneau ; un tap au bon moment est
// « parfait » et ajoute une couche de musique synthétisée (kick, charley, basse, accord, lead, éclats).
// Un raté retire une couche. La musique se construit en jouant : c'est l'angle.
import * as THREE from 'three';
import { Mock } from './base';
import type { Pt } from '../../../game/src/core/input';
import { audioContext, sfx } from '../../../game/src/core/audio';

const BPM = 112, BEAT = 60 / BPM;
const HIT_Y = 1.6, SPAWN_Y = 12.5, TRAVEL = SPAWN_Y - HIT_Y;
const LAYER_COLORS = [0xff7b00, 0xffbe0b, 0xff006e, 0x8338ec, 0x3a86ff, 0x06d6a0];
const LAYER_NAMES = ['grosse caisse', 'charley', 'basse', 'accord', 'lead', 'éclats'];

export class Pulse extends Mock {
  meta = { id: 3, title: 'Pulse', tagline: 'Chaque tap parfait ajoute une couche de musique', rule: 'Tape quand la bille touche l’anneau' };
  private started = false;
  private level = 0;
  private combo = 0;
  private orbs: { mesh: THREE.Mesh; hitT: number; color: number }[] = [];
  private nextBeat = 0;
  private beatIndex = 0;
  private map = 0; // ctxTime = t + map
  private noise!: AudioBuffer;
  private core!: THREE.Mesh;
  private ring!: THREE.Mesh;
  private ringMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff7b00, emissiveIntensity: 0.8 });
  private flash = 0;
  private miss = 0;

  build() {
    this.setupWorld(0x07060f, 30, 80);
    this.engine.camera.position.set(0, 4.5, 14);
    this.shaker.setRest(0, 4.5, 14);
    this.engine.camera.lookAt(0, 3.5, 0);
    const scene = this.engine.scene;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 12, 64), this.ringMat);
    this.ring.position.y = HIT_Y;
    this.ring.rotation.x = Math.PI / 2;
    scene.add(this.ring);
    this.core = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: LAYER_COLORS[0], emissive: LAYER_COLORS[0], emissiveIntensity: 0.5, roughness: 0.35 }));
    this.core.position.set(0, 5.2, 0);
    scene.add(this.core);
    // rail : ligne verticale discrète
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, TRAVEL + 1, 6), new THREE.MeshBasicMaterial({ color: 0x3b3564 }));
    rail.position.set(0, HIT_Y + TRAVEL / 2, 0);
    scene.add(rail);
    this.flashHint('Tape pour lancer');
  }

  onTap(_p: Pt) {
    const t = this.elapsed.value;
    if (!this.started) {
      this.unlock();
      const ctx = audioContext();
      if (!ctx) return;
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.started = true;
      this.nextBeat = t + 0.6;
      this.beatIndex = 0;
      this.map = ctx.currentTime - t;
      this.flashHint(this.meta.rule);
      return;
    }
    // juge le tap sur la bille la plus proche dans le temps
    let best: { mesh: THREE.Mesh; hitT: number; color: number } | null = null, err = Infinity;
    for (const o of this.orbs) {
      const e = Math.abs(o.hitT - t);
      if (e < err) { err = e; best = o; }
    }
    if (best && err < 0.07) {
      // PARFAIT
      this.level = Math.min(5, this.level + 1);
      this.combo++;
      this.setScore(this.score + 100 * (1 + Math.floor(this.combo / 4)));
      this.particles.burst(new THREE.Vector3(0, HIT_Y, 0), best.color, 26, { speed: 4, up: 2.5, size: 0.16, life: 0.6 });
      this.hit(0.25, 0.7 + Math.min(0.3, this.combo * 0.02));
      sfx('combo', 0.6);
      this.flash = 1;
      this.flashHint(`PARFAIT · ${LAYER_NAMES[this.level - 1] || ''} ${this.combo > 1 ? `· combo ×${this.combo}` : ''}`);
      this.removeOrb(best);
      this.applyLevel();
    } else if (best && err < 0.15) {
      // BIEN : la couche reste, combo remis à zéro
      this.combo = 0;
      this.setScore(this.score + 50);
      sfx('tap', 0.5);
      this.removeOrb(best);
      this.flashHint('BIEN');
    } else {
      // RATÉ : une couche tombe
      this.level = Math.max(0, this.level - 1);
      this.combo = 0;
      this.miss = 1;
      this.hit(0.4, 0.3);
      sfx('fail', 0.4);
      this.flashHint('RATÉ · une couche tombe');
      this.applyLevel();
    }
  }

  private removeOrb(o: { mesh: THREE.Mesh }) {
    this.engine.scene.remove(o.mesh);
    this.orbs = this.orbs.filter((x) => x !== o);
  }

  private applyLevel() {
    const mat = this.core.material as THREE.MeshStandardMaterial;
    const c = LAYER_COLORS[this.level];
    mat.color.set(c); mat.emissive.set(c);
    this.core.geometry.dispose();
    this.core.geometry = [new THREE.BoxGeometry(1, 1, 1), new THREE.OctahedronGeometry(0.8), new THREE.IcosahedronGeometry(0.8), new THREE.TorusKnotGeometry(0.55, 0.2, 64, 8), new THREE.DodecahedronGeometry(0.8), new THREE.TorusKnotGeometry(0.5, 0.16, 96, 12, 3, 4)][this.level];
    this.core.scale.setScalar(1.6);
  }

  update(dt: number, t: number) {
    this.elapsed.value = t;
    if (!this.started) { this.baseUpdate(dt, t); return; }
    const ctx = audioContext();
    if (!ctx) return;
    this.map = ctx.currentTime - t;

    // Ordonnanceur en avance : programme la musique 120 ms avant, fait naître les billes 2 temps à l'avance
    while (this.nextBeat < t + 0.12) {
      const tb = this.nextBeat, k = this.beatIndex;
      const ta = tb + this.map;
      this.scheduleBeat(ta, k);
      const color = LAYER_COLORS[k % 3];
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 }));
      this.engine.scene.add(mesh);
      this.orbs.push({ mesh, hitT: tb + 2 * BEAT, color });
      this.nextBeat += BEAT;
      this.beatIndex++;
    }
    // Billes : position = distance au moment de toucher l'anneau
    const speed = TRAVEL / (2 * BEAT);
    for (const o of this.orbs) o.mesh.position.set(0, HIT_Y + (o.hitT - t) * speed, 0);
    // bille manquée (passée sous l'anneau) → pas de pénalité, elle disparaît
    for (const o of [...this.orbs]) if (o.hitT - t < -0.2) this.removeOrb(o);
    // pulsations : anneau sur le temps, noyau en continu
    const beatPhase = ((t - (this.nextBeat - BEAT * Math.ceil((this.nextBeat - t) / BEAT))) / BEAT) % 1;
    const pulse = Math.max(0, 1 - beatPhase * 3);
    this.ring.scale.setScalar(1 + pulse * 0.12);
    this.ringMat.emissiveIntensity = 0.5 + pulse * 1.2;
    this.core.rotation.y += dt * (0.6 + this.level * 0.5);
    this.core.rotation.x += dt * 0.3;
    this.core.scale.setScalar(1.3 + this.level * 0.12 + pulse * 0.25);
    this.flash = Math.max(0, this.flash - dt * 4);
    this.miss = Math.max(0, this.miss - dt * 3);
    this.ringMat.color.set(0xffffff).lerp(new THREE.Color(this.miss > 0 ? 0xff3b3b : 0xffbe0b), Math.max(this.flash, this.miss));
    this.baseUpdate(dt, t);
  }

  // ---- Synthèse : chaque couche ajoute un élément au motif (tout est généré, aucun fichier) ----
  private scheduleBeat(ta: number, k: number) {
    const ctx = audioContext();
    if (!ctx) return;
    const bar = k % 4;
    if (this.level >= 1) this.kick(ta);
    if (this.level >= 2) { this.hat(ta, 0.5); this.hat(ta + BEAT / 2, 1); }
    if (this.level >= 3) this.bass(ta, bar === 3 ? 41.2 : 55); // la → mi
    if (this.level >= 4 && k % 2 === 0) this.chord(ta);
    if (this.level >= 5) for (let s = 0; s < 4; s++) this.lead(ta + (s * BEAT) / 4, [220, 277.2, 329.6, 440][(k + s) % 4]);
    if (this.level >= 6) this.sparkle(ta + BEAT / 2);
  }
  private env(g: GainNode, t: number, a: number, d: number, peak: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  private out() { const c = audioContext()!.createGain(); c.gain.value = 0.5; c.connect(audioContext()!.destination); return c; }
  private kick(t: number) {
    const ctx = audioContext()!, o = ctx.createOscillator(), g = this.out();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(g, t, 0.004, 0.18, 1.0);
    o.connect(g); o.start(t); o.stop(t + 0.25);
  }
  private hat(t: number, v: number) {
    const ctx = audioContext()!, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = this.out();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 7000;
    this.env(g, t, 0.002, 0.05, 0.25 * v);
    s.connect(f).connect(g); s.start(t); s.stop(t + 0.08);
  }
  private bass(t: number, f0: number) {
    const ctx = audioContext()!, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = this.out();
    o.type = 'sawtooth'; o.frequency.value = f0; f.type = 'lowpass'; f.frequency.value = 320;
    this.env(g, t, 0.01, 0.22, 0.5);
    o.connect(f).connect(g); o.start(t); o.stop(t + 0.3);
  }
  private chord(t: number) {
    const ctx = audioContext()!;
    for (const f of [220, 277.2, 329.6]) {
      const o = ctx.createOscillator(), g = this.out();
      o.type = 'triangle'; o.frequency.value = f;
      this.env(g, t, 0.02, 0.5, 0.18);
      o.connect(g); o.start(t); o.stop(t + 0.6);
    }
  }
  private lead(t: number, f: number) {
    const ctx = audioContext()!, o = ctx.createOscillator(), f2 = ctx.createBiquadFilter(), g = this.out();
    o.type = 'square'; o.frequency.value = f * 2; f2.type = 'lowpass'; f2.frequency.value = 2400;
    this.env(g, t, 0.005, 0.1, 0.12);
    o.connect(f2).connect(g); o.start(t); o.stop(t + 0.15);
  }
  private sparkle(t: number) {
    const ctx = audioContext()!, o = ctx.createOscillator(), g = this.out();
    o.type = 'sine'; o.frequency.setValueAtTime(1760, t); o.frequency.exponentialRampToValueAtTime(2637, t + 0.08);
    this.env(g, t, 0.002, 0.12, 0.1);
    o.connect(g); o.start(t); o.stop(t + 0.2);
  }
}
