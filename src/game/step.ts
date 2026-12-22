// SPDX-License-Identifier: Apache-2.0
import {
  BALLOON_R, FIELD_H, GATE_POINTS, GATE_WIDTH, INVULNERABLE_SECONDS, LIFT, MULT_MAX, OVER_LOCK_SECONDS,
  OVER_TO_TITLE_SECONDS, READY_SECONDS, ROUND_SECONDS, SINK, SPEED_END, SPEED_START, STAR_POINTS, STAR_R,
  START_X, STREAK_FOR_MULT, VMAX,
} from './config';
import { generateCourse, type Course, type Rect } from './course';
import { createBalloon, type Balloon, type GameState, type StepInput } from './state';

const EPS = 1e-9;

export const speedAt = (t: number): number => SPEED_START + (SPEED_END - SPEED_START) * (t / ROUND_SECONDS);

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** True when the circle (cx, cy, r) touches the rectangle. */
export function circleHitsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
}

function startRound(state: GameState): GameState {
  const course = generateCourse(state.nextSeed);
  return {
    ...state,
    phase: 'ready',
    t: 0,
    idle: 0,
    x: START_X,
    course,
    balloons: state.balloons.map(() => createBalloon(course)),
  };
}

function flyBalloon(b: Balloon, held: boolean, course: Course, x: number, dt: number): Balloon {
  let vy = clamp(b.vy + (held ? -LIFT : SINK) * dt, -VMAX, VMAX);
  let y = b.y + vy * dt;
  if (y <= BALLOON_R || y >= FIELD_H - BALLOON_R) {
    y = clamp(y, BALLOON_R, FIELD_H - BALLOON_R);
    vy = 0;
  }
  let invuln = Math.max(0, b.invuln - dt);
  let { score, mult, streak, cleanGates, nextGate } = b;
  const hitGates = b.hitGates.slice();
  const starsTaken = b.starsTaken.slice();

  const gates = course.gates;
  for (let i = nextGate; i < gates.length; i++) {
    const g = gates[i];
    if (g === undefined || g.x - BALLOON_R > x + BALLOON_R) break;
    if (invuln > 0 || hitGates[i] === true) continue;
    if (circleHitsRect(x, y, BALLOON_R, g.building) || circleHitsRect(x, y, BALLOON_R, g.cloud)) {
      hitGates[i] = true;
      mult = 1;
      streak = 0;
      invuln = INVULNERABLE_SECONDS;
    }
  }
  while (nextGate < gates.length && x - BALLOON_R > (gates[nextGate] as { x: number }).x + GATE_WIDTH) {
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
  return { y, vy, score, mult, streak, invuln, cleanGates, nextGate, hitGates, starsTaken };
}

/** Advances the game by dt seconds; pure and deterministic. */
export function step(state: GameState, input: StepInput, dt: number): GameState {
  const pressed = input.pressed.some(Boolean);
  switch (state.phase) {
    case 'title':
      return pressed ? startRound(state) : state;
    case 'ready': {
      const t = state.t + dt;
      return t >= READY_SECONDS - EPS ? { ...state, phase: 'playing', t: 0 } : { ...state, t };
    }
    case 'playing': {
      const x = state.x + speedAt(state.t) * dt;
      const balloons = state.balloons.map((b, i) => flyBalloon(b, input.held[i] === true, state.course, x, dt));
      const t = state.t + dt;
      if (t >= ROUND_SECONDS - EPS) return { ...state, x, balloons, phase: 'over', t: 0, idle: 0 };
      return { ...state, x, balloons, t };
    }
    case 'over': {
      const t = state.t + dt;
      const idle = pressed ? 0 : state.idle + dt;
      if (idle >= OVER_TO_TITLE_SECONDS - EPS) return { ...state, phase: 'title', t: 0, idle: 0 };
      if (pressed && state.t >= OVER_LOCK_SECONDS - EPS) return startRound(state);
      return { ...state, t, idle };
    }
  }
}
