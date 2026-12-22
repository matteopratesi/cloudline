// SPDX-License-Identifier: Apache-2.0
import { soundEvents } from './audio/events';
import { createSound } from './audio/synth';
import { createButton } from './input/button';
import { INITIAL_HOLD, updateHold, type HoldState } from './input/hold';
import { nextSwitchHeld } from './input/switch';
import { createState, type GameState } from './game/state';
import { step } from './game/step';
import {
  browserStorage, contrastLabel, controlLabel, initialOptions, loadOptions, motionLabel, nextControl, nextSpeed,
  nextPlayers, playersLabel, saveOptions, speedLabel, systemPreferences, toggleContrast, toggleReducedMotion, toggleSound, soundLabel, type Options, type Players,
} from './options/options';
import { layout } from './render/layout';
import { render } from './render/render';
import { themeFor } from './render/theme';
import { createNameDialog } from './ui/nameDialog';
import { createOptionsMenu } from './ui/optionsMenu';
import { candidatePlace, nextEntrant, topToday } from './scores/board';
import { pickNicknames } from './scores/nicknames';
import { createScoreId, localDay, lowestSpeed, type Score } from './scores/score';
import { loadScores, recordScore } from './scores/store';
import { restartReady } from './game/step';

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
const RESUME_SECONDS = 1;
const MAX_HOLD_DT = 0.25;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const button = createButton(canvas);
const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const seedParam = new URLSearchParams(location.search).get('seed');
const fixedSeed = seedParam !== null && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : null;
const pickSeed = (): number => fixedSeed ?? Math.floor(Math.random() * 0x100000000);

const storage = browserStorage();
let options: Options = loadOptions(storage, initialOptions(systemPreferences()));
const sound = createSound();
sound.setOn(options.sound);
const unlock = (): void => sound.unlock();
for (const type of ['keydown', 'pointerdown', 'pointerup']) window.addEventListener(type, unlock, true);
function change(next: Options): void {
  sound.setOn(next.sound);
  if (next.control !== options.control) switchHeld = [false, false];
  options = next;
  saveOptions(storage, options);
}

let players: Players = 1;
let nextSeed = pickSeed();
let state: GameState = createState(nextSeed, players);
const scoreStore = storage;
let scores: Score[] = loadScores(scoreStore);
/** Lowest speed used from "Get ready" to the end of the round. */
let roundSpeed = options.speed;
/** The names of this score screen were asked (or nobody needed to give one). */
let namingDone = false;
let fresh = new Set<string>();
let accumulator = 0;
let last = performance.now();
let frameId = 0;
let width = 0;
let height = 0;
let dpr = 1;
let switchHeld = [false, false];
let hold: HoldState = INITIAL_HOLD;
/** The title saw a press that starts the game; the next step takes it. */
let startPending = false;
/** Seconds of "Get ready" left after the menu closed in the middle of a round. */
let resume = 0;

const naming = createNameDialog({
  onOpen: () => {
    button.takePressed();
  },
  onScan: () => sound.play('focus'),
});

function askNames(): void {
  const today = localDay(Date.now());
  const balloons = state.balloons;
  const candidates = balloons.map((b) => ({ score: b.score, gates: b.cleanGates }));
  const speed = roundSpeed;
  let asked = false;
  const next = (from: number): void => {
    const who = nextEntrant(scores, candidates, from, today);
    if (who === null) {
      finishNaming(asked);
      return;
    }
    const taken = topToday(scores, today, scores.length).map((s) => s.name);
    const c = candidates[who.index];
    const b = balloons[who.index];
    if (c === undefined || b === undefined) return;
    asked = true;
    naming.ask({
      title: `${balloons.length > 1 ? `Player ${who.index + 1}: ` : ''}#${candidatePlace(scores, c, today)} today. Your name?`,
      nicknames: pickNicknames(taken),
      onDone: (name) => {
        const entry: Score = { id: createScoreId(), name, score: b.score, gates: b.cleanGates, speed, day: today, at: Date.now() };
        scores = recordScore(scoreStore, scores, entry);
        fresh.add(entry.id);
        next(who.index + 1);
      },
    });
  };
  next(0);
}

function finishNaming(shown: boolean): void {
  namingDone = true;
  if (!shown) return;
  button.reset();
  hold = INITIAL_HOLD;
  startPending = false;
  state = { ...state, idle: 0 };
  canvas.focus({ preventScroll: true });
}

const menu = createOptionsMenu({
  items: [
    {
      text: () => playersLabel(players),
      activate: () => {
        players = nextPlayers(players);
        button.setPlayers(players);
        switchHeld = [false, false];
        state = createState(nextSeed, players);
      },
    },
    { text: () => speedLabel(options), activate: () => change(nextSpeed(options)) },
    { text: () => controlLabel(options), activate: () => change(nextControl(options)) },
    { text: () => contrastLabel(options), activate: () => change(toggleContrast(options)) },
    { text: () => motionLabel(options), activate: () => change(toggleReducedMotion(options)) },
    { text: () => soundLabel(options), activate: () => change(toggleSound(options)) },
  ],
  onScan: () => sound.play('focus'),
  blocked: () => naming.isOpen(),
  onOpen: () => {
    button.takePressed();
  },
  onClose: () => {
    button.reset();
    hold = INITIAL_HOLD;
    startPending = false;
    canvas.focus({ preventScroll: true });
    if (state.phase === 'playing') resume = RESUME_SECONDS;
  },
});

function bestToday(): number {
  return topToday(scores, localDay(Date.now()), 1)[0]?.score ?? 0;
}

function resize(): void {
  dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const lay = layout(width, height);
  menu.place(lay.portrait, lay.panelH);
}
resize();
window.addEventListener('resize', resize);

function heldNow(): boolean[] {
  return options.control === 'switch' ? switchHeld.slice(0, players) : button.held();
}

function advance(): void {
  const prev = state;
  const raw = button.takePressCounts();
  let pressed = raw.some((n) => n > 0);
  if (state.phase === 'title') {
    pressed = startPending;
    startPending = false;
    raw.fill(0);
  }
  if (state.phase === 'playing') switchHeld = switchHeld.map((h, i) => nextSwitchHeld(h, raw[i] ?? 0));
  else switchHeld = [false, false];
  const held = heldNow();
  state = step({ ...state, nextSeed }, { held, pressed: state.balloons.map((_, i) => i === 0 && pressed) }, STEP_SECONDS);
  if (state.phase === 'ready' && prev.phase !== 'ready') nextSeed = pickSeed();
  for (const id of soundEvents(prev, state)) sound.play(id);
  if (state.phase === 'ready' && prev.phase !== 'ready') {
    roundSpeed = options.speed;
    namingDone = false;
    fresh = new Set();
  } else if (prev.phase === 'ready' || prev.phase === 'playing') roundSpeed = lowestSpeed(roundSpeed, options.speed);
  if (state.phase === 'over' && !namingDone && restartReady(state.t, state.idle)) askNames();
}

function frame(now: number): void {
  const dt = (now - last) / 1000;
  last = now;
  button.poll();
  if (menu.isOpen()) {
    if (button.takePressed()) menu.press();
    accumulator = 0;
  } else if (naming.isOpen()) {
    if (button.takePressed()) naming.press();
    accumulator = 0;
  } else if (resume > 0) {
    resume = Math.max(0, resume - dt);
    accumulator = 0;
    button.takePressed();
  } else {
    if (state.phase === 'title') {
      const r = updateHold(hold, button.isHeld(), Math.min(dt, MAX_HOLD_DT), button.takePressed());
      hold = r.state;
      if (r.action === 'start') startPending = true;
      if (r.action === 'menu') {
        startPending = false;
        menu.open(true);
      }
    } else {
      hold = INITIAL_HOLD;
      startPending = false;
    }
    accumulator = Math.min(accumulator + dt * options.speed, STEP_SECONDS * MAX_STEPS_PER_FRAME);
    while (accumulator >= STEP_SECONDS && !menu.isOpen() && !naming.isOpen()) {
      accumulator -= STEP_SECONDS;
      advance();
    }
  }
  render(ctx, state, width, height, heldNow(), {
    dpr, touch, time: now / 1000, best: bestToday(), board: topToday(scores, localDay(Date.now())), fresh, theme: themeFor(options.contrast), reducedMotion: options.reducedMotion,
    getReady: resume > 0, control: options.control, naming: naming.isOpen(),
  });
  frameId = requestAnimationFrame(frame);
}
frameId = requestAnimationFrame(frame);

function dispose(): void {
  cancelAnimationFrame(frameId);
  button.dispose();
  menu.dispose();
  naming.dispose();
  for (const type of ['keydown', 'pointerdown', 'pointerup']) window.removeEventListener(type, unlock, true);
  window.removeEventListener('resize', resize);
}

if (import.meta.hot) {
  import.meta.hot.dispose(dispose);
}
