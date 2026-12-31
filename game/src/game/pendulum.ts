// game/src/game/pendulum.ts — la boule de démolition : balancement sinusoïdal au bout d'une chaîne, lâcher, vitesse.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { COLORS } from './types';

export class Pendulum {
  readonly pivot = new THREE.Vector3(-3.2, 9.2, 0);
  readonly len = 7.4;
  readonly amp = 1.15;
  omega = 2.6;
  readonly radius = 0.8;
  readonly mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.8, 32, 24),
    new THREE.MeshStandardMaterial({ color: COLORS.ball, emissive: COLORS.ball, emissiveIntensity: 0.22, metalness: 0.35, roughness: 0.35 }),
  );
  readonly body = new CANNON.Body({ mass: 24, shape: new CANNON.Sphere(0.8) });
  private chain = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), new THREE.MeshStandardMaterial({ color: COLORS.chain, metalness: 0.6, roughness: 0.3 }));
  private ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.09, 10, 24), new THREE.MeshStandardMaterial({ color: COLORS.pivot, emissive: COLORS.pivot, emissiveIntensity: 0.5 }));
  released = false;

  constructor(scene: THREE.Scene, private world: CANNON.World) {
    scene.add(this.mesh, this.chain, this.ring);
    this.ring.position.copy(this.pivot);
  }

  angle(t: number) { return this.amp * Math.sin(this.omega * t); }

  positionAt(t: number, out = new THREE.Vector3()) {
    const a = this.angle(t);
    return out.set(this.pivot.x + this.len * Math.sin(a), this.pivot.y - this.len * Math.cos(a), 0);
  }

  /** Vitesse tangentielle au point de lâcher (unités/s). */
  velocityAt(t: number, out = new THREE.Vector3()) {
    const a = this.angle(t), ad = this.amp * this.omega * Math.cos(this.omega * t);
    return out.set(this.len * ad * Math.cos(a), this.len * ad * Math.sin(a), 0);
  }

  /** Suit le balancement (phase en secondes depuis le début du niveau). */
  swing(phase: number, squash = 1) {
    this.released = false;
    this.mesh.visible = this.chain.visible = true;
    this.mesh.position.copy(this.positionAt(phase));
    this.mesh.scale.set(2 - squash, squash, 2 - squash);
    this.placeChain(this.pivot, this.mesh.position);
    this.ring.rotation.y += 0.05;
  }

  release(phase: number) {
    this.released = true;
    this.chain.visible = false;
    this.body.position.copy(this.positionAt(phase) as unknown as CANNON.Vec3);
    this.body.velocity.copy(this.velocityAt(phase) as unknown as CANNON.Vec3);
    this.body.angularVelocity.set(0, 0, 0);
    this.body.quaternion.set(0, 0, 0, 1);
    this.body.wakeUp();
    this.world.addBody(this.body);
    this.mesh.scale.set(1, 1, 1);
  }

  reset() {
    this.released = false;
    this.mesh.visible = true;
    this.mesh.scale.set(1, 1, 1);
    this.world.removeBody(this.body);
  }

  private placeChain(a: THREE.Vector3, b: THREE.Vector3) {
    this.chain.position.copy(a).add(b).multiplyScalar(0.5);
    this.chain.scale.set(1, a.distanceTo(b), 1);
    this.chain.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }
}
