// SPDX-License-Identifier: Apache-2.0
import { START_X, START_Y } from './config';
import { generateCourse, type Course } from './course';

export type Phase = 'title' | 'ready' | 'playing' | 'over';

export interface Balloon {
  readonly y: number;
  readonly vy: number;
  readonly score: number;
  readonly mult: number;
  readonly streak: number;
  readonly invuln: number;
  /** Gates passed without a hit. */
  readonly cleanGates: number;
  /** Index of the first gate not yet passed. */
  readonly nextGate: number;
  readonly hitGates: readonly boolean[];
  readonly starsTaken: readonly boolean[];
}

export interface GameState {
  readonly phase: Phase;
  /** Seconds spent in the current phase. */
  readonly t: number;
  /** Seconds since the last key press (used in `over`). */
  readonly idle: number;
  /** World x of the balloons. */
  readonly x: number;
  readonly course: Course;
  /** Seed of the next round; chosen by the caller. */
  readonly nextSeed: number;
  readonly balloons: readonly Balloon[];
}

export interface StepInput {
  readonly held: readonly boolean[];
  readonly pressed: readonly boolean[];
}

export function createBalloon(course: Course): Balloon {
  return {
    y: START_Y,
    vy: 0,
    score: 0,
    mult: 1,
    streak: 0,
    invuln: 0,
    cleanGates: 0,
    nextGate: 0,
    hitGates: course.gates.map(() => false),
    starsTaken: course.stars.map(() => false),
  };
}

export function createState(seed: number, players = 1): GameState {
  const course = generateCourse(seed);
  return {
    phase: 'title',
    t: 0,
    idle: 0,
    x: START_X,
    course,
    nextSeed: seed,
    balloons: Array.from({ length: players }, () => createBalloon(course)),
  };
}
