// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { MENU_IDLE_SECONDS, boothEvent, menuAbandoned, nextMenuIdle, resetsOptions } from './booth';
import {
  DEMO_BOARD_SECONDS, DEMO_IDLE_SECONDS, advanceDemo, waitSeconds, createDemo, demoBoardKind, type Demo, type DemoSetup,
} from './demo';
import { createState, type GameState } from './game/state';
import { step } from './game/step';
import type { Score } from './scores/score';

const DT = 1 / 60;
const setup: DemoSetup = { seed: 7, players: 1, board: 'today' };

interface Run {
  demo: Demo;
  state: GameState;
  events: string[];
}

/** One simulated step as the game loop does it. */
function tick(run: Run, down: boolean, s: DemoSetup = setup): void {
  const f = advanceDemo(run.demo, run.state, { down }, DT, s);
  run.demo = f.demo;
  run.state = f.state;
  if (f.started) run.events.push('started');
  if (f.ended !== null) run.events.push(f.ended);
  if (f.advance && f.demo.stage !== 'idle') run.state = step(run.state, { held: f.held, pressed: [false] }, DT);
}

function fresh(): Run {
  return { demo: createDemo(), state: createState(1, 1), events: [] };
}

function untilStage(run: Run, stage: string, s: DemoSetup = setup, limit = 60 * 200): void {
  for (let i = 0; i < limit && run.demo.stage !== stage; i++) tick(run, false, s);
  expect(run.demo.stage).toBe(stage);
}

const score = (day: string, n: number): Score => ({ id: `${day}${n}`, name: 'A', score: n, gates: 1, speed: 1, day, at: n });

describe('demo cycle', () => {
  it('does not start before 20 s on the title, and starts a one-player round after', () => {
    const run = fresh();
    for (let i = 0; i < DEMO_IDLE_SECONDS * 60 - 2; i++) tick(run, false);
    expect(run.demo.stage).toBe('idle');
    for (let i = 0; i < 4; i++) tick(run, false);
    expect(run.demo.stage).toBe('round');
    expect(run.state.balloons).toHaveLength(1);
    expect(run.events).toEqual(['started']);
  });

  it('idle time restarts with any press', () => {
    const run = fresh();
    for (let i = 0; i < 15 * 60; i++) tick(run, false);
    tick(run, true);
    for (let i = 0; i < 15 * 60; i++) tick(run, false);
    expect(run.demo.stage).toBe('idle');
  });

  it('plays a real round, shows the board 10 s, then back to the title, and starts again', () => {
    const run = fresh();
    run.state = createState(1, 2);
    const two: DemoSetup = { ...setup, players: 2 };
    untilStage(run, 'round', two);
    untilStage(run, 'board', two);
    expect(run.state.phase).toBe('over');
    expect(run.state.balloons[0]!.score).toBeGreaterThan(0);
    expect(run.demo.board).toBe('today');
    for (let i = 0; i < DEMO_BOARD_SECONDS * 60 - 2; i++) tick(run, false, two);
    expect(run.demo.stage).toBe('board');
    for (let i = 0; i < 4; i++) tick(run, false, two);
    expect(run.demo.stage).toBe('idle');
    expect(run.state.phase).toBe('title');
    expect(run.state.balloons).toHaveLength(2);
    expect(run.events).toEqual(['started', 'finished']);
    untilStage(run, 'round', two);
    expect(run.events).toEqual(['started', 'finished', 'started']);
  });

  it('with no leaderboard to show the round goes straight to the title', () => {
    const run = fresh();
    const none: DemoSetup = { ...setup, board: null };
    untilStage(run, 'round', none);
    for (let i = 0; i < 60 * 100 && run.demo.stage === 'round'; i++) tick(run, false, none);
    expect(run.demo.stage).toBe('idle');
    expect(run.events).toEqual(['started', 'finished']);
  });

  it('shows today, else all time, else nothing', () => {
    expect(demoBoardKind([], '2026-12-22')).toBeNull();
    expect(demoBoardKind([score('2026-12-21', 5)], '2026-12-22')).toBe('all');
    expect(demoBoardKind([score('2026-12-21', 5), score('2026-12-22', 3)], '2026-12-22')).toBe('today');
  });

  for (const moment of ['round', 'board'] as const) {
    it(`a press during the ${moment} returns to the title and does nothing until released`, () => {
      const run = fresh();
      untilStage(run, moment);
      for (let i = 0; i < 100 && moment === 'round'; i++) tick(run, false);
      tick(run, true);
      expect(run.events.at(-1)).toBe('pressed');
      expect(run.state.phase).toBe('title');
      expect(run.demo.locked).toBe(true);
      for (let i = 0; i < 120; i++) {
        const f = advanceDemo(run.demo, run.state, { down: true }, DT, setup);
        expect(f.demo.locked).toBe(true);
        expect(f.started).toBe(false);
      }
      tick(run, false);
      expect(run.demo.locked).toBe(false);
      expect(run.demo.stage).toBe('idle');
    });
  }

  it('a press on the title after the demo is locked too, and is free once released', () => {
    const run = fresh();
    untilStage(run, 'round');
    tick(run, true);
    expect(run.demo.locked).toBe(true);
    tick(run, false);
    tick(run, true);
    expect(run.demo.locked).toBe(false);
    expect(run.demo.idle).toBe(0);
  });
});

describe('waits in real seconds', () => {
  const real = waitSeconds(DT, 0.5);
  it('title, board and score screen take their seconds at half speed too', () => {
    expect(real * 30).toBeCloseTo(1);
    let run = fresh();
    let steps = 0;
    while (run.demo.stage === 'idle' && steps < 5000) {
      const f = advanceDemo(run.demo, run.state, { down: false }, real, setup);
      run = { ...run, demo: f.demo, state: f.state };
      steps++;
    }
    expect(steps).toBe(DEMO_IDLE_SECONDS * 30);
    let board: Demo = { ...createDemo(), stage: 'board', board: 'today' };
    steps = 0;
    while (board.stage === 'board' && steps < 5000) {
      board = advanceDemo(board, run.state, { down: false }, real, setup).demo;
      steps++;
    }
    expect(Math.abs(steps - DEMO_BOARD_SECONDS * 30)).toBeLessThanOrEqual(1);
    let over: GameState = { ...createState(1, 1), phase: 'over', t: 0, idle: 0 };
    steps = 0;
    while (over.phase === 'over' && steps < 5000) {
      over = step(over, { held: [false], pressed: [false] }, real);
      steps++;
    }
    expect(steps).toBe(20 * 30);
  });
  it('a press waiting at the last moment keeps the demo away', () => {
    const run = fresh();
    run.demo = { ...createDemo(), idle: DEMO_IDLE_SECONDS - DT / 2 };
    const f = advanceDemo(run.demo, run.state, { down: true }, DT, setup);
    expect(f.started).toBe(false);
    expect(f.demo.idle).toBe(0);
  });
});

describe('booth rules', () => {
  it('options reset only at the end of the score screen, at the demo start and when the menu is abandoned', () => {
    expect(resetsOptions(true, 'over-to-title')).toBe(true);
    expect(resetsOptions(true, 'demo-start')).toBe(true);
    expect(resetsOptions(true, 'menu-abandoned')).toBe(true);
    expect(resetsOptions(true, 'replay')).toBe(false);
    for (const e of ['over-to-title', 'demo-start', 'menu-abandoned', 'replay'] as const) expect(resetsOptions(false, e)).toBe(false);
  });

  it('classifies the steps of the game', () => {
    expect(boothEvent('over', 'title')).toBe('over-to-title');
    expect(boothEvent('over', 'ready')).toBe('replay');
    expect(boothEvent('title', 'ready')).toBeNull();
    expect(boothEvent('playing', 'over')).toBeNull();
    expect(boothEvent('over', 'over')).toBeNull();
  });

  it('an abandoned menu is caught after 30 s without input, and input starts the count again', () => {
    let idle = 0;
    for (let i = 0; i < 29 * 60; i++) idle = nextMenuIdle(idle, DT, false);
    expect(menuAbandoned(idle)).toBe(false);
    idle = nextMenuIdle(idle, DT, true);
    expect(idle).toBe(0);
    for (let i = 0; i < MENU_IDLE_SECONDS * 60 + 1; i++) idle = nextMenuIdle(idle, DT, false);
    expect(menuAbandoned(idle)).toBe(true);
  });
});

describe('demo cutoff', () => {
  it('moves to the board at 44.99999999999873 s', () => {
    const run = fresh();
    run.demo = { ...createDemo(), stage: 'round' };
    run.state = { ...createState(1, 1), phase: 'playing', t: 44.99999999999873 };
    tick(run, false);
    expect(run.demo.stage).toBe('board');
    expect(run.state.phase).toBe('over');
  });
});
