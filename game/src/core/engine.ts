// core/engine.ts — boucle, renderer, caméra portrait, resize. Rien de spécifique au jeu ici.
import * as THREE from 'three';

export type Updater = (dt: number, time: number) => void;

export class Engine {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly updaters: Updater[] = [];
  /** true tant que l'onglet est visible et que start() a été appelé */
  running = false;
  time = 0;
  readonly timer = new THREE.Timer();

  constructor(canvas: HTMLCanvasElement, fov = 50) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    // DPR plafonné à 2 : sur iPhone le rendu reste net, la facture GPU reste basse.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
    this.camera.position.set(0, 6, 14);
    this.camera.lookAt(0, 2, 0);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.timer.update(); // jette le temps écoulé pendant l'arrêt
    this.renderer.setAnimationLoop(() => this.tick());
  }

  stop() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  private tick() {
    // dt borné : un retour d'onglet ou un lag ne fait pas sauter la simulation
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    this.time += dt;
    for (const u of this.updaters) u(dt, this.time);
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Largeur visible (unités monde) à la profondeur z, vue par la caméra. */
  visibleWidthAt(z: number): number {
    const dist = this.camera.position.distanceTo(new THREE.Vector3(0, 0, z));
    const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    return h * this.camera.aspect;
  }

  /** Hauteur visible (unités monde) à la profondeur z. */
  visibleHeightAt(z: number): number {
    const dist = this.camera.position.distanceTo(new THREE.Vector3(0, 0, z));
    return 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
  }
}
