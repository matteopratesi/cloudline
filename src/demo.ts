// SPDX-License-Identifier: Apache-2.0
import { ROUND_SECONDS } from './game/config';
import { pilotHeld } from './game/pilot';
import { createState, type GameState } from './game/state';
import { EPS, step } from './game/step';
import { topAllTime, topToday } from './scores/board';
import type { Score } from './scores/score';

/** Seconds on the title, without input, before the demo starts. */
export const DEMO_IDLE_SECONDS = 20;
/** Seconds the leaderboard stays up after a demo round. */
export const DEMO_BOARD_SECONDS = 10;

export type DemoStage = 'idle' | 'round' | 'board';
export type DemoBoard = 'today' | 'all';

export interface Demo {
  readonly stage: DemoStage;
  /** Seconds on the title with no input. */
  readonly idle: number;
  /** Seconds the leaderboard has been up. */
  readonly boardT: number;
  readonly board: DemoBoard | null;
  /** A press cut the demo short: input is ignored until the button is released. */
  readonly locked: boolean;
}

export interface DemoInput {
  /** The button is down, or was pressed since the last step. */
  readonly down: boolean;
}

export interface DemoSetup {
  /** Seed of the next round. */
  readonly seed: number;
  /** Players of the real game, for the title that follows the demo. */
  readonly players: 1 | 2;
  /** What to show after the round; null shows nothing. */
  readonly board: DemoBoard | null;
  /** Seconds on the title before the demo starts. */
  readonly idleSeconds?: number;
}

export interface DemoFrame {
  readonly demo: Demo;
  readonly state: GameState;
  /** Held buttons for the step of a demo round. */
  readonly held: boolean[];
  /** The caller steps the game: true unless the leaderboard is up. */
  readonly advance: boolean;
  /** The demo has just started: the caller resets booth options. */
  readonly started: boolean;
  /** The demo has just ended, by press or by itself: `state` is a fresh title. */
  readonly ended: 'pressed' | 'finished' | null;
}

/** Real seconds one game step takes when the game runs at `speed` (1 = full speed). */
export const waitSeconds = (dt: number, speed: number): number => dt / speed;

export const createDemo = (): Demo => ({ stage: 'idle', idle: 0, boardT: 0, board: null, locked: false });

/** The demo stops (menu, Esc, Options): back to a plain title wait. */
export const stopDemo = (): Demo => createDemo();

/** Which leaderboard the demo shows: today's, or the all-time one if today's is empty, or none. */
export function demoBoardKind(scores: readonly Score[], today: string): DemoBoard | null {
  if (topToday(scores, today, 1).length > 0) return 'today';
  return topAllTime(scores, 1).length > 0 ? 'all' : null;
}

/**
 * Decides, before each step, who drives the game. After `DEMO_IDLE_SECONDS` on the title the
 * pilot plays a real round with one player; the leaderboard follows; then the title again.
 * Any press ends it at once and is ignored until released. Pure: the clock is `dt`.
 */
export function advanceDemo(demo: Demo, state: GameState, input: DemoInput, dt: number, setup: DemoSetup): DemoFrame {
  const title = (ended: 'pressed' | 'finished', locked: boolean): DemoFrame => ({
    demo: { ...createDemo(), locked }, state: createState(setup.seed, setup.players), held: [false], advance: true, started: false, ended,
  });
  let current = demo;
  if (current.locked) {
    if (input.down) return { demo: current, state, held: [false], advance: true, started: false, ended: null };
    current = { ...current, locked: false };
  }
  if (current.stage !== 'idle' && input.down) return title('pressed', true);
  if (current.stage === 'round') {
    // The demo never goes into overtime: a round still playing at ROUND_SECONDS is closed.
    if (state.phase === 'playing' && state.t >= ROUND_SECONDS - EPS) state = { ...state, phase: 'over', t: 0, idle: 0 };
    if (state.phase !== 'over') {
      return { demo: current, state, held: [state.phase === 'playing' && pilotHeld(state, 0)], advance: true, started: false, ended: null };
    }
    if (setup.board === null) return title('finished', false);
    return { demo: { ...current, stage: 'board', boardT: 0, board: setup.board }, state, held: [false], advance: false, started: false, ended: null };
  }
  if (current.stage === 'board') {
    const boardT = current.boardT + dt;
    if (boardT >= DEMO_BOARD_SECONDS) return title('finished', false);
    return { demo: { ...current, boardT }, state, held: [false], advance: false, started: false, ended: null };
  }
  const idle = state.phase === 'title' && !input.down ? current.idle + dt : 0;
  if (idle >= (setup.idleSeconds ?? DEMO_IDLE_SECONDS)) {
    const first = step(createState(setup.seed, 1), { held: [false], pressed: [true] }, dt);
    return { demo: { ...createDemo(), stage: 'round' }, state: first, held: [false], advance: false, started: true, ended: null };
  }
  return { demo: { ...current, idle }, state, held: [false], advance: true, started: false, ended: null };
}
