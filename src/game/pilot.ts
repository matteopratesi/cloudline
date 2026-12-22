// SPDX-License-Identifier: Apache-2.0
import { BALLOON_R, GATE_WIDTH, PLAYER_GAP, START_Y } from './config';
import type { GameState } from './state';

/** Reference pilot: should the balloon of `player` rise now? Aims at the centre of the next gate. */
export function pilotHeld(state: GameState, player: number): boolean {
  const b = state.balloons[player];
  if (b === undefined) return false;
  const bx = state.x - PLAYER_GAP * player;
  const gate = state.course.gates.find((g) => g.x + GATE_WIDTH > bx - BALLOON_R);
  return b.y - (gate?.center ?? START_Y) + 0.3 * b.vy > 0;
}
