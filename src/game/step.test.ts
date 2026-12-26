// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  BALLOON_R, CLOUD_HALF_W, FIELD_H, GATE_POINTS, GATE_WIDTH, INVULNERABLE_SECONDS, OVER_LOCK_SECONDS, OVER_QUIET_SECONDS, OVER_TO_TITLE_SECONDS,
  MULT_MAX, OVERTIME_SECONDS, READY_SECONDS, ROUND_SECONDS, START_Y, STAR_POINTS,
} from './config';
import type { Cloud, Course, Gate } from './course';
import { createState, gateTally, winnerOf, type GameState, type StepInput } from './state';
import { cloudHit, restartReady, speedAt, step } from './step';

const DT = 1 / 60;
const NONE: StepInput = { held: [false], pressed: [false] };
const HOLD: StepInput = { held: [true], pressed: [false] };
const PRESS: StepInput = { held: [true], pressed: [true] };

function run(state: GameState, input: StepInput, seconds: number): GameState {
  let s = state;
  for (let i = 0; i < Math.round(seconds / DT); i++) s = step(s, input, DT);
  return s;
}

function playing(seed = 1): GameState {
  return run(step(createState(seed), PRESS, DT), NONE, READY_SECONDS);
}

function gateAt(x: number, center: number, half: number): Gate {
  return {
    x, center, half,
    building: { x, y: center + half, w: GATE_WIDTH, h: FIELD_H - center - half },
    cloud: { cx: x + GATE_WIDTH / 2, b: center - half },
  };
}

function withCourse(s: GameState, gates: Gate[], stars: Course['stars'] = []): GameState {
  const course = { seed: 0, gates, stars, clouds: gates.map((g) => g.cloud), extraClouds: [] as Cloud[] };
  return {
    ...s,
    course,
    balloons: s.balloons.map((b) => ({ ...b, hitGates: gates.map(() => false), hitClouds: [], starsTaken: stars.map(() => false) })),
  };
}

describe('step', () => {
  it('is deterministic', () => {
    expect(run(playing(5), HOLD, 3)).toEqual(run(playing(5), HOLD, 3));
  });
  it('rises while held and sinks when released', () => {
    const s = playing();
    expect(run(s, HOLD, 0.3).balloons[0]?.y).toBeLessThan(START_Y);
    expect(run(s, NONE, 0.3).balloons[0]?.y).toBeGreaterThan(START_Y);
  });
  it('stops at the borders without a hit', () => {
    const top = run(withCourse(playing(), []), HOLD, 3).balloons[0];
    expect(top?.y).toBe(BALLOON_R);
    expect(top?.vy).toBe(0);
    const bottom = run(withCourse(playing(), []), NONE, 3).balloons[0];
    expect(bottom?.y).toBe(FIELD_H - BALLOON_R);
    expect(bottom?.invuln).toBe(0);
  });
  it('ends the round after 45 seconds', () => {
    const s = playing();
    expect(run(s, NONE, ROUND_SECONDS - 0.1).phase).toBe('playing');
    expect(run(s, NONE, ROUND_SECONDS + 0.05).phase).toBe('over');
  });
  it('a hit resets multiplier and streak and gives invulnerability; a hit gate scores nothing', () => {
    let s = withCourse(playing(), [gateAt(40, 20, 7)]);
    s = { ...s, balloons: s.balloons.map((b) => ({ ...b, mult: 3, streak: 7, y: 70 })) };
    s = run(s, NONE, 0.5);
    const b = s.balloons[0];
    expect(b?.mult).toBe(1);
    expect(b?.streak).toBe(0);
    expect(b?.invuln).toBeGreaterThan(0);
    expect(b?.invuln).toBeLessThanOrEqual(INVULNERABLE_SECONDS);
    expect(b?.hitGates[0]).toBe(true);
    s = run(s, NONE, 1);
    expect(s.balloons[0]?.nextGate).toBe(1);
    expect(s.balloons[0]?.score).toBe(0);
  });
  it('a clean gate scores and the multiplier grows every 3 gates up to 5', () => {
    const gates = Array.from({ length: 20 }, (_, i) => gateAt(40 + i * 40, 45, 20));
    let s = withCourse(playing(), gates);
    const mults: number[] = [];
    for (let i = 0; i < 2000 && s.balloons[0]!.nextGate < 20; i++) {
      const before = s.balloons[0]!.nextGate;
      const held = s.balloons[0]!.y > 45;
      s = step(s, { held: [held], pressed: [false] }, DT);
      if (s.balloons[0]!.nextGate > before) mults.push(s.balloons[0]!.mult);
    }
    expect(mults.slice(0, 7)).toEqual([1, 1, 2, 2, 2, 3, 3]);
    expect(Math.max(...mults)).toBe(5);
    expect(s.balloons[0]!.cleanGates).toBe(20);
    expect(s.balloons[0]!.score).toBeGreaterThanOrEqual(GATE_POINTS * 20);
  });
  it('takes a star only once', () => {
    let s = withCourse(playing(), [], [{ x: 33, y: START_Y }]);
    s = run(s, NONE, 0.2);
    expect(s.balloons[0]?.score).toBe(STAR_POINTS);
    s = { ...s, balloons: s.balloons.map((b) => ({ ...b, y: START_Y, vy: 0 })), x: 30 };
    s = step(s, NONE, DT);
    expect(s.balloons[0]?.score).toBe(STAR_POINTS);
  });
});

describe('cloudHit', () => {
  const cloud = { cx: 100, b: 40 };
  it('hits the rectangle and the top circle, and misses just outside', () => {
    expect(cloudHit(cloud, 100, 40 + 4 - 0.1)).toBe(true);
    expect(cloudHit(cloud, 100, 40 + 4 + 0.1)).toBe(false);
    expect(cloudHit(cloud, 100 - 11 - 4 + 0.1, 37)).toBe(true);
    expect(cloudHit(cloud, 100 + 11 + 4 + 0.1, 37)).toBe(false);
    expect(cloudHit(cloud, 100.5, 31.5 - 10.5 + 0.1)).toBe(true);
    expect(cloudHit(cloud, 100.5, 31.5 - 10.5 - 0.1)).toBe(false);
  });
});

describe('clouds in the step', () => {
  it('passing over a gate cloud without a hit scores the gate', () => {
    let s = withCourse(playing(), [gateAt(60, 60, 8)]);
    s = { ...s, balloons: s.balloons.map((b) => ({ ...b, y: 4 })) };
    for (let i = 0; i < 600 && s.balloons[0]!.nextGate < 1; i++) {
      s = step(s, { held: [true], pressed: [false] }, DT);
      s = { ...s, balloons: s.balloons.map((b) => ({ ...b, y: 4, vy: 0 })) };
    }
    const b = s.balloons[0]!;
    expect(b.hitGates[0]).toBe(false);
    expect(b.cleanGates).toBe(1);
    expect(b.score).toBe(GATE_POINTS);
  });
  it('a hit on the right edge of the gate cloud gives no gate points', () => {
    let s = withCourse(playing(), [gateAt(60, 60, 8)]);
    const edge = 60 + GATE_WIDTH / 2 + CLOUD_HALF_W;
    s = { ...s, x: 70, balloons: s.balloons.map((b) => ({ ...b, y: 60, vy: 0 })) };
    for (let i = 0; i < 600 && s.x < edge + 12; i++) {
      s = step(s, NONE, DT);
      s = { ...s, balloons: s.balloons.map((b) => ({ ...b, y: s.x > edge + 1 ? 47 : 60, vy: 0 })) };
    }
    const b = s.balloons[0]!;
    expect(b.hitGates[0]).toBe(true);
    expect(b.nextGate).toBe(1);
    expect(b.score).toBe(0);
  });
  it('a hit on a cloud up in the sky resets the streak without marking a gate', () => {
    let s = withCourse(playing(), [gateAt(300, 45, 20)]);
    s = { ...s, course: { ...s.course, extraClouds: [{ cx: 50, b: 50 }] }, balloons: s.balloons.map((b) => ({ ...b, mult: 3, streak: 7, hitClouds: [false] })) };
    s = run(s, NONE, 0.3);
    const b = s.balloons[0]!;
    expect(b.mult).toBe(1);
    expect(b.streak).toBe(0);
    expect(b.invuln).toBeGreaterThan(0);
    expect(b.hitGates.every((h) => !h)).toBe(true);
    expect(b.hitClouds[0]).toBe(true);
  });
});

describe('levels and gate count', () => {
  it('changes level at 15 and 30 seconds', () => {
    const s = playing();
    expect(s.level).toBe(1);
    expect(run(s, NONE, 14.9).level).toBe(1);
    expect(run(s, NONE, 15.05).level).toBe(2);
    expect(run(s, NONE, 29.9).level).toBe(2);
    expect(run(s, NONE, 30.05).level).toBe(3);
  });
  it('counts passed gates including hit ones, not those beyond the finish', () => {
    const over = run(withCourse(playing(7), [...playing(7).course.gates]), HOLD, ROUND_SECONDS + 0.05);
    const b = over.balloons[0]!;
    const { passed, clean } = gateTally(b);
    const expected = over.course.gates.filter((g) => g.cloud.cx + CLOUD_HALF_W + BALLOON_R < over.x).length;
    expect(passed).toBe(expected);
    expect(passed).toBeLessThan(over.course.gates.length);
    expect(clean).toBe(b.cleanGates);
    expect(clean).toBeLessThan(passed);
  });
});

describe('phases', () => {
  it('goes title -> ready -> playing', () => {
    let s = createState(1);
    expect(step(s, NONE, DT).phase).toBe('title');
    s = step(s, PRESS, DT);
    expect(s.phase).toBe('ready');
    s = run(s, HOLD, READY_SECONDS / 2);
    expect(s.balloons[0]?.y).toBe(START_Y);
    expect(run(s, NONE, READY_SECONDS).phase).toBe('playing');
  });
  it('locks keys in over, restarts with a new course, and returns to the title when idle', () => {
    const over = run(playing(), NONE, ROUND_SECONDS + 0.05);
    expect(over.phase).toBe('over');
    const locked = run(over, PRESS, OVER_LOCK_SECONDS / 2);
    expect(locked.phase).toBe('over');
    const afterLock = run(over, NONE, OVER_LOCK_SECONDS + 0.05);
    const again = step({ ...afterLock, nextSeed: 99 }, PRESS, DT);
    expect(again.phase).toBe('ready');
    expect(again.course.seed).toBe(99);
    expect(again.balloons[0]?.score).toBe(0);
    expect(run(over, NONE, OVER_TO_TITLE_SECONDS + 0.1).phase).toBe('title');
    expect(run(over, NONE, OVER_TO_TITLE_SECONDS - 1).phase).toBe('over');
  });
});

describe('score screen', () => {
  it('does not restart under frantic presses, restarts after a quiet pause', () => {
    const over = run(playing(), NONE, ROUND_SECONDS + 0.05);
    let s = over;
    for (let k = 0; k < 20; k++) {
      s = step(s, PRESS, DT);
      expect(s.phase).toBe('over');
      s = run(s, NONE, 0.2 - DT);
    }
    s = run(s, NONE, OVER_QUIET_SECONDS + 0.05);
    expect(step(s, PRESS, DT).phase).toBe('ready');
  });
});

describe('two players', () => {
  const H2: StepInput = { held: [true, false], pressed: [false, false] };
  const P2: StepInput = { held: [true, true], pressed: [true, false] };
  function playing2(seed = 1): GameState {
    return run(step(createState(seed, 2), P2, DT), { held: [false, false], pressed: [false, false] }, READY_SECONDS);
  }
  it('plays a deterministic round with independent balloons', () => {
    const a = run(playing2(4), H2, ROUND_SECONDS + 0.05);
    const b = run(playing2(4), H2, ROUND_SECONDS + 0.05);
    expect(a).toEqual(b);
    expect(a.phase).toBe('over');
    expect(a.balloons).toHaveLength(2);
    expect(a.balloons[0]).not.toEqual(a.balloons[1]);
    expect(a.balloons[0]?.y).not.toBe(a.balloons[1]?.y);
  });
  it('a hit of player 1 does not touch player 2', () => {
    let s = withCourse(playing2(), [gateAt(40, 45, 20)]);
    s = { ...s, balloons: s.balloons.map((b, i) => ({ ...b, mult: 3, streak: 7, y: i === 0 ? 80 : 45 })) };
    s = run(s, { held: [false, false], pressed: [false, false] }, 0.5);
    const [p1, p2] = s.balloons;
    expect(p1?.hitGates[0]).toBe(true);
    expect(p1?.mult).toBe(1);
    expect(p1?.invuln).toBeGreaterThan(0);
    expect(p2?.hitGates[0]).toBe(false);
    expect(p2?.mult).toBe(3);
    expect(p2?.streak).toBe(7);
    expect(p2?.invuln).toBe(0);
  });
  it('each balloon takes the stars on its own', () => {
    let s = withCourse(playing2(), [], [{ x: 33, y: START_Y }]);
    s = { ...s, balloons: s.balloons.map((b, i) => ({ ...b, y: i === 0 ? START_Y : 10 })) };
    s = run(s, { held: [false, true], pressed: [false, false] }, 0.2);
    expect(s.balloons[0]?.score).toBe(STAR_POINTS);
    expect(s.balloons[1]?.score).toBe(0);
    expect(s.balloons[1]?.starsTaken[0]).toBe(false);
  });
  it('picks the winner or a draw', () => {
    const [a, b] = playing2().balloons as [GameState['balloons'][number], GameState['balloons'][number]];
    expect(winnerOf([{ ...a, score: 30 }, { ...b, score: 20 }])).toBe(0);
    expect(winnerOf([{ ...a, score: 10 }, { ...b, score: 20 }])).toBe(1);
    expect(winnerOf([{ ...a, score: 20 }, { ...b, score: 20 }])).toBeNull();
    expect(winnerOf([{ ...a, score: 0 }])).toBe(0);
  });
});

describe('restartReady', () => {
  it('needs the lock over and a quiet moment since the last press', () => {
    expect(restartReady(1.9, 1)).toBe(false);
    expect(restartReady(2, 0.5)).toBe(false);
    expect(restartReady(2, 0.6)).toBe(true);
  });
});

describe('overtime', () => {
  const overtime = (mults: number[]): GameState => {
    const s = withCourse(createState(1, mults.length), []);
    return {
      ...s, phase: 'playing', t: ROUND_SECONDS + 0.5, level: 3,
      balloons: s.balloons.map((b, i) => ({ ...b, mult: mults[i] as number, score: 100 + i })),
    };
  };
  const blocker = (s: GameState): GameState => withCourse(s, [gateAt(s.x - 5, 10, 3)]);

  it('speeds up after ROUND_SECONDS', () => {
    expect(speedAt(45)).toBe(45);
    expect(speedAt(55)).toBe(65);
  });
  it('keeps playing at x5 and ends at x4', () => {
    const a = step({ ...overtime([MULT_MAX]), t: ROUND_SECONDS - DT / 2 }, NONE, DT);
    expect(a.phase).toBe('playing');
    expect(a.level).toBe(3);
    expect(a.t).toBeGreaterThanOrEqual(ROUND_SECONDS);
    const b = step({ ...overtime([4]), t: ROUND_SECONDS - DT / 2 }, NONE, DT);
    expect(b.phase).toBe('over');
  });
  it('ends on a hit and keeps the score', () => {
    const s = step(blocker(overtime([MULT_MAX])), NONE, DT);
    expect(s.phase).toBe('over');
    expect(s.balloons[0]?.score).toBe(100);
  });
  it('ends at the overtime limit without hits', () => {
    const s = run(overtime([MULT_MAX]), NONE, OVERTIME_SECONDS - 0.5 - 0.1);
    expect(s.phase).toBe('playing');
    expect(run(s, NONE, 0.2).phase).toBe('over');
  });
  it('lands the player under x5 while the other keeps flying', () => {
    let s = step(overtime([MULT_MAX, 4]), NONE, DT);
    expect(s.phase).toBe('playing');
    expect(s.balloons[1]?.landed).toBe(true);
    expect(s.balloons[0]?.landed).toBe(false);
    const y = s.balloons[1]?.y;
    s = run(s, { held: [false, false], pressed: [false, false] }, 1);
    expect(s.balloons[1]?.y).toBe(y);
    expect(s.balloons[1]?.score).toBe(101);
    expect(s.phase).toBe('playing');
    s = step(blocker(s), { held: [false, false], pressed: [false, false] }, DT);
    expect(s.phase).toBe('over');
  });
});
