// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { BALLOON_R, GATE_WIDTH, START_Y } from './config';
import { createState, type GameState } from './state';
import { step } from './step';

const DT = 1 / 60;

function playRound(seed: number): { clean: number; total: number; reachable: number } {
  let s: GameState = step(createState(seed), { held: [false], pressed: [true] }, DT);
  while (s.phase !== 'over') {
    const b = s.balloons[0]!;
    const gate = s.course.gates.find((g) => g.x + GATE_WIDTH > s.x - BALLOON_R);
    const target = gate?.center ?? START_Y;
    const held = b.y - target + 0.3 * b.vy > 0;
    s = step(s, { held: [held], pressed: [false] }, DT);
  }
  const end = s.x;
  const reachable = s.course.gates.filter((g) => g.x + GATE_WIDTH + BALLOON_R < end).length;
  return { clean: s.balloons[0]!.cleanGates, total: s.course.gates.length, reachable };
}

function hits(seed: number): number {
  let s: GameState = step(createState(seed), { held: [false], pressed: [true] }, DT);
  while (s.phase !== 'over') s = step(s, { held: [true], pressed: [false] }, DT);
  const b = s.balloons[0]!;
  return b.hitGates.filter(Boolean).length + b.hitClouds.filter(Boolean).length;
}

describe('always holding', () => {
  it('takes at least 5 hits per round on average on seeds 1-100', () => {
    let total = 0;
    for (let seed = 1; seed <= 100; seed++) total += hits(seed);
    console.log(`held all round: ${(total / 100).toFixed(2)} hits per round`);
    expect(total / 100).toBeGreaterThanOrEqual(5);
  });
});

describe('reachability', () => {
  it('a simple reference controller clears at least 99% of gates on seeds 1-100', () => {
    let clean = 0;
    let total = 0;
    let reachable = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const r = playRound(seed);
      clean += r.clean;
      total += r.total;
      reachable += r.reachable;
    }
    // The course is 200 units longer than a round covers, so the last gates
    // are never reached; the 99% bar applies to the gates a round can reach.
    const pct = (100 * clean) / reachable;
    console.log(`reachability: ${clean}/${reachable} reachable gates = ${pct.toFixed(2)}% (${clean}/${total} of all = ${((100 * clean) / total).toFixed(2)}%)`);
    expect(pct).toBeGreaterThanOrEqual(99);
  });
});
