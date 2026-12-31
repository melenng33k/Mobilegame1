// game/src/game/tower.ts — construction physique d'une tour (cannon-es) + synchronisation + bilan.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { MATERIAL, PALETTE, COLORS, type BlockSpec } from './types';

export interface Block {
  mesh: THREE.Mesh; body: CANNON.Body; home: THREE.Vector3;
  spec: BlockSpec; broken: boolean; down: boolean; color: number;
}

export function createWorld(): CANNON.World {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
  (world.solver as CANNON.GSSolver).iterations = 12;
  world.defaultContactMaterial.friction = 0.28;
  world.defaultContactMaterial.restitution = 0.15;
  // Sol statique : le sommet de la plateforme est à y = 0
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(24, 0.5, 6)) });
  ground.position.set(0, -0.5, 0);
  world.addBody(ground);
  return world;
}

export class Tower {
  blocks: Block[] = [];
  private onCollide: ((e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => void) | null = null;
  constructor(private scene: THREE.Scene, private world: CANNON.World, onCollide: ((e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => void) | null = null) { this.onCollide = onCollide; }

  build(specs: BlockSpec[]) {
    this.clear();
    for (const s of specs) {
      const color = s.weak ? COLORS.weakBody : PALETTE[s.material][s.variant % PALETTE[s.material].length];
      const mat = new THREE.MeshStandardMaterial({
        color, roughness: s.weak ? 0.3 : 0.55, metalness: 0,
        emissive: s.weak ? COLORS.weakCore : 0x000000, emissiveIntensity: s.weak ? 0.8 : 0,
        transparent: s.material === 'glass', opacity: MATERIAL[s.material].opacity,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.w), mat);
      mesh.position.set(s.x, s.y, 0);
      if (s.weak) {
        const core = new THREE.Mesh(new THREE.BoxGeometry(s.w * 0.45, s.h * 0.45, 0.05), new THREE.MeshBasicMaterial({ color: COLORS.weakCore }));
        core.position.z = s.w / 2 + 0.01;
        mesh.add(core);
      }
      const body = new CANNON.Body({
        mass: MATERIAL[s.material].mass,
        shape: new CANNON.Box(new CANNON.Vec3(s.w / 2, s.h / 2, s.w / 2)),
        position: new CANNON.Vec3(s.x, s.y, 0),
      });
      this.world.addBody(body);
      if (s.material === 'glass' && this.onCollide) body.addEventListener('collide', (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => this.onCollide?.(e));
      this.scene.add(mesh);
      this.blocks.push({ mesh, body, home: new THREE.Vector3(s.x, s.y, 0), spec: s, broken: false, down: false, color });
    }
  }

  clear() {
    for (const b of this.blocks) { this.scene.remove(b.mesh); if (!b.broken) this.world.removeBody(b.body); }
    this.blocks = [];
  }

  sync() {
    for (const b of this.blocks) {
      if (b.broken) continue;
      b.mesh.position.copy(b.body.position as unknown as THREE.Vector3);
      b.mesh.quaternion.copy(b.body.quaternion as unknown as THREE.Quaternion);
    }
  }

  /** Verre qui se brise : le bloc disparaît (compté comme tombé), ses éclats naissent à sa position.
   *  À appeler HORS d'un world.step (retirer un corps pendant le narrowphase casse cannon-es). */
  breakBlock(b: Block) {
    if (b.broken) return;
    b.broken = true;
    this.world.removeBody(b.body);
    b.mesh.visible = false;
  }

  /** Bloc tombé : déplacé de plus d'un bloc, incliné, tombé hors plateforme ou sorti du cadre. */
  static isDown(b: Block) {
    const tilt = Math.abs(2 * Math.acos(Math.min(1, Math.abs(b.mesh.quaternion.w)))) > 0.45;
    return b.mesh.position.distanceTo(b.home) > 0.6 || b.mesh.position.y < -1.5 || Math.abs(b.mesh.position.x) > 14 || tilt;
  }

  tally() {
    let down = 0, points = 0;
    for (const b of this.blocks) {
      const moved = Tower.isDown(b);
      if (b.broken || moved) { b.down = true; down++; points += MATERIAL[b.spec.material].points; }
      else b.down = false;
    }
    return { down, total: this.blocks.length, points };
  }

  get alive() { return this.blocks.filter((b) => !b.broken); }
}
