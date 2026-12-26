// SPDX-License-Identifier: Apache-2.0
import {
  BALLOON_R, CLOUD_CIRCLES, CLOUD_H, CLOUD_HALF_W, FIELD_H, GATE_POINTS, INVULNERABLE_SECONDS, LEVELS, LEVEL_SECONDS, LIFT, MULT_MAX, OVERTIME_ACCEL, OVERTIME_SECONDS, OVER_LOCK_SECONDS, OVER_QUIET_SECONDS,
  OVER_TO_TITLE_SECONDS, PLAYER_GAP, READY_SECONDS, ROUND_SECONDS, SINK, SPEED_END, SPEED_START, STAR_POINTS, STAR_R,
  START_X, STREAK_FOR_MULT, VMAX,
} from './config';
import { generateCourse, type Cloud, type Course, type Gate, type Rect } from './course';
import { createBalloon, type Balloon, type GameState, type StepInput } from './state';

export const EPS = 1e-9;

export const speedAt = (t: number): number =>
  t <= ROUND_SECONDS ? SPEED_START + (SPEED_END - SPEED_START) * (t / ROUND_SECONDS) : SPEED_END + OVERTIME_ACCEL * (t - ROUND_SECONDS);

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** True when the circle (cx, cy, r) touches the rectangle. */
export function circleHitsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
}

/** True when the balloon circle touches the cloud (full rectangle plus the three circles). */
export function cloudHit(cloud: Cloud, x: number, y: number): boolean {
  const rect: Rect = { x: cloud.cx - CLOUD_HALF_W, y: cloud.b - CLOUD_H, w: 2 * CLOUD_HALF_W, h: CLOUD_H };
  if (circleHitsRect(x, y, BALLOON_R, rect)) return true;
  return CLOUD_CIRCLES.some((c) => Math.hypot(cloud.cx + c.dx - x, cloud.b + c.dy - y) < BALLOON_R + c.r);
}

export const levelAt = (t: number): number => Math.min(LEVELS, Math.floor((t + EPS) / LEVEL_SECONDS) + 1);

/** True when a press restarts the game on the score screen: lock over and quiet long enough. */
export const restartReady = (t: number, idle: number): boolean => t >= OVER_LOCK_SECONDS - EPS && idle >= OVER_QUIET_SECONDS - EPS;

function startRound(state: GameState): GameState {
  const course = generateCourse(state.nextSeed);
  return {
    ...state,
    phase: 'ready',
    t: 0,
    level: 1,
    idle: 0,
    x: START_X,
    course,
    balloons: state.balloons.map(() => createBalloon(course)),
  };
}

function flyBalloon(b: Balloon, held: boolean, course: Course, x: number, dt: number): Balloon {
  if (b.landed) return b;
  let vy = clamp(b.vy + (held ? -LIFT : SINK) * dt, -VMAX, VMAX);
  let y = b.y + vy * dt;
  if (y <= BALLOON_R || y >= FIELD_H - BALLOON_R) {
    y = clamp(y, BALLOON_R, FIELD_H - BALLOON_R);
    vy = 0;
  }
  let invuln = Math.max(0, b.invuln - dt);
  let { score, mult, streak, cleanGates, nextGate } = b;
  const hitGates = b.hitGates.slice();
  const hitClouds = b.hitClouds.slice();
  const starsTaken = b.starsTaken.slice();

  const gates = course.gates;
  const hit = (): void => {
    mult = 1;
    streak = 0;
    invuln = INVULNERABLE_SECONDS;
  };
  for (let i = Math.max(0, nextGate - 1); i < gates.length; i++) {
    const g = gates[i];
    if (g === undefined || g.cloud.cx - CLOUD_HALF_W - BALLOON_R > x + BALLOON_R) break;
    if (invuln > 0 || hitGates[i] === true) continue;
    if (circleHitsRect(x, y, BALLOON_R, g.building) || cloudHit(g.cloud, x, y)) {
      hitGates[i] = true;
      hit();
    }
  }
  course.extraClouds.forEach((c, i) => {
    if (invuln > 0 || hitClouds[i] === true) return;
    if (Math.abs(c.cx - x) > CLOUD_HALF_W + 2 * BALLOON_R) return;
    if (cloudHit(c, x, y)) {
      hitClouds[i] = true;
      hit();
    }
  });
  while (nextGate < gates.length && x - BALLOON_R > (gates[nextGate] as Gate).cloud.cx + CLOUD_HALF_W) {
    if (hitGates[nextGate] !== true) {
      score += GATE_POINTS * mult;
      cleanGates += 1;
      streak += 1;
      mult = Math.min(MULT_MAX, 1 + Math.floor(streak / STREAK_FOR_MULT));
    }
    nextGate += 1;
  }
  const stars = course.stars;
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    if (s === undefined || starsTaken[i] === true) continue;
    if (Math.hypot(s.x - x, s.y - y) < BALLOON_R + STAR_R) {
      starsTaken[i] = true;
      score += STAR_POINTS * mult;
    }
  }
  return { y, vy, score, mult, streak, invuln, cleanGates, nextGate, hitGates, hitClouds, starsTaken, landed: b.landed };
}

/** Advances the game by dt seconds; pure and deterministic. */
export function step(state: GameState, input: StepInput, dt: number): GameState {
  const pressed = input.pressed.some(Boolean);
  switch (state.phase) {
    case 'title':
      return pressed ? startRound(state) : state;
    case 'ready': {
      const t = state.t + dt;
      return t >= READY_SECONDS - EPS ? { ...state, phase: 'playing', t: 0, level: 1 } : { ...state, t };
    }
    case 'playing': {
      const x = state.x + speedAt(state.t) * dt;
      const t = state.t + dt;
      const flown = state.balloons.map((b, i) => flyBalloon(b, input.held[i] === true, state.course, x - PLAYER_GAP * i, dt));
      const overtime = t >= ROUND_SECONDS - EPS;
      const balloons = overtime ? flown.map((b) => (b.mult < MULT_MAX ? { ...b, landed: true } : b)) : flown;
      if (!overtime) return { ...state, x, balloons, t, level: levelAt(t) };
      if (balloons.every((b) => b.landed) || t >= ROUND_SECONDS + OVERTIME_SECONDS - EPS) {
        return { ...state, x, balloons, phase: 'over', t: 0, idle: 0 };
      }
      return { ...state, x, balloons, t, level: LEVELS };
    }
    case 'over': {
      const t = state.t + dt;
      const idle = pressed ? 0 : state.idle + dt;
      if (idle >= OVER_TO_TITLE_SECONDS - EPS) return { ...state, phase: 'title', t: 0, idle: 0 };
      if (pressed && restartReady(state.t, state.idle)) return startRound(state);
      return { ...state, t, idle };
    }
  }
}
