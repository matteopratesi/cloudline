// SPDX-License-Identifier: Apache-2.0
import { createButton } from './input/button';
import { createState, type GameState } from './game/state';
import { step } from './game/step';
import { render } from './render/render';

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const button = createButton(canvas);
const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const seedParam = new URLSearchParams(location.search).get('seed');
const fixedSeed = seedParam !== null && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : null;
const pickSeed = (): number => fixedSeed ?? Math.floor(Math.random() * 0x100000000);

let nextSeed = pickSeed();
let state: GameState = createState(nextSeed);
let best = 0;
let accumulator = 0;
let last = performance.now();
let frameId = 0;
let width = 0;
let height = 0;
let dpr = 1;

function resize(): void {
  dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}
resize();
window.addEventListener('resize', resize);

function frame(now: number): void {
  accumulator = Math.min(accumulator + (now - last) / 1000, STEP_SECONDS * MAX_STEPS_PER_FRAME);
  last = now;
  button.poll();
  while (accumulator >= STEP_SECONDS) {
    accumulator -= STEP_SECONDS;
    const prev = state;
    state = step({ ...state, nextSeed }, { held: [button.isHeld()], pressed: [button.takePressed()] }, STEP_SECONDS);
    if (state.phase === 'ready' && prev.phase !== 'ready') nextSeed = pickSeed();
    if (state.phase === 'over' && prev.phase !== 'over') best = Math.max(best, state.balloons[0]?.score ?? 0);
  }
  render(ctx, state, width, height, button.isHeld(), { dpr, touch, time: now / 1000, best });
  frameId = requestAnimationFrame(frame);
}
frameId = requestAnimationFrame(frame);

function dispose(): void {
  cancelAnimationFrame(frameId);
  button.dispose();
  window.removeEventListener('resize', resize);
}

if (import.meta.hot) {
  import.meta.hot.dispose(dispose);
}
