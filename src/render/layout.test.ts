// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { FIELD_H } from '../game/config';
import { layout } from './layout';

describe('layout', () => {
  it('390x844: portrait, 80 units wide, equal space above and below the band', () => {
    const l = layout(390, 844);
    expect(l.portrait).toBe(true);
    expect(l.viewW).toBe(80);
    expect(l.balloonX).toBe(18);
    expect(l.s).toBeCloseTo(390 / 80, 9);
    expect(l.panelH).toBeCloseTo((844 - FIELD_H * l.s) / 2, 9);
    expect(l.groundH).toBeCloseTo(l.panelH, 9);
    expect(l.panelH + FIELD_H * l.s + l.groundH).toBeCloseTo(844, 9);
    expect(l.hudSize).toBeGreaterThan(40);
  });
  it('844x390: landscape, unchanged', () => {
    const l = layout(844, 390);
    expect(l.portrait).toBe(false);
    expect(l.viewW).toBe(120);
    expect(l.balloonX).toBe(30);
    expect(l.s).toBeCloseTo(390 / FIELD_H, 9);
    expect(l.panelH).toBe(0);
    expect(l.oy).toBeCloseTo(0, 9);
  });
  it('1280x720: landscape, centred band', () => {
    const l = layout(1280, 720);
    expect(l.portrait).toBe(false);
    expect(l.s).toBe(8);
    expect(l.oy).toBe(0);
    expect(l.panelH).toBe(0);
    expect(l.hudSize).toBe(32);
  });
  it('900x1000: panel and ground keep at least 110 px', () => {
    const l = layout(900, 1000);
    expect(l.portrait).toBe(true);
    expect(l.s).toBeCloseTo(780 / FIELD_H, 9);
    expect(l.panelH).toBeGreaterThanOrEqual(110 - 1e-9);
    expect(l.groundH).toBeGreaterThanOrEqual(110 - 1e-9);
    expect(l.panelH + FIELD_H * l.s + l.groundH).toBeCloseTo(1000, 9);
  });
});
