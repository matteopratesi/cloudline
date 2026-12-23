// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { createState } from '../game/state';
import type { Score } from '../scores/score';
import { render, type RenderOptions } from './render';
import { themeFor } from './theme';

interface Drawn {
  text: string;
  x: number;
  y: number;
  size: number;
  align: string;
}

function fakeCtx(texts: Drawn[]): CanvasRenderingContext2D {
  const noop = (): void => undefined;
  const target: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillText: (text: string, x: number, y: number) =>
      void texts.push({ text, x, y, size: Number(/(\d+(?:\.\d+)?)px/.exec(String(target.font))?.[1] ?? 0), align: String(target.textAlign) }),
    strokeText: noop,
  };
  return new Proxy(target, { get: (t, k: string) => t[k] ?? noop, set: (t, k: string, v) => ((t[k] = v), true) }) as unknown as CanvasRenderingContext2D;
}

const rows: Score[] = Array.from({ length: 10 }, (_, i) => ({
  id: `r${i}`, name: i === 2 ? 'KITE' : 'FALCON', score: 1250 - i * 100, gates: 5, speed: i === 1 ? 0.75 : 1, day: '2026-12-22', at: i,
}));

function options(over: Partial<RenderOptions> = {}): RenderOptions {
  return {
    dpr: 1, touch: false, time: 0, best: 1250, board: rows, fresh: new Set(['r0', 'r3']), theme: themeFor(false),
    reducedMotion: false, getReady: false, control: 'hold', naming: false, demo: false, demoBoard: null, ...over,
  };
}

function draw(w: number, h: number, players: number, o: RenderOptions): Drawn[] {
  const texts: Drawn[] = [];
  const base = createState(1, players);
  const state = { ...base, balloons: base.balloons.map((b, i) => ({ ...b, score: 120 - i * 40 })), phase: 'over' as const, t: 5, idle: 5 };
  render(fakeCtx(texts), state, w, h, [false, false], o);
  return texts;
}

describe('score screen board', () => {
  for (const [w, h, dark] of [[390, 844, false], [1280, 720, false], [390, 844, true], [1280, 720, true]] as const) {
    it(`${w}x${h} ${dark ? 'high contrast' : 'normal'}: ten rows in columns inside the screen, new rows marked`, () => {
      const texts = draw(w, h, 2, options({ theme: themeFor(dark) }));
      const ranks = texts.filter((t) => /^#\d+$/.test(t.text));
      expect(ranks.map((t) => t.text)).toEqual(Array.from({ length: 10 }, (_, i) => `#${i + 1}`));
      expect(new Set(ranks.map((t) => t.x)).size).toBe(1);
      const names = texts.filter((t) => t.text === 'FALCON' || t.text === 'KITE');
      expect(names).toHaveLength(10);
      expect(new Set(names.map((t) => t.x)).size).toBe(1);
      const expected = new Set(rows.map((r) => (r.score >= 1000 ? `${Math.floor(r.score / 1000)},${String(r.score % 1000).padStart(3, '0')}` : String(r.score))));
      const points = texts.filter((t) => expected.has(t.text) && t.align === 'right' && t.text !== '80');
      expect(points).toHaveLength(10);
      expect(new Set(points.map((t) => t.x)).size).toBe(1);
      expect(points[0]?.text).toBe('1,250');
      const pct = texts.filter((t) => t.text.endsWith('%'));
      expect(pct.map((t) => t.text)).toEqual(['75%']);
      expect(texts.filter((t) => t.text === '\u25BA')).toHaveLength(2);
      for (const t of texts) expect(t.y).toBeLessThanOrEqual(h);
    });
  }

  it('thousands have a comma in Score and Best today', () => {
    const texts = draw(1280, 720, 1, options());
    expect(texts.some((t) => t.text === 'Best today 1,250')).toBe(true);
    const state = { ...createState(1, 1), phase: 'over' as const, t: 5, idle: 5 };
    state.balloons = [{ ...state.balloons[0]!, score: 12345 }];
    const one: Drawn[] = [];
    render(fakeCtx(one), state, 1280, 720, [false], options());
    expect(one.some((t) => t.text === 'Score 12,345')).toBe(true);
  });

  for (const [w, h] of [[390, 844], [1280, 720]] as const) {
    it(`${w}x${h}: no time behind the final texts`, () => {
      const texts = draw(w, h, 2, options());
      expect(texts.some((t) => t.text === 'Player 1 wins' || t.text === 'Draw')).toBe(true);
      expect(texts.some((t) => t.text === '0')).toBe(false);
    });
  }

  it('hides Best today and the restart hint while the name dialog is open', () => {
    const texts = draw(1280, 720, 1, options({ naming: true }));
    expect(texts.some((t) => t.text.startsWith('Best today'))).toBe(false);
    expect(texts.some((t) => t.text.includes('play again'))).toBe(false);
    const back = draw(1280, 720, 1, options());
    expect(back.some((t) => t.text.startsWith('Best today'))).toBe(true);
    expect(back.some((t) => t.text.includes('play again'))).toBe(true);
  });

  it('phone in landscape, ten rows, two players: everything stays above the Options button', () => {
    const texts = draw(844, 390, 2, options({ touch: true }));
    const hint = texts.find((t) => t.text === 'Tap to play again');
    expect(hint).toBeDefined();
    expect(texts.filter((t) => /^#\d+$/.test(t.text))).toHaveLength(10);
    const optionsTop = 390 - 12 - 44;
    for (const t of texts) {
      const bottom = t.y + t.size * 1.25;
      expect(bottom, t.text).toBeLessThanOrEqual(optionsTop);
    }
  });

  for (const [w, h] of [[568, 320], [740, 340]] as const) {
    it(`${w}x${h}: two players, ten rows, the hint stays above Options and new rows stay`, () => {
      const texts = draw(w, h, 2, options({ touch: true, fresh: new Set(['r8', 'r9']) }));
      const hint = texts.find((t) => t.text === 'Tap to play again');
      expect(hint).toBeDefined();
      const ranks = texts.filter((t) => /^#\d+$/.test(t.text)).map((t) => t.text);
      expect(ranks).toContain('#9');
      expect(ranks).toContain('#10');
      expect(ranks[0]).toBe('#1');
      const optionsTop = h - 12 - 44;
      for (const t of texts) expect(t.y + t.size * 1.25, t.text).toBeLessThanOrEqual(optionsTop);
    });
  }
});
