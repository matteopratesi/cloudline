// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  COURSE_LENGTH, FIELD_H, FIRST_GATE_X, GAP_END, GAP_START, GATE_SPACING, GATE_WIDTH, MARGIN,
} from './config';
import { generateCourse, reachOf } from './course';

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);

describe('generateCourse', () => {
  it('is the same for the same seed and differs between seeds', () => {
    expect(generateCourse(7)).toEqual(generateCourse(7));
    expect(generateCourse(7)).not.toEqual(generateCourse(8));
  });
  it('places gates from FIRST_GATE_X every GATE_SPACING while x < COURSE_LENGTH', () => {
    const { gates } = generateCourse(3);
    expect(gates.length).toBe(Math.ceil((COURSE_LENGTH - FIRST_GATE_X) / GATE_SPACING));
    gates.forEach((g, i) => expect(g.x).toBe(FIRST_GATE_X + i * GATE_SPACING));
    expect((gates.at(-1)?.x ?? Infinity) < COURSE_LENGTH).toBe(true);
  });
  it('keeps the gap, centres and obstacles inside the field', () => {
    for (const seed of SEEDS) {
      for (const g of generateCourse(seed).gates) {
        const p = g.x / COURSE_LENGTH;
        expect(g.half).toBeCloseTo((GAP_START + (GAP_END - GAP_START) * p) / 2, 9);
        expect(g.half).toBeGreaterThanOrEqual(GAP_END / 2 - 1e-9);
        expect(g.half).toBeLessThanOrEqual(GAP_START / 2 + 1e-9);
        expect(g.center - g.half).toBeGreaterThanOrEqual(MARGIN - 1e-9);
        expect(g.center + g.half).toBeLessThanOrEqual(FIELD_H - MARGIN + 1e-9);
        expect(g.building.y + g.building.h).toBeCloseTo(FIELD_H, 9);
        expect(g.building.y).toBeCloseTo(g.center + g.half, 9);
        expect(g.cloud.h).toBeCloseTo(g.center - g.half, 9);
        expect(g.building.w).toBe(GATE_WIDTH);
        expect(g.cloud.w).toBe(GATE_WIDTH);
      }
    }
  });
  it('limits the centre jump between gates to d', () => {
    for (const seed of SEEDS) {
      const { gates } = generateCourse(seed);
      let c = 45;
      for (const g of gates) {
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
});
