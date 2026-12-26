// SPDX-License-Identifier: Apache-2.0
import { soundEvents } from './audio/events';
import { boothEvent, menuAbandoned, nextMenuIdle, resetsOptions } from './booth';
import { advanceDemo, createDemo, demoBoardKind, stopDemo, waitSeconds, type Demo } from './demo';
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
import { BOARD_TITLES } from './render/leaderboard';
import { render } from './render/render';
import { themeFor } from './render/theme';
import { SOAK_SPEED, createFrameMeter } from './soak';
import { createNameDialog } from './ui/nameDialog';
import { createOptionsMenu } from './ui/optionsMenu';
import { createSoakPanel } from './ui/soakPanel';
import { candidatePlace, nextEntrant, topAllTime, topToday } from './scores/board';
import { pickNicknames } from './scores/nicknames';
import { createScoreId, localDay, lowestSpeed, type Score } from './scores/score';
import { SCORES_KEY, createArchive } from './scores/store';
import { restartReady } from './game/step';

const STEP_SECONDS = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;
const RESUME_SECONDS = 1;
const MAX_HOLD_DT = 0.25;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const button = createButton(canvas);
const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const params = new URLSearchParams(location.search);
const booth = params.get('booth') === '1';
/** `?soak=1`: demos back to back, 20 times faster, mute, nothing written to the archive. */
const soak = params.get('soak') === '1';
const simSpeed = soak ? SOAK_SPEED : 1;
const soakPanel = soak ? createSoakPanel() : null;
const frameMeter = createFrameMeter(60);
let gamesPlayed = 0;
const seedParam = params.get('seed');
const fixedSeed = seedParam !== null && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : null;
const pickSeed = (): number => fixedSeed ?? Math.floor(Math.random() * 0x100000000);

const storage = browserStorage();
/** Booth mode starts from the system values and never reads or writes the options of the browser. */
let options: Options = booth || soak ? initialOptions(systemPreferences()) : loadOptions(storage, initialOptions(systemPreferences()));
const sound = createSound();
sound.setOn(options.sound && !soak);
const unlock = (): void => sound.unlock();
for (const type of ['keydown', 'pointerdown', 'pointerup']) window.addEventListener(type, unlock, true);
function change(next: Options): void {
  sound.setOn(next.sound);
  if (next.control !== options.control) switchHeld = [false, false];
  options = next;
  if (!booth && !soak) saveOptions(storage, options);
}

let players: Players = 1;
let nextSeed = pickSeed();
let state: GameState = createState(nextSeed, players);
const scoreStore = soak ? null : storage;
const archive = createArchive(scoreStore);
let scores: Score[] = archive.read();
const onStorage = (e: StorageEvent): void => {
  if (e.key === null || e.key === SCORES_KEY) scores = archive.read();
};
window.addEventListener('storage', onStorage);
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
let demo: Demo = createDemo();
let demoHeld = false;
/** Seconds the open menu has gone without input (booth mode). */
let menuIdle = 0;
let menuActive = false;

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
    const taken = topToday(scores, today).map((s) => s.name);
    const c = candidates[who.index];
    const b = balloons[who.index];
    if (c === undefined || b === undefined) return;
    asked = true;
    naming.ask({
      title: `${balloons.length > 1 ? `Player ${who.index + 1}: ` : ''}#${candidatePlace(scores, c, today)} today. Your name?`,
      nicknames: pickNicknames(taken),
      onDone: (name) => {
        const entry: Score = { id: createScoreId(), name, score: b.score, gates: b.cleanGates, speed, day: today, at: Date.now() };
        scores = archive.add(entry);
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
  onActivity: () => {
    menuActive = true;
  },
  onOpen: () => {
    button.takePressed();
    menuIdle = 0;
    menuActive = false;
    if (demo.stage !== 'idle') state = createState(nextSeed, players);
    demo = stopDemo();
  },
  onClose: () => {
    button.reset();
    hold = INITIAL_HOLD;
    startPending = false;
    canvas.focus({ preventScroll: true });
    if (state.phase === 'playing') resume = RESUME_SECONDS;
  },
});

/** Booth: options back to the system values, one player, title. */
function resetBooth(): void {
  options = initialOptions(systemPreferences());
  sound.setOn(options.sound);
  players = 1;
  button.setPlayers(1);
  switchHeld = [false, false];
  state = createState(nextSeed, 1);
  hold = INITIAL_HOLD;
  startPending = false;
  resume = 0;
  menu.refresh();
}

function bestToday(): number {
  return topToday(scores, localDay(Date.now()), 1)[0]?.score ?? 0;
}

function demoBoard(): { readonly title: string; readonly rows: readonly Score[] } | null {
  if (demo.stage !== 'board' || demo.board === null) return null;
  return demo.board === 'today'
    ? { title: BOARD_TITLES.today, rows: topToday(scores, localDay(Date.now())) }
    : { title: BOARD_TITLES.all, rows: topAllTime(scores) };
}

const noContextMenu = (e: Event): void => e.preventDefault();
if (booth) window.addEventListener('contextmenu', noContextMenu);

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
  if (demo.stage === 'round') return [demoHeld];
  return options.control === 'switch' ? switchHeld.slice(0, players) : button.held();
}

function advance(): void {
  const raw = button.takePressCounts();
  const real = waitSeconds(STEP_SECONDS, options.speed);
  const frameDemo = advanceDemo(demo, state, { down: raw.some((n) => n > 0) || button.isHeld() || startPending }, real, {
    seed: nextSeed, players, board: soak ? null : demoBoardKind(scores, localDay(Date.now())), idleSeconds: soak ? 0 : undefined,
  });
  demo = frameDemo.demo;
  if (frameDemo.started) {
    if (resetsOptions(booth, 'demo-start')) resetBooth();
    nextSeed = pickSeed();
    state = frameDemo.state;
    return;
  }
  if (frameDemo.ended !== null) {
    if (frameDemo.ended === 'finished') gamesPlayed += 1;
    nextSeed = pickSeed();
    state = frameDemo.state;
    hold = INITIAL_HOLD;
    startPending = false;
    return;
  }
  if (demo.stage === 'round') {
    demoHeld = frameDemo.held[0] === true;
    state = step({ ...state, nextSeed }, { held: frameDemo.held, pressed: [false] }, STEP_SECONDS);
    return;
  }
  if (demo.stage === 'board') {
    state = frameDemo.state;
    return;
  }
  if (demo.locked) raw.fill(0);
  const prev = state;
  let pressed = raw.some((n) => n > 0);
  if (state.phase === 'title') {
    pressed = startPending;
    startPending = false;
    raw.fill(0);
  }
  if (state.phase === 'playing') switchHeld = switchHeld.map((h, i) => nextSwitchHeld(h, raw[i] ?? 0));
  else switchHeld = [false, false];
  const held = heldNow();
  state = step({ ...state, nextSeed }, { held, pressed: state.balloons.map((_, i) => i === 0 && pressed) }, state.phase === 'over' ? real : STEP_SECONDS);
  if (state.phase === 'ready' && prev.phase !== 'ready') nextSeed = pickSeed();
  for (const id of soundEvents(prev, state)) sound.play(id);
  if (state.phase === 'ready' && prev.phase !== 'ready') {
    roundSpeed = options.speed;
    namingDone = false;
    fresh = new Set();
  } else if (prev.phase === 'ready' || prev.phase === 'playing') roundSpeed = lowestSpeed(roundSpeed, options.speed);
  if (state.phase === 'over' && !namingDone && restartReady(state.t, state.idle)) askNames();
  const event = boothEvent(prev.phase, state.phase);
  if (event !== null && resetsOptions(booth, event)) resetBooth();
}

function frame(now: number): void {
  const workStart = performance.now();
  const dt = (now - last) / 1000;
  last = now;
  button.poll();
  if (menu.isOpen()) {
    const active = button.takePressed();
    if (active) menu.press();
    accumulator = 0;
    if (booth) {
      menuIdle = nextMenuIdle(menuIdle, dt, active || menuActive);
      menuActive = false;
      if (menuAbandoned(menuIdle)) {
        menu.close();
        demo = createDemo();
        if (resetsOptions(booth, 'menu-abandoned')) resetBooth();
      }
    }
  } else if (naming.isOpen()) {
    if (button.takePressed()) naming.press();
    accumulator = 0;
  } else if (resume > 0) {
    resume = Math.max(0, resume - dt);
    accumulator = 0;
    button.takePressed();
  } else {
    if (demo.locked) {
      button.takePressed();
      hold = INITIAL_HOLD;
      startPending = false;
    } else if (state.phase === 'title') {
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
    accumulator = Math.min(accumulator + dt * options.speed * simSpeed, STEP_SECONDS * MAX_STEPS_PER_FRAME * simSpeed);
    while (accumulator >= STEP_SECONDS && !menu.isOpen() && !naming.isOpen()) {
      accumulator -= STEP_SECONDS;
      advance();
    }
  }
  render(ctx, state, width, height, heldNow(), {
    dpr, touch, time: now / 1000, best: bestToday(), board: topToday(scores, localDay(Date.now())), fresh, theme: themeFor(options.contrast), reducedMotion: options.reducedMotion,
    getReady: resume > 0, control: options.control, naming: naming.isOpen(), demo: demo.stage === 'round', demoBoard: demoBoard(),
  });
  frameMeter.add(performance.now() - workStart);
  soakPanel?.update({ games: gamesPlayed, frameMillis: frameMeter.average() });
  frameId = requestAnimationFrame(frame);
}
frameId = requestAnimationFrame(frame);

function dispose(): void {
  cancelAnimationFrame(frameId);
  button.dispose();
  menu.dispose();
  naming.dispose();
  soakPanel?.dispose();
  for (const type of ['keydown', 'pointerdown', 'pointerup']) window.removeEventListener(type, unlock, true);
  window.removeEventListener('resize', resize);
  window.removeEventListener('storage', onStorage);
  window.removeEventListener('contextmenu', noContextMenu);
}

if (import.meta.hot) {
  import.meta.hot.dispose(dispose);
}
