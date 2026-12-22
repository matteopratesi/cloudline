// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { createState } from '../game/state';
import type { Score } from '../scores/score';
import { render, type RenderOptions } from './render';
import { themeFor } from './theme';

function fakeCtx(texts: { text: string; y: number }[], boxes: { y: number; h: number }[]): CanvasRenderingContext2D {
  const noop = (): void => undefined;
  const target: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillText: (text: string, _x: number, y: number) => void texts.push({ text, y }),
    strokeText: noop,
    fillRect: (_x: number, y: number, _w: number, h: number) => void boxes.push({ y, h }),
  };
  return new Proxy(target, { get: (t, k: string) => t[k] ?? noop, set: (t, k: string, v) => ((t[k] = v), true) }) as unknown as CanvasRenderingContext2D;
}

const rows: Score[] = Array.from({ length: 10 }, (_, i) => ({
  id: `r${i}`, name: 'FALCON', score: 1250 - i, gates: 5, speed: i === 1 ? 0.75 : 1, day: '2026-12-22', at: i,
}));

describe('score screen board', () => {
  for (const [w, h, dark] of [[390, 844, false], [1280, 720, false], [390, 844, true], [1280, 720, true]] as const) {
    it(`${w}x${h} ${dark ? 'high contrast' : 'normal'}: ten rows inside the screen, new rows marked`, () => {
      const texts: { text: string; y: number }[] = [];
      const boxes: { y: number; h: number }[] = [];
      const state = { ...createState(1, 2), phase: 'over' as const, t: 5, idle: 5 };
      const o: RenderOptions = {
        dpr: 1, touch: false, time: 0, best: 1250, board: rows, fresh: new Set(['r0', 'r3']), theme: themeFor(dark),
        reducedMotion: false, getReady: false, control: 'hold',
      };
      render(fakeCtx(texts, boxes), state, w, h, [false, false], o);
      const shown = texts.filter((t) => t.text.startsWith('#'));
      expect(shown).toHaveLength(10);
      expect(shown[0]?.text).toBe('#1  FALCON  1,250');
      expect(shown[1]?.text).toBe('#2  FALCON  1,249 75%');
      expect(texts.filter((t) => t.text === '\u25BA')).toHaveLength(2);
      for (const t of texts) expect(t.y).toBeLessThanOrEqual(h);
    });
  }
});
