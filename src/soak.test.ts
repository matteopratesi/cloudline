// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { advanceDemo, createDemo, type Demo } from './demo';
import { START_X, START_Y } from './game/config';
import { pilotHeld } from './game/pilot';
import { createState, type GameState } from './game/state';
import { step } from './game/step';
import { SOAK_SPEED, createFrameMeter } from './soak';

const DT = 1 / 60;

function expectClean(s: GameState, label: string): void {
  expect(s.phase, label).toBe('ready');
  expect(s.t, label).toBeLessThanOrEqual(DT + 1e-9);
  expect(s.x, label).toBe(START_X);
  expect(s.balloons, label).toHaveLength(1);
  for (const b of s.balloons) {
    expect([b.y, b.vy, b.score, b.mult, b.streak, b.invuln, b.cleanGates, b.nextGate], label).toEqual([START_Y, 0, 0, 1, 0, 0, 0, 0]);
    expect(b.hitGates.some(Boolean) || b.hitClouds.some(Boolean) || b.starsTaken.some(Boolean), label).toBe(false);
  }
}

describe('endurance run', () => {
  it('runs 20 pilot rounds in a row, each starting from a clean state', () => {
    let demo: Demo = createDemo();
    let state: GameState = createState(1, 1);
    let finished = 0;
    let started = 0;
    let steps = 0;
    while (finished < 20 && steps < 60 * 60 * 40) {
      steps += 1;
      // Different seeds, a new one for every round.
      const f = advanceDemo(demo, state, { down: false }, DT, { seed: 1000 + finished * 7919, players: 1, board: null, idleSeconds: 0 });
      demo = f.demo;
      state = f.state;
      if (f.started) {
        expectClean(state, `round ${started + 1}`);
        started += 1;
      }
      if (f.ended === 'finished') {
        finished += 1;
        expect(state.phase).toBe('title');
        continue;
      }
      if (f.advance && demo.stage === 'round') state = step(state, { held: [pilotHeld(state, 0)], pressed: [false] }, DT);
    }
    expect(finished).toBe(20);
    expect(started).toBe(20);
  });

  it('runs 20 times faster and keeps a rolling frame average', () => {
    expect(SOAK_SPEED).toBe(20);
    const meter = createFrameMeter(3);
    expect(meter.average()).toBe(0);
    for (const v of [1, 2, 3, 10]) meter.add(v);
    expect(meter.average()).toBe(5);
    meter.add(Number.NaN);
    expect(meter.average()).toBe(5);
  });
});
