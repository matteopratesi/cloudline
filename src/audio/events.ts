// SPDX-License-Identifier: Apache-2.0
import { MULT_MAX, ROUND_SECONDS } from '../game/config';
import type { Balloon, GameState } from '../game/state';

export type SoundId =
  | 'start' | 'gate1' | 'gate2' | 'gate3' | 'gate4' | 'gate5'
  | 'star' | 'hit' | 'level' | 'over' | 'focus';

const count = (flags: readonly boolean[]): number => flags.filter(Boolean).length;
const hitsOf = (b: Balloon): number => count(b.hitGates) + count(b.hitClouds);

/** The sounds to play for the step from `prev` to `next`, in a fixed order, each at most once. */
export function soundEvents(prev: GameState, next: GameState): SoundId[] {
  const ids: SoundId[] = [];
  const add = (id: SoundId): void => {
    if (!ids.includes(id)) ids.push(id);
  };
  if (prev.phase === 'ready' && next.phase === 'playing') add('start');
  if (prev.phase === 'playing') {
    next.balloons.forEach((b, i) => {
      const p = prev.balloons[i];
      if (p === undefined) return;
      if (b.cleanGates > p.cleanGates) add(`gate${Math.max(1, Math.min(5, MULT_MAX, b.mult))}` as SoundId);
    });
    if (next.balloons.some((b, i) => count(b.starsTaken) > count(prev.balloons[i]?.starsTaken ?? []))) add('star');
    if (next.balloons.some((b, i) => prev.balloons[i] !== undefined && hitsOf(b) > hitsOf(prev.balloons[i] as Balloon))) add('hit');
    if (next.phase === 'playing' && next.level > prev.level) add('level');
    if (next.phase === 'playing' && prev.t < ROUND_SECONDS && next.t >= ROUND_SECONDS) add('level');
    if (next.phase === 'over') add('over');
  }
  return ids;
}
