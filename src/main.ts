// SPDX-License-Identifier: Apache-2.0
import { createButton } from './input/button';
import { INITIAL_HOLD, updateHold, type HoldState } from './input/hold';
import { nextSwitchHeld } from './input/switch';
import { createState, type GameState } from './game/state';
import { step } from './game/step';
import {
  browserStorage, contrastLabel, controlLabel, initialOptions, loadOptions, motionLabel, nextControl, nextSpeed,
  saveOptions, speedLabel, systemPreferences, toggleContrast, toggleReducedMotion, type Options,
} from './options/options';
import { render } from './render/render';
import { themeFor } from './render/theme';
import { createOptionsMenu } from './ui/optionsMenu';

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
const RESUME_SECONDS = 1;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const button = createButton(canvas);
const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const seedParam = new URLSearchParams(location.search).get('seed');
const fixedSeed = seedParam !== null && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : null;
const pickSeed = (): number => fixedSeed ?? Math.floor(Math.random() * 0x100000000);

const storage = browserStorage();
let options: Options = loadOptions(storage, initialOptions(systemPreferences()));
function change(next: Options): void {
  if (next.control !== options.control) switchHeld = false;
  options = next;
  saveOptions(storage, options);
}

let nextSeed = pickSeed();
let state: GameState = createState(nextSeed);
let best = 0;
let accumulator = 0;
let last = performance.now();
let frameId = 0;
let width = 0;
let height = 0;
let dpr = 1;
let switchHeld = false;
let hold: HoldState = INITIAL_HOLD;
/** Seconds of "Get ready" left after the menu closed in the middle of a round. */
let resume = 0;

const menu = createOptionsMenu({
  items: [
    { text: () => speedLabel(options), activate: () => change(nextSpeed(options)) },
    { text: () => controlLabel(options), activate: () => change(nextControl(options)) },
    { text: () => contrastLabel(options), activate: () => change(toggleContrast(options)) },
    { text: () => motionLabel(options), activate: () => change(toggleReducedMotion(options)) },
  ],
  onOpen: () => {
    button.takePressed();
  },
  onClose: () => {
    button.reset();
    hold = INITIAL_HOLD;
    if (state.phase === 'playing') resume = RESUME_SECONDS;
  },
});

function resize(): void {
  dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}
resize();
window.addEventListener('resize', resize);

function advance(): void {
  const prev = state;
  const raw = button.takePressed();
  let pressed = raw;
  if (state.phase === 'title') {
    const r = updateHold(hold, button.isHeld(), STEP_SECONDS);
    hold = r.state;
    pressed = r.action === 'start';
    if (r.action === 'menu') {
      menu.open(true);
      return;
    }
  } else {
    hold = INITIAL_HOLD;
  }
  if (state.phase === 'playing') switchHeld = nextSwitchHeld(switchHeld, raw);
  else switchHeld = false;
  const held = options.control === 'switch' ? switchHeld : button.isHeld();
  state = step({ ...state, nextSeed }, { held: [held], pressed: [pressed] }, STEP_SECONDS);
  if (state.phase === 'ready' && prev.phase !== 'ready') nextSeed = pickSeed();
  if (state.phase === 'over' && prev.phase !== 'over') best = Math.max(best, state.balloons[0]?.score ?? 0);
}

function frame(now: number): void {
  const dt = (now - last) / 1000;
  last = now;
  button.poll();
  if (menu.isOpen()) {
    if (button.takePressed()) menu.press();
    accumulator = 0;
  } else if (resume > 0) {
    resume = Math.max(0, resume - dt);
    accumulator = 0;
    button.takePressed();
  } else {
    accumulator = Math.min(accumulator + dt * options.speed, STEP_SECONDS * MAX_STEPS_PER_FRAME);
    while (accumulator >= STEP_SECONDS && !menu.isOpen()) {
      accumulator -= STEP_SECONDS;
      advance();
    }
  }
  const held = options.control === 'switch' ? switchHeld : button.isHeld();
  render(ctx, state, width, height, held && state.phase === 'playing', {
    dpr, touch, time: now / 1000, best, theme: themeFor(options.contrast), reducedMotion: options.reducedMotion,
    getReady: resume > 0,
  });
  frameId = requestAnimationFrame(frame);
}
frameId = requestAnimationFrame(frame);

function dispose(): void {
  cancelAnimationFrame(frameId);
  button.dispose();
  menu.dispose();
  window.removeEventListener('resize', resize);
}

if (import.meta.hot) {
  import.meta.hot.dispose(dispose);
}
