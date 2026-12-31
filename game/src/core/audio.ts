// core/audio.ts — SFX et musique 100 % synthétisés en Web Audio (aucun fichier binaire).
// L'AudioContext n'est créé qu'au premier geste utilisateur (règle d'autoplay d'iOS/Safari).

type SfxName = 'tap' | 'pop' | 'hit' | 'score' | 'combo' | 'whoosh' | 'fail' | 'win' | 'tick' | 'shatter' | 'slowmo' | 'perfect';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
try { muted = localStorage.getItem('muted') === '1'; } catch {}

function ensure(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Contexte audio partagé (pour un séquenceur musical), créé/débloqué au premier geste. */
export function audioContext(): AudioContext | null { return ensure(); }

/** À appeler sur chaque geste (pointerdown) pour débloquer l'audio sur iOS. */
export function unlockAudio() { ensure(); }

export function setMuted(v: boolean) {
  muted = v;
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.01);
  try { localStorage.setItem('muted', v ? '1' : '0'); } catch {}
}
export function isMuted() { return muted; }

/** Degrés (majeur) d'une gamme, pour les arpèges et les pitchs qui « montent ». */
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 19, 21, 24];
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function tone(c: AudioContext, t0: number, f0: number, f1: number, dur: number, type: OscillatorType, vol: number, dest?: AudioNode) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(dest ?? master!);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext, t0: number, dur: number, vol: number, freq: number, q = 1) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(master!);
  s.start(t0); s.stop(t0 + dur + 0.02);
}

/** `pitch` ∈ [0..1] décale le son dans la gamme (plus aigu = plus haut). */
export function sfx(name: SfxName, pitch = 0.5) {
  const c = ensure();
  if (!c || muted) return;
  const t = c.currentTime + 0.001;
  const n = SCALE[Math.min(SCALE.length - 1, Math.floor(pitch * SCALE.length))] + 60; // base Do4
  switch (name) {
    case 'tap': tone(c, t, midi(n), midi(n + 12), 0.06, 'triangle', 0.5); break;
    case 'pop': tone(c, t, midi(n + 12), midi(n), 0.09, 'sine', 0.8); break;
    case 'hit': noise(c, t, 0.08, 0.5, 900, 2); tone(c, t, midi(n - 12), midi(n - 24), 0.12, 'square', 0.25); break;
    case 'score': tone(c, t, midi(n), midi(n), 0.07, 'triangle', 0.5); tone(c, t + 0.07, midi(n + 7), midi(n + 7), 0.1, 'triangle', 0.5); break;
    case 'combo': [0, 4, 7, 12].forEach((k, i) => tone(c, t + i * 0.05, midi(n + k), midi(n + k), 0.09, 'square', 0.22)); break;
    case 'whoosh': noise(c, t, 0.22, 0.4, 600, 0.7); break;
    case 'tick': tone(c, t, midi(n + 24), midi(n + 24), 0.03, 'sine', 0.4); break;
    case 'fail': tone(c, t, midi(n - 5), midi(n - 17), 0.35, 'sawtooth', 0.35); noise(c, t, 0.25, 0.35, 300, 1); break;
    case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => tone(c, t + i * 0.08, midi(n + k), midi(n + k), 0.18, 'triangle', 0.5)); break;
    case 'shatter': noise(c, t, 0.22, 0.5, 5200, 3); noise(c, t + 0.03, 0.16, 0.35, 8000, 4); tone(c, t, midi(n + 24), midi(n + 31), 0.1, 'sine', 0.3); break;
    case 'slowmo': noise(c, t, 0.6, 0.35, 400, 0.6); tone(c, t, midi(n + 12), midi(n - 12), 0.6, 'sine', 0.3); break;
    case 'perfect': [0, 7, 12, 19, 24, 28].forEach((k, i) => tone(c, t + i * 0.06, midi(n + k), midi(n + k), 0.22, 'triangle', 0.45)); break;
  }
}
