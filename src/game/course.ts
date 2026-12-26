// SPDX-License-Identifier: Apache-2.0
import {
  CLOUD_CLEARANCE, CLOUD_MIN_B, COURSE_LENGTH, EXTRA_CLOUD_CHANCE, FIELD_H, FIRST_GATE_X, GAP_END, GAP_START,
  GATE_SPACING, GATE_WIDTH, LEVELS, LEVEL_SECONDS, MARGIN, OVERTIME_ACCEL, OVERTIME_GAP_END, OVERTIME_GAP_SECONDS,
  REACH_FACTOR, ROUND_SECONDS, SPEED_END, SPEED_START, START_X, START_Y, TOTAL_LENGTH, VMAX,
} from './config';
import { mulberry32, type Rng } from './rng';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Horizontal centre and bottom of a cloud, in world units. */
export interface Cloud {
  readonly cx: number;
  readonly b: number;
}

export interface Gate {
  readonly x: number;
  readonly center: number;
  readonly half: number;
  /** Rises from the ground, below the gap. */
  readonly building: Rect;
  /** Floats above the gap. */
  readonly cloud: Cloud;
}

export interface Star {
  readonly x: number;
  readonly y: number;
}

export interface Course {
  readonly seed: number;
  readonly gates: readonly Gate[];
  readonly stars: readonly Star[];
  /** Clouds of the gates followed by the clouds up in the sky. */
  readonly clouds: readonly Cloud[];
  /** Only the clouds up in the sky (they belong to no gate). */
  readonly extraClouds: readonly Cloud[];
}

const STAR_CHANCE = 0.5;
const STAR_JITTER = 6;
const STAR_EDGE = MARGIN + 2;

/** World x of the balloon after t seconds of a round. */
export function xAt(t: number): number {
  return START_X + SPEED_START * t + (SPEED_END - SPEED_START) * t * t / (2 * ROUND_SECONDS);
}

/** Level (1-based) in which the balloon reaches world x. */
export function levelOfX(x: number): number {
  for (let l = 1; l < LEVELS; l++) if (x < xAt(l * LEVEL_SECONDS)) return l;
  return LEVELS;
}

/** Largest centre change allowed between two consecutive gates at progress p. */
export function reachOf(p: number): number {
  return REACH_FACTOR * VMAX * GATE_SPACING / (SPEED_START + (SPEED_END - SPEED_START) * p);
}

function makeGate(x: number, c: number, half: number, d: number, rng: Rng): Gate {
  const lo = Math.max(MARGIN + half, c - d);
  const hi = Math.min(FIELD_H - MARGIN - half, c + d);
  const center = lo + (hi - lo) * rng();
  return {
    x,
    center,
    half,
    building: { x, y: center + half, w: GATE_WIDTH, h: FIELD_H - (center + half) },
    cloud: { cx: x + GATE_WIDTH / 2, b: center - half },
  };
}

function makeStar(a: Gate, b: Gate, rng: Rng): Star | null {
  if (rng() >= STAR_CHANCE) return null;
  const y = (a.center + b.center) / 2 + (rng() * 2 - 1) * STAR_JITTER;
  return {
    x: (a.x + GATE_WIDTH + b.x) / 2,
    y: Math.min(FIELD_H - STAR_EDGE, Math.max(STAR_EDGE, y)),
  };
}

function makeCloud(a: Gate, b: Gate, chance: number, rng: Rng): Cloud | null {
  if (rng() >= chance) return null;
  const up = Math.min(a.center - a.half, b.center - b.half) - CLOUD_CLEARANCE;
  if (up < CLOUD_MIN_B) return null;
  return {
    cx: a.x + GATE_WIDTH + (GATE_SPACING - GATE_WIDTH) / 2,
    b: CLOUD_MIN_B + (up - CLOUD_MIN_B) * rng(),
  };
}

/** Builds the gates and stars of a whole round, overtime included; pure and deterministic. */
export function generateCourse(seed: number): Course {
  const rng = mulberry32(seed);
  const gates: Gate[] = [];
  let c = START_Y;
  for (let x = FIRST_GATE_X; x < COURSE_LENGTH; x += GATE_SPACING) {
    const p = x / COURSE_LENGTH;
    const half = (GAP_START + (GAP_END - GAP_START) * p) / 2;
    const g = makeGate(x, c, half, reachOf(p), rng);
    gates.push(g);
    c = g.center;
  }
  const stars: Star[] = [];
  for (let i = 0; i + 1 < gates.length; i++) {
    const s = makeStar(gates[i] as Gate, gates[i + 1] as Gate, rng);
    if (s !== null) stars.push(s);
  }
  const extraClouds: Cloud[] = [];
  for (let i = 0; i + 1 < gates.length; i++) {
    const a = gates[i] as Gate;
    const cl = makeCloud(a, gates[i + 1] as Gate, EXTRA_CLOUD_CHANCE[levelOfX(a.x) - 1] as number, rng);
    if (cl !== null) extraClouds.push(cl);
  }

  // Overtime tail: its own generator keeps everything above untouched.
  const rng2 = mulberry32((seed ^ 0x5bd1e995) >>> 0);
  const oldCount = gates.length;
  const x45 = xAt(ROUND_SECONDS);
  for (let x = FIRST_GATE_X + oldCount * GATE_SPACING; x < TOTAL_LENGTH; x += GATE_SPACING) {
    const s = (-SPEED_END + Math.sqrt(SPEED_END ** 2 + 2 * OVERTIME_ACCEL * (x - x45))) / OVERTIME_ACCEL;
    const v = SPEED_END + OVERTIME_ACCEL * s;
    const gap = GAP_END + (OVERTIME_GAP_END - GAP_END) * Math.min(1, s / OVERTIME_GAP_SECONDS);
    const g = makeGate(x, c, gap / 2, REACH_FACTOR * VMAX * GATE_SPACING / v, rng2);
    gates.push(g);
    c = g.center;
  }
  const chance3 = EXTRA_CLOUD_CHANCE[LEVELS - 1] as number;
  for (let i = oldCount - 1; i + 1 < gates.length; i++) {
    const a = gates[i] as Gate;
    const b = gates[i + 1] as Gate;
    const s = makeStar(a, b, rng2);
    if (s !== null) stars.push(s);
    const cl = makeCloud(a, b, chance3, rng2);
    if (cl !== null) extraClouds.push(cl);
  }
  return { seed, gates, stars, clouds: [...gates.map((g) => g.cloud), ...extraClouds], extraClouds };
}
