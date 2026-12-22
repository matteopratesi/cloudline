// SPDX-License-Identifier: Apache-2.0
import {
  CLOUD_CLEARANCE, CLOUD_MIN_B, COURSE_LENGTH, EXTRA_CLOUD_CHANCE, FIELD_H, FIRST_GATE_X, GAP_END, GAP_START,
  GATE_SPACING, GATE_WIDTH, LEVELS, LEVEL_SECONDS, MARGIN, REACH_FACTOR, ROUND_SECONDS, SPEED_END, SPEED_START,
  START_X, START_Y, VMAX,
} from './config';
import { mulberry32 } from './rng';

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

/** Builds the gates and stars of a whole round; pure and deterministic. */
export function generateCourse(seed: number): Course {
  const rng = mulberry32(seed);
  const gates: Gate[] = [];
  let c = START_Y;
  for (let x = FIRST_GATE_X; x < COURSE_LENGTH; x += GATE_SPACING) {
    const p = x / COURSE_LENGTH;
    const half = (GAP_START + (GAP_END - GAP_START) * p) / 2;
    const d = reachOf(p);
    const lo = Math.max(MARGIN + half, c - d);
    const hi = Math.min(FIELD_H - MARGIN - half, c + d);
    const center = lo + (hi - lo) * rng();
    gates.push({
      x,
      center,
      half,
      building: { x, y: center + half, w: GATE_WIDTH, h: FIELD_H - (center + half) },
      cloud: { cx: x + GATE_WIDTH / 2, b: center - half },
    });
    c = center;
  }
  const stars: Star[] = [];
  for (let i = 0; i + 1 < gates.length; i++) {
    const a = gates[i] as Gate;
    const b = gates[i + 1] as Gate;
    if (rng() >= STAR_CHANCE) continue;
    const y = (a.center + b.center) / 2 + (rng() * 2 - 1) * STAR_JITTER;
    stars.push({
      x: (a.x + GATE_WIDTH + b.x) / 2,
      y: Math.min(FIELD_H - STAR_EDGE, Math.max(STAR_EDGE, y)),
    });
  }
  const extraClouds: Cloud[] = [];
  for (let i = 0; i + 1 < gates.length; i++) {
    const a = gates[i] as Gate;
    const b = gates[i + 1] as Gate;
    if (rng() >= (EXTRA_CLOUD_CHANCE[levelOfX(a.x) - 1] as number)) continue;
    const up = Math.min(a.center - a.half, b.center - b.half) - CLOUD_CLEARANCE;
    if (up < CLOUD_MIN_B) continue;
    extraClouds.push({
      cx: a.x + GATE_WIDTH + (GATE_SPACING - GATE_WIDTH) / 2,
      b: CLOUD_MIN_B + (up - CLOUD_MIN_B) * rng(),
    });
  }
  return { seed, gates, stars, clouds: [...gates.map((g) => g.cloud), ...extraClouds], extraClouds };
}
