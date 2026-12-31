// deck-src/src/mockup.ts — charge la maquette demandée (?id=1|2|3) et la lance. Chaque maquette est une
// classe avec build(engine, input) + update(dt, t) + onTap(x, y) ; tout le moteur vient de game/src/core.
import '../../game/src/style.css';
import { Engine } from '../../game/src/core/engine';
import { Input } from '../../game/src/core/input';
import { mocks } from './mockups';
import type { Mock } from './mockups/base';

const id = Number(new URLSearchParams(location.search).get('id') || 1);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = new Engine(canvas);
const input = new Input(canvas);
const MockClass = mocks[(id - 1) % mocks.length] ?? mocks[0];
const mock = new MockClass(engine, input);
mock.build();
input.onDown = () => mock.unlock();
input.onTap = (p) => mock.onTap(p);
input.onUp = (p) => mock.onUp(p);
input.onMove = (p) => mock.onMove(p);
engine.updaters.push((dt, t) => mock.update(dt, t));
engine.start();
(window as unknown as { __mock: Mock }).__mock = mock;
console.log('[mockup]', id, mock.meta.title);
