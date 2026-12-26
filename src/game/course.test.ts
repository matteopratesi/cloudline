// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  COURSE_LENGTH, FIELD_H, FIRST_GATE_X, GAP_END, GAP_START, GATE_SPACING, GATE_WIDTH, MARGIN,
  OVERTIME_GAP_END, TOTAL_LENGTH,
} from './config';
import { generateCourse, levelOfX, reachOf, xAt } from './course';
import { CLOUD_CLEARANCE, CLOUD_MIN_B, LEVEL_SECONDS } from './config';

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);

describe('generateCourse', () => {
  it('is the same for the same seed and differs between seeds', () => {
    const parts = (seed: number) => {
      const { gates, stars, clouds, extraClouds } = generateCourse(seed);
      return { gates, stars, clouds, extraClouds };
    };
    expect(parts(7)).toEqual(parts(7));
    expect(parts(7)).not.toEqual(parts(8));
    expect(parts(7).gates).not.toEqual(parts(8).gates);
    expect(parts(7).stars).not.toEqual(parts(8).stars);
    expect(parts(7).clouds).not.toEqual(parts(8).clouds);
  });
  it('places gates from FIRST_GATE_X every GATE_SPACING while x < COURSE_LENGTH', () => {
    const before = generateCourse(3).gates.filter((g) => g.x < COURSE_LENGTH);
    expect(before.length).toBe(Math.ceil((COURSE_LENGTH - FIRST_GATE_X) / GATE_SPACING));
    before.forEach((g, i) => expect(g.x).toBe(FIRST_GATE_X + i * GATE_SPACING));
  });
  it('keeps placing gates every GATE_SPACING up to TOTAL_LENGTH', () => {
    const { gates } = generateCourse(3);
    expect(gates.length).toBe(Math.ceil((TOTAL_LENGTH - FIRST_GATE_X) / GATE_SPACING));
    gates.forEach((g, i) => expect(g.x).toBe(FIRST_GATE_X + i * GATE_SPACING));
    expect((gates.at(-1)?.x ?? Infinity) < TOTAL_LENGTH).toBe(true);
  });
  it('never widens the gap after COURSE_LENGTH and ends at OVERTIME_GAP_END', () => {
    for (const seed of SEEDS) {
      const late = generateCourse(seed).gates.filter((g) => g.x >= COURSE_LENGTH);
      let prev = GAP_END;
      for (const g of late) {
        expect(g.half * 2).toBeLessThanOrEqual(prev + 1e-9);
        expect(g.half * 2).toBeGreaterThanOrEqual(OVERTIME_GAP_END - 1e-9);
        prev = g.half * 2;
      }
      expect(prev).toBeCloseTo(OVERTIME_GAP_END, 9);
      for (const g of late) {
        expect(g.center - g.half).toBeGreaterThanOrEqual(MARGIN - 1e-9);
        expect(g.center + g.half).toBeLessThanOrEqual(FIELD_H - MARGIN + 1e-9);
      }
    }
  });
  it('keeps the overtime stars and clouds inside the field', () => {
    for (const seed of SEEDS) {
      const { stars, extraClouds } = generateCourse(seed);
      for (const s of stars.filter((q) => q.x > COURSE_LENGTH)) {
        expect(s.y).toBeGreaterThanOrEqual(MARGIN + 2);
        expect(s.y).toBeLessThanOrEqual(FIELD_H - MARGIN - 2);
      }
      for (const c of extraClouds) expect(c.b).toBeGreaterThanOrEqual(CLOUD_MIN_B);
    }
  });
  it('keeps the gap, centres and obstacles inside the field', () => {
    for (const seed of SEEDS) {
      for (const g of generateCourse(seed).gates.filter((q) => q.x < COURSE_LENGTH)) {
        const p = g.x / COURSE_LENGTH;
        expect(g.half).toBeCloseTo((GAP_START + (GAP_END - GAP_START) * p) / 2, 9);
        expect(g.half).toBeGreaterThanOrEqual(GAP_END / 2 - 1e-9);
        expect(g.half).toBeLessThanOrEqual(GAP_START / 2 + 1e-9);
        expect(g.center - g.half).toBeGreaterThanOrEqual(MARGIN - 1e-9);
        expect(g.center + g.half).toBeLessThanOrEqual(FIELD_H - MARGIN + 1e-9);
        expect(g.building.y + g.building.h).toBeCloseTo(FIELD_H, 9);
        expect(g.building.y).toBeCloseTo(g.center + g.half, 9);
        expect(g.cloud.b).toBeCloseTo(g.center - g.half, 9);
        expect(g.cloud.cx).toBeCloseTo(g.x + GATE_WIDTH / 2, 9);
        expect(g.building.w).toBe(GATE_WIDTH);
      }
    }
  });
  it('limits the centre jump between gates to d', () => {
    for (const seed of SEEDS) {
      const { gates } = generateCourse(seed);
      let c = 45;
      for (const g of gates.filter((q) => q.x < COURSE_LENGTH)) {
        expect(Math.abs(g.center - c)).toBeLessThanOrEqual(reachOf(g.x / COURSE_LENGTH) + 1e-9);
        c = g.center;
      }
    }
  });
  it('puts stars between two gates and inside the limits', () => {
    let total = 0;
    for (const seed of SEEDS) {
      const { gates, stars } = generateCourse(seed);
      total += stars.length;
      for (const s of stars) {
        const i = gates.findIndex((g) => g.x + GATE_WIDTH <= s.x && s.x <= (gates[gates.indexOf(g) + 1]?.x ?? -1));
        expect(i).toBeGreaterThanOrEqual(0);
        const a = gates[i];
        const b = gates[i + 1];
        expect(s.x).toBeCloseTo(((a?.x ?? 0) + GATE_WIDTH + (b?.x ?? 0)) / 2, 9);
        expect(s.y).toBeGreaterThanOrEqual(MARGIN + 2);
        expect(s.y).toBeLessThanOrEqual(FIELD_H - MARGIN - 2);
      }
      expect(stars.length).toBeLessThan(gates.length);
    }
    expect(total).toBeGreaterThan(0);
  });
  it('puts clouds up in the sky inside [8, up] between two gates', () => {
    let total = 0;
    for (const seed of SEEDS) {
      const { gates, extraClouds, clouds } = generateCourse(seed);
      expect(clouds.length).toBe(gates.length + extraClouds.length);
      for (const c of extraClouds) {
        total += 1;
        const i = gates.findIndex((g) => Math.abs(c.cx - (g.x + GATE_WIDTH + (GATE_SPACING - GATE_WIDTH) / 2)) < 1e-9);
        expect(i).toBeGreaterThanOrEqual(0);
        const a = gates[i]!;
        const b = gates[i + 1]!;
        const up = Math.min(a.center - a.half, b.center - b.half) - CLOUD_CLEARANCE;
        expect(c.b).toBeGreaterThanOrEqual(CLOUD_MIN_B);
        expect(c.b).toBeLessThanOrEqual(up + 1e-9);
      }
    }
    expect(total).toBeGreaterThan(0);
  });
  it('has more clouds up in level 3 than in level 1 on average', () => {
    const count = [0, 0, 0, 0];
    for (let seed = 1; seed <= 100; seed++) {
      for (const c of generateCourse(seed).extraClouds) count[levelOfX(c.cx - 20)] = (count[levelOfX(c.cx - 20)] ?? 0) + 1;
    }
    expect(count[3]! / 100).toBeGreaterThan(count[1]! / 100);
  });
  it('maps path positions to levels by arrival time', () => {
    expect(levelOfX(xAt(LEVEL_SECONDS) - 0.01)).toBe(1);
    expect(levelOfX(xAt(LEVEL_SECONDS))).toBe(2);
    expect(levelOfX(xAt(2 * LEVEL_SECONDS) - 0.01)).toBe(2);
    expect(levelOfX(xAt(2 * LEVEL_SECONDS))).toBe(3);
  });
});
