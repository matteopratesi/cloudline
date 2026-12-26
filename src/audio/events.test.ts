// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { createState, type Balloon, type GameState } from '../game/state';
import { soundEvents } from './events';

const base = (players = 1): GameState => ({ ...createState(1, players), phase: 'playing' });
const withB = (s: GameState, i: number, patch: Partial<Balloon>): GameState => ({
  ...s, balloons: s.balloons.map((b, k) => (k === i ? { ...b, ...patch } : b)),
});

describe('soundEvents', () => {
  it('nothing when nothing happens', () => {
    expect(soundEvents(base(), base())).toEqual([]);
  });
  it('start when the round begins', () => {
    expect(soundEvents({ ...base(), phase: 'ready' }, base())).toEqual(['start']);
  });
  it('gate1..gate5 by the multiplier after the gate', () => {
    for (let m = 1; m <= 5; m++) {
      const p = base();
      expect(soundEvents(p, withB(p, 0, { cleanGates: 1, mult: m }))).toEqual([`gate${m}`]);
    }
  });
  it('star', () => {
    const p = base();
    const n = withB(p, 0, { starsTaken: p.balloons[0]!.starsTaken.map((_, i) => i === 0) });
    expect(soundEvents(p, n)).toEqual(['star']);
  });
  it('hit on a building or a cloud', () => {
    const p = base();
    expect(soundEvents(p, withB(p, 0, { hitGates: p.balloons[0]!.hitGates.map((_, i) => i === 0) }))).toEqual(['hit']);
    expect(soundEvents(p, withB(p, 0, { hitClouds: p.balloons[0]!.hitClouds.map((_, i) => i === 0) }))).toEqual(['hit']);
  });
  it('level when level 2 or 3 begins', () => {
    expect(soundEvents(base(), { ...base(), level: 2 })).toEqual(['level']);
    expect(soundEvents({ ...base(), level: 2 }, { ...base(), level: 3 })).toEqual(['level']);
  });
  it('over at the end of the round', () => {
    expect(soundEvents(base(), { ...base(), phase: 'over' })).toEqual(['over']);
    expect(soundEvents({ ...base(), phase: 'over' }, { ...base(), phase: 'over' })).toEqual([]);
  });
  it('two players doing the same thing give one sound', () => {
    const p = base(2);
    const n = withB(withB(p, 0, { cleanGates: 1, mult: 2 }), 1, { cleanGates: 1, mult: 2 });
    expect(soundEvents(p, n)).toEqual(['gate2']);
  });
  it('level once when overtime begins and never after', () => {
    const at = (t: number): GameState => ({ ...base(), t, level: 3 });
    expect(soundEvents(at(44.99), at(45))).toEqual(['level']);
    expect(soundEvents(at(45), at(45.01))).toEqual([]);
    expect(soundEvents(at(50), at(50.01))).toEqual([]);
  });
});
