// game/src/game/game.ts — orchestrateur de Fracas : états, niveaux, score, boules, juice.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { Engine } from '../core/engine';
import type { Input, Pt } from '../core/input';
import { unlockAudio, sfx } from '../core/audio';
import { Particles, Shaker, Spring } from '../core/juice';
import { makeLevel, TOWER_X } from './levels';
import { createWorld, Tower, type Block } from './tower';
import { Pendulum } from './pendulum';
import { Hud } from './hud';
import { COLORS, MATERIAL, type LevelSpec } from './types';

type State = 'swing' | 'fly' | 'result' | 'over';
export const CLEAR_RATIO = 0.7;
const PERFECT_BONUS = 50;
export const MAX_BALLS = 3;
const PANEL_DELAY = 0.45; // s avant qu'un tap (hors bouton) puisse passer à la suite

export class Game {
  state: State = 'swing';
  level = 1;
  score = 0;
  balls = MAX_BALLS;
  best = 0;
  streak = 0;
  weakHit = false;
  mult = 1;
  lastResult = { down: 0, total: 0, points: 0, perfect: false, cleared: false };

  private world: CANNON.World;
  private tower: Tower;
  private pendulum: Pendulum;
  private particles: Particles;
  private shaker: Shaker;
  private hud: Hud;
  private spec: LevelSpec = makeLevel(1);
  private phase = 0; // temps de balancement depuis le début du niveau
  private flyTimer = 0;
  private settleTimer = 0;
  private slow = 0;
  private panelTimer = 0;
  private lastHit = 0;
  private levelPoints = 0;
  private down = 0;
  private squash = new Spring(1, 240, 9);
  private tmp = new THREE.Vector3();
  private shadow: THREE.Mesh;
  private highest = 1;
  private pendingBreaks: Block[] = [];
  private pendingSmash: Block[] = []; // blocs touchés par la boule → explosion
  private pendingWeak = false;
  private panelTitle: string | null = null;

  constructor(private engine: Engine, input: Input, ui: HTMLElement) {
    const scene = engine.scene;
    scene.background = new THREE.Color(COLORS.bg);
    scene.fog = new THREE.Fog(COLORS.fog, 26, 62);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x30364a, 1.15));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(4, 10, 6);
    scene.add(sun);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(48, 1, 12), new THREE.MeshStandardMaterial({ color: COLORS.floor, roughness: 0.95 }));
    floor.position.y = -0.5;
    scene.add(floor);
    const platform = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), new THREE.MeshStandardMaterial({ color: COLORS.platform, roughness: 0.9 }));
    platform.rotation.x = -Math.PI / 2;
    platform.position.y = 0.006;
    scene.add(platform);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(TOWER_X, 0.012, 0);
    scene.add(this.shadow);

    this.world = createWorld();
    this.tower = new Tower(scene, this.world, (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => this.onGlassHit(e.body, Math.abs(e.contact.getImpactVelocityAlongNormal())));
    this.pendulum = new Pendulum(scene, this.world);
    this.particles = new Particles(900);
    scene.add(this.particles.mesh);
    this.shaker = new Shaker(engine.camera);
    this.shaker.setRest(-0.3, 5, 17);
    this.shaker.setTarget(0.3, 3.4, 0);
    this.hud = new Hud(ui);
    this.hud.onButton = () => this.advance();

    try { this.best = Number(localStorage.getItem('best') || 0); this.highest = Number(localStorage.getItem('highest') || 1); } catch {}
    this.hud.setBest(this.best);

    this.pendulum.body.addEventListener('collide', (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => this.onBallHit(e.body, Math.abs(e.contact.getImpactVelocityAlongNormal())));

    input.onDown = () => unlockAudio();
    input.onTap = (p) => this.tap(p);
    this.startLevel(1);
    engine.updaters.push((dt, t) => this.update(dt, t));
  }

  private startLevel(n: number) {
    this.level = n;
    this.spec = makeLevel(n);
    this.tower.build(this.spec.blocks);
    this.pendulum.omega = this.spec.swingSpeed;
    this.pendulum.reset();
    this.phase = 0; this.flyTimer = 0; this.settleTimer = 0; this.slow = 0;
    this.weakHit = false; this.mult = 1; this.levelPoints = 0; this.down = 0;
    this.pendingBreaks.length = 0; this.pendingSmash.length = 0; this.pendingWeak = false;
    this.state = 'swing';
    this.hud.setLevel(n);
    this.hud.hidePanel();
    this.panelTitle = null;
    this.hud.hint('Tape pour lâcher la boule');
    this.shadow.scale.set(1 + (this.spec.width - 3) * 0.25, 1, 1);
    // léger décalage de caméra pour les tours larges
    this.shaker.setRest(-0.3 - (this.spec.width > 3.2 ? 0.4 : 0), 5, 17);
    if (n > this.highest) { this.highest = n; try { localStorage.setItem('highest', String(n)); } catch {} }
  }

  private tap(_p: Pt) {
    if (this.hud.panelVisible) {
      if (this.panelTimer < PANEL_DELAY) return; // évite le double-tap accidentel
      this.advance();
      return;
    }
    if (this.state !== 'swing') return;
    this.release();
  }

  private release() {
    this.pendulum.release(this.phase);
    this.state = 'fly';
    this.flyTimer = 0; this.settleTimer = 0;
    this.squash.value = 1.5; // étirement dans la direction du mouvement
    this.hud.hint('');
    sfx('whoosh', 0.5);
    navigator.vibrate?.(10);
  }

  /** Verre qui se brise en tombant (choc fort avec le sol ou un autre bloc) : seulement mis en file, appliqué après le step. */
  private onGlassHit(body: CANNON.Body, v: number) {
    if (v < 5.5) return;
    const block = this.tower.blocks.find((b) => b.body === body);
    if (block && !block.broken && !this.pendingBreaks.includes(block)) this.pendingBreaks.push(block);
  }

  private onBallHit(body: CANNON.Body, v: number) {
    const block = this.tower.blocks.find((b) => b.body === body);
    if (!block || block.broken) return;
    const now = performance.now();
    if (v > 1.5 && now - this.lastHit > 50) {
      this.lastHit = now;
      const p = this.pendulum.mesh.position;
      this.particles.burst(this.tmp.copy(p), block.color, Math.min(28, Math.round(v * 1.6)), { speed: 2.5 + v * 0.25, up: 2.5, size: 0.15, life: 0.6 });
      this.shaker.add(Math.min(0.9, v * 0.05));
      this.squash.value = 0.7; // écrasement à l'impact
      navigator.vibrate?.(15);
    }
    // Tout bloc touché par la boule explose en particules (appliqué après le step, hors narrowphase).
    if (!this.pendingBreaks.includes(block) && !this.pendingSmash.includes(block)) this.pendingSmash.push(block);
    if (block.spec.weak && !this.weakHit && !this.pendingWeak) this.pendingWeak = true;
  }

  /** Actions interdites pendant world.step : casser les blocs, déclencher le bloc faible. */
  private afterStep() {
    // verre qui se brise en tombant (choc fort)
    for (const block of this.pendingBreaks) {
      this.tower.breakBlock(block);
      this.markDown(block);
      this.particles.burst(block.mesh.position, block.color, 26, { speed: 4, up: 3, size: 0.13, life: 0.7 });
      sfx('shatter', MATERIAL[block.spec.material].pitch);
      this.shaker.add(0.35);
    }
    this.pendingBreaks.length = 0;

    // explosions : blocs touchés par la boule
    let smashed = 0;
    for (const block of this.pendingSmash) {
      if (block.broken) continue;
      this.smash(block);
      smashed++;
    }
    this.pendingSmash.length = 0;
    if (smashed > 0) navigator.vibrate?.(15);
    if (this.pendingWeak) { this.pendingWeak = false; this.weakBlock(); }
  }

  /** Explosion d'un bloc touché par la boule : éclats de sa couleur + étincelles + son adapté à la matière,
   *  + onde de choc qui propulse les blocs voisins (la tour s'effondre, ça cascade). */
  private smash(block: Block) {
    this.tower.breakBlock(block);
    this.markDown(block);
    const p = block.mesh.position;
    this.particles.burst(p, block.color, 32, { speed: 5.5, up: 3.2, size: 0.13, life: 0.75 });
    this.particles.burst(p, COLORS.accent, 10, { speed: 7.5, up: 4.2, size: 0.09, life: 0.45 });
    const mat = MATERIAL[block.spec.material];
    sfx(block.spec.material === 'glass' ? 'shatter' : 'hit', Math.min(1, mat.pitch * (0.85 + Math.random() * 0.3)));
    this.shaker.add(block.spec.material === 'stone' ? 0.45 : 0.3);

    // Onde de choc : Δv uniforme (impulse ∝ masse), décroissante avec la distance, léger biais vers le haut.
    // Le verre proche éclate aussi (réaction en chaîne), via la file pendingBreaks (appliquée à la frame suivante).
    const R = 3.0;
    for (const other of this.tower.alive) {
      const dx = other.mesh.position.x - p.x;
      const dy = other.mesh.position.y - p.y;
      const dz = other.mesh.position.z - p.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > R || d < 1e-4) continue;
      const f = other.body.mass * 7 * (1 - d / R);
      other.body.applyImpulse(new CANNON.Vec3((dx / d) * f, (dy / d) * f + other.body.mass * 2.2, (dz / d) * f));
      if (other.spec.material === 'glass' && d < R * 0.75 && !this.pendingBreaks.includes(other)) this.pendingBreaks.push(other);
    }
  }

  private weakBlock() {
    this.weakHit = true;
    this.mult = 2;
    this.slow = 0.8;
    this.hud.flash(0.45, '#ffbe0b');
    this.hud.float('BLOC FAIBLE · ×2', 0.5, 0.3, '#ffbe0b', 28);
    sfx('slowmo', 0.6);
    setTimeout(() => sfx('combo', 0.8), 350);
    this.shaker.add(1.0);
    navigator.vibrate?.([20, 30, 20]);
  }

  /** Compte un bloc comme tombé (une seule fois) et affiche ses points. */
  private markDown(b: Block) {
    if (b.down) return;
    b.down = true;
    this.down++;
    this.levelPoints += MATERIAL[b.spec.material].points;
    const s = Hud.screenPos(b.mesh.position, this.engine.camera);
    if (s.x > -0.1 && s.x < 1.1 && s.y > -0.1 && s.y < 1.1) {
      this.hud.float(`+${MATERIAL[b.spec.material].points * this.mult}`, s.x, s.y, '#' + b.color.toString(16).padStart(6, '0'), 20);
    }
  }

  private update(dt: number, _t: number) {
    const hud = this.hud;
    hud.update(dt);
    if (this.state === 'swing' || this.state === 'result' || this.state === 'over') {
      if (this.state === 'swing') {
        this.phase += dt;
        // la boule « respire » au rythme du balancement (petit squash au passage bas)
        const sq = 1 + Math.sin(this.phase * this.pendulum.omega * 2) * 0.03;
        this.pendulum.swing(this.phase, sq);
      }
      this.particles.update(dt, this.engine.time);
      this.shaker.update(dt, this.engine.time);
      if (this.hud.panelVisible) this.panelTimer += dt;
      return;
    }

    // ---- état 'fly' : physique (avec slow-motion sur le bloc faible) ----
    this.slow = Math.max(0, this.slow - dt);
    const scale = this.slow > 0 ? 0.3 : 1;
    this.flyTimer += dt;
    this.world.step(1 / 60, dt * scale, 4);
    this.afterStep();
    this.tower.sync();
    this.pendulum.mesh.position.copy(this.pendulum.body.position as unknown as THREE.Vector3);
    this.pendulum.mesh.quaternion.copy(this.pendulum.body.quaternion as unknown as THREE.Quaternion);
    const sqv = this.squash.update(dt);
    this.pendulum.mesh.scale.set(2 - sqv, sqv, 2 - sqv);
    for (const b of this.tower.blocks) {
      if (!b.down && !b.broken && Tower.isDown(b)) {
        this.markDown(b);
        sfx('score', MATERIAL[b.spec.material].pitch);
      }
    }
    this.particles.update(dt * scale, this.engine.time);
    this.shaker.update(dt, this.engine.time);

    // fin du lancer : boule hors cadre, tout immobile, ou chrono
    const ball = this.pendulum.body;
    const out = ball.position.y < -4 || Math.abs(ball.position.x) > 16;
    const still = ball.velocity.lengthSquared() < 0.04 && this.tower.alive.every((b) => b.body.velocity.lengthSquared() < 0.09);
    if (out || this.flyTimer > 4.5) { this.settleTimer += dt; if (this.settleTimer > 0.6) this.resolve(); }
    else if (this.flyTimer > 1.0 && still) { this.settleTimer += dt; if (this.settleTimer > 0.5) this.resolve(); }
    else this.settleTimer = 0;
  }

  private resolve() {
    this.world.removeBody(this.pendulum.body);
    this.pendulum.mesh.visible = false;
    const total = this.tower.blocks.length;
    // derniers comptés ici (ceux tombés à la fin du lancer)
    for (const b of this.tower.blocks) if (!b.down && (b.broken || Tower.isDown(b))) this.markDown(b);
    const down = this.down;
    const perfect = down === total;
    const cleared = down / total >= CLEAR_RATIO;
    let points = this.levelPoints * this.mult;
    if (cleared && perfect) { this.streak++; points += PERFECT_BONUS * this.streak; }
    else this.streak = 0;
    this.lastResult = { down, total, points, perfect, cleared };
    this.score += points;
    this.hud.setScore(this.score);
    if (this.score > this.best) { this.best = this.score; try { localStorage.setItem('best', String(this.best)); } catch {} this.hud.setBest(this.best); }
    this.panelTimer = 0;

    const detail = `${down} / ${total} blocs · +${points}${this.mult > 1 ? ' · ×2' : ''}${this.streak > 1 ? ` · série ×${this.streak}` : ''}`;
    if (cleared) {
      this.state = 'result';
      this.panelTitle = perfect ? `NIVEAU ${this.level} · PARFAIT` : `NIVEAU ${this.level} TERMINÉ`;
      this.hud.showPanel({ title: this.panelTitle, sub: detail, button: 'Niveau suivant', tone: 'win' });
      if (perfect) { this.hud.flash(0.3); this.particles.burst(new THREE.Vector3(TOWER_X, 4, 0), 0xffbe0b, 60, { speed: 6, up: 4, size: 0.18, life: 1.1 }); sfx('perfect', 0.6); }
      else sfx('win', 0.5);
    } else {
      this.balls--;
      this.hud.setBalls(this.balls);
      sfx('fail', 0.4);
      if (this.balls <= 0) {
        this.state = 'over';
        this.panelTitle = 'PARTIE FINIE';
        this.hud.showPanel({ title: 'PARTIE FINIE', sub: `Score ${this.score} · record ${this.best} · niveau ${this.level}`, button: 'Rejouer', tone: 'over' });
      } else {
        this.state = 'result';
        this.panelTitle = 'RATÉ';
        this.hud.showPanel({ title: 'RATÉ', sub: `${detail} · il en fallait ${Math.ceil(CLEAR_RATIO * total)}`, button: 'Réessayer', tone: 'fail' });
      }
    }
  }

  private advance() {
    if (this.state === 'over') { this.score = 0; this.balls = MAX_BALLS; this.streak = 0; this.hud.setScore(0, false); this.hud.setBalls(this.balls); this.startLevel(1); return; }
    if (this.lastResult.cleared) this.startLevel(this.level + 1);
    else this.startLevel(this.level);
  }

  /** État lisible par la harness de test. */
  snapshot() {
    return {
      state: this.state, level: this.level, score: this.score, balls: this.balls, best: this.best, streak: this.streak,
      weakHit: this.weakHit, mult: this.mult, down: this.down, total: this.tower.blocks.length, panel: this.hud.panelVisible,
      swingSpeed: this.spec.swingSpeed, panelTitle: this.hud.panelVisible ? this.panelTitle : null,
    };
  }
}
