// Maquette 1 — « Fracas » : une boule de démolition balance au bout d'une chaîne ; un tap la lâche ;
// elle traverse une tour de blocs géométriques (physique cannon-es). Bloc faible = slow-motion + ×2.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Mock } from './base';
import type { Pt } from '../../../game/src/core/input';
import { sfx } from '../../../game/src/core/audio';

const COLORS = [0xffbe0b, 0xfb5607, 0xff006e, 0x8338ec, 0x3a86ff];
const PIVOT = new THREE.Vector3(-4.2, 9.5, 0);
const LEN = 7.2, AMP = 1.15, OMEGA = 2.9;
const TOWER_X = 2.0, BW = 1.0, BH = 0.7;

export class Fracas extends Mock {
  meta = { id: 1, title: 'Fracas', tagline: 'Lâche au bon moment, tout s’effondre', rule: 'Tape pour lâcher la boule' };
  private world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
  private blocks: { mesh: THREE.Mesh; body: CANNON.Body; home: THREE.Vector3; weak: boolean }[] = [];
  private ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 24), new THREE.MeshStandardMaterial({ color: 0xff6b35, emissive: 0xff6b35, emissiveIntensity: 0.25, metalness: 0.4, roughness: 0.35 }));
  private ballBody = new CANNON.Body({ mass: 14, shape: new CANNON.Sphere(0.8) });
  private chain!: THREE.Mesh;
  private ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.08, 10, 24), new THREE.MeshStandardMaterial({ color: 0xffbe0b, emissive: 0xffbe0b, emissiveIntensity: 0.5 }));
  private state: 'swing' | 'fly' | 'done' = 'swing';
  private timer = 0;
  private slow = 0;
  private lastHit = 0;
  private weakDone = false;
  private weakHit = false;

  build() {
    this.setupWorld(0x1b1b2f, 26, 60);
    const world = this.world;
    (world.solver as CANNON.GSSolver).iterations = 12;
    world.defaultContactMaterial.friction = 0.4;
    world.defaultContactMaterial.restitution = 0.15;

    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(20, 0.5, 6)) });
    ground.position.set(0, -0.5, 0);
    world.addBody(ground);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 12), new THREE.MeshStandardMaterial({ color: 0x2a2d44, roughness: 0.95 }));
    floor.position.y = -0.5;
    this.engine.scene.add(floor);

    this.engine.scene.add(this.ballMesh);
    this.ballBody.addEventListener('collide', (e: { contact: CANNON.ContactEquation }) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      const now = performance.now();
      if (v > 2 && now - this.lastHit > 60) {
        this.lastHit = now;
        const p = this.ballBody.position;
        this.particles.burst(new THREE.Vector3(p.x, p.y, p.z), COLORS[Math.floor(Math.random() * COLORS.length)], Math.min(24, Math.round(v * 1.5)), { speed: 3 + v * 0.3, up: 2, size: 0.16, life: 0.7 });
        this.hit(Math.min(0.8, v * 0.05), 0.4);
        sfx('hit', 0.3);
      }
    });
    this.chain = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), new THREE.MeshStandardMaterial({ color: 0xd9dde8, metalness: 0.6, roughness: 0.3 }));
    this.engine.scene.add(this.chain);
    this.ring.position.copy(PIVOT);
    this.engine.scene.add(this.ring);
    this.engine.camera.position.set(-0.3, 5, 17);
    this.shaker.setRest(-0.3, 5, 17);
    this.shaker.setTarget(0, 4.6, 0);
    this.buildTower();
    this.flashHint(this.meta.rule);
  }

  private buildTower() {
    for (const b of this.blocks) { this.engine.scene.remove(b.mesh); this.world.removeBody(b.body); }
    this.blocks = [];
    const levels = 6, weakLevel = 1 + Math.floor(Math.random() * (levels - 1));
    for (let l = 0; l < levels; l++) {
      for (let c = 0; c < 3; c++) {
        const weak = l === weakLevel && c === 1;
        const color = weak ? 0xffffff : COLORS[l % COLORS.length];
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BW), new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: weak ? 0xffbe0b : 0x000000, emissiveIntensity: weak ? 0.9 : 0 }));
        const body = new CANNON.Body({ mass: 0.6, shape: new CANNON.Box(new CANNON.Vec3(BW / 2, BH / 2, BW / 2)), position: new CANNON.Vec3(TOWER_X + (c - 1) * (BW + 0.06), BH / 2 + l * (BH + 0.02), 0) });
        const home = new THREE.Vector3(body.position.x, body.position.y, 0);
        mesh.position.copy(home);
        this.world.addBody(body);
        this.engine.scene.add(mesh);
        this.blocks.push({ mesh, body, home, weak });
        if (weak) body.addEventListener('collide', (e: { body: CANNON.Body }) => { if (e.body === this.ballBody && !this.weakDone) this.onWeak(); });
      }
    }
    this.world.removeBody(this.ballBody);
    this.state = 'swing';
    this.timer = 0;
    this.slow = 0;
    this.weakDone = false;
    this.weakHit = false;
    this.engine.scene.add(this.ballMesh);
    this.flashHint(this.meta.rule);
  }

  private onWeak() {
    this.weakDone = true;
    this.weakHit = true;
    this.slow = 0.8;
    this.hit(1.0, 0.9);
    sfx('combo', 0.8);
    this.flashHint('BLOC FAIBLE · ×2');
  }

  onTap(_p: Pt) {
    if (this.state !== 'swing') return;
    const t = this.elapsed.value;
    const a = AMP * Math.sin(OMEGA * t), ad = AMP * OMEGA * Math.cos(OMEGA * t);
    const pos = new CANNON.Vec3(PIVOT.x + LEN * Math.sin(a), PIVOT.y - LEN * Math.cos(a), 0);
    const vel = new CANNON.Vec3(LEN * ad * Math.cos(a), LEN * ad * Math.sin(a), 0);
    this.ballBody.position.copy(pos);
    this.ballBody.velocity.copy(vel);
    this.world.addBody(this.ballBody);
    this.state = 'fly';
    this.timer = 0;
    sfx('whoosh', 0.5);
    this.flashHint('');
  }

  update(dt: number, t: number) {
    this.elapsed.value = t;
    if (this.state === 'swing') {
      const a = AMP * Math.sin(OMEGA * t);
      this.ballMesh.position.set(PIVOT.x + LEN * Math.sin(a), PIVOT.y - LEN * Math.cos(a), 0);
      this.placeChain(PIVOT, this.ballMesh.position);
    } else {
      this.chain.visible = false;
      this.slow = Math.max(0, this.slow - dt);
      const scale = this.slow > 0 ? 0.25 : 1;
      this.world.step(1 / 60, dt * scale, 4);
      this.ballMesh.position.copy(this.ballBody.position as unknown as THREE.Vector3);
      let down = 0, firstHit = false;
      for (const b of this.blocks) {
        b.mesh.position.copy(b.body.position as unknown as THREE.Vector3);
        b.mesh.quaternion.copy(b.body.quaternion as unknown as THREE.Quaternion);
        if (b.mesh.position.distanceTo(b.home) > 1.2) down++;
        if (b.weak && this.weakHit) firstHit = true;
      }
      this.setScore(down * (firstHit ? 2 : 1));
      this.timer += dt;
      if (this.timer > 3.2 || (this.timer > 1.2 && Math.abs(this.ballBody.velocity.length()) < 0.3)) {
        this.state = 'done';
        this.engine.scene.remove(this.ballMesh);
        this.world.removeBody(this.ballBody);
        this.timer = 0;
        if (down === 0) { this.flashHint('RATÉ'); sfx('fail', 0.4); }
        else if (down >= 8) { this.flashHint(`${down * (firstHit ? 2 : 1)} · IMPEC`); sfx('win', 0.6); }
      }
    }
    if (this.state === 'done') {
      this.timer += dt;
      if (this.timer > 1.1) this.buildTower();
    }
    this.chain.visible = this.state === 'swing';
    this.ring.rotation.y += dt * 2;
    this.baseUpdate(dt, t);
  }

  private placeChain(a: THREE.Vector3, b: THREE.Vector3) {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    this.chain.position.copy(mid);
    const len = a.distanceTo(b);
    this.chain.scale.set(1, len, 1);
    this.chain.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }
}
