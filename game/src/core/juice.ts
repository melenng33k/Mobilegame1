// core/juice.ts — les outils de « juice » : tremblement de caméra, particules, ressorts (squash & stretch).
import * as THREE from 'three';

/** Offset aléatoire de caméra qui décroît vite. Toujours réinjecté à partir de la position de repos. */
export class Shaker {
  amount = 0;
  decay = 6;
  private rest = new THREE.Vector3();
  private target = new THREE.Vector3(0, 3, 0);
  constructor(private camera: THREE.PerspectiveCamera) {
    this.rest.copy(camera.position);
  }
  add(a: number) { this.amount = Math.min(1.5, this.amount + a); }
  /** Nouvelle position de repos de la caméra (après un changement de cadrage). */
  setRest(x: number, y: number, z: number) { this.rest.set(x, y, z); this.camera.position.copy(this.rest); }
  /** Point visé par la caméra (position de repos). */
  setTarget(x: number, y: number, z: number) { this.target.set(x, y, z); this.camera.lookAt(this.target); }
  update(dt: number, time: number) {
    this.amount = Math.max(0, this.amount - this.amount * this.decay * dt);
    const a = this.amount * this.amount * 0.35;
    this.camera.position.set(
      this.rest.x + Math.sin(time * 61) * a,
      this.rest.y + Math.cos(time * 47) * a,
      this.rest.z,
    );
    this.camera.lookAt(this.target);
  }
}

/** Ressort amorti vers une cible (scale, opacité…), intégré à pas fixes pour rester stable à basse fréquence. */
export class Spring {
  velocity = 0;
  constructor(
    public target: number,
    public stiffness = 180,
    public damping = 14,
    public value: number = target,
  ) {}
  update(dt: number): number {
    let remaining = Math.min(dt, 0.1);
    while (remaining > 0) {
      const h = Math.min(1 / 120, remaining);
      remaining -= h;
      this.velocity += (this.target - this.value) * this.stiffness * h;
      this.velocity *= Math.exp(-this.damping * h);
      this.value += this.velocity * h;
    }
    return this.value;
  }
}

/** Pool de particules cubiques instanciées (1 draw call), zéro allocation après le warmup. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  alive = 0;
  private pos: Float32Array; private vel: Float32Array; private life: Float32Array; private maxLife: Float32Array;
  private size: Float32Array; private spin: Float32Array;
  private color = new THREE.Color();
  private dummy = new THREE.Object3D();

  constructor(public capacity = 300, public gravity = 14) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    const n = capacity;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.maxLife = new Float32Array(n);
    this.size = new Float32Array(n); this.spin = new Float32Array(n * 3);
  }

  burst(p: THREE.Vector3, color: THREE.ColorRepresentation, count: number,
        o: { speed?: number; up?: number; size?: number; life?: number } = {}) {
    const speed = o.speed ?? 6, up = o.up ?? 4, size = o.size ?? 0.22, life = o.life ?? 0.7;
    this.color.set(color);
    for (let k = 0; k < count && this.alive < this.capacity; k++) {
      const i = this.alive++;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = Math.cos(a) * s; this.vel[i * 3 + 1] = up * (0.3 + Math.random()); this.vel[i * 3 + 2] = Math.sin(a) * s;
      this.maxLife[i] = this.life[i] = life * (0.6 + Math.random() * 0.6);
      this.size[i] = size * (0.6 + Math.random() * 0.8);
      this.spin[i * 3] = (Math.random() - 0.5) * 12; this.spin[i * 3 + 1] = (Math.random() - 0.5) * 12; this.spin[i * 3 + 2] = (Math.random() - 0.5) * 12;
      this.mesh.setColorAt(i, this.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.count = this.alive;
  }

  update(dt: number, time: number) {
    for (let i = 0; i < this.alive; ) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // compactage : la dernière vivante prend la place
        const j = --this.alive;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.vel[i * 3 + k] = this.vel[j * 3 + k]; this.spin[i * 3 + k] = this.spin[j * 3 + k]; }
          this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.size[i] = this.size[j];
          this.mesh.getColorAt(j, this.color); this.mesh.setColorAt(i, this.color);
        }
        continue;
      }
      this.vel[i * 3 + 1] -= this.gravity * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.11) { this.pos[i * 3 + 1] = 0.11; this.vel[i * 3 + 1] *= -0.4; this.vel[i * 3] *= 0.7; this.vel[i * 3 + 2] *= 0.7; }
      const s = this.size[i] * Math.min(1, this.life[i] / (this.maxLife[i] * 0.5));
      this.dummy.position.set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
      this.dummy.rotation.set(this.spin[i * 3] * time, this.spin[i * 3 + 1] * time, this.spin[i * 3 + 2] * time);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      i++;
    }
    this.mesh.count = this.alive;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
