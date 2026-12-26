// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { ROUND_SECONDS } from '../game/config';
import { createState, type GameState } from '../game/state';
import { render, type RenderOptions } from './render';
import { themeFor } from './theme';

function fakeCtx(texts: string[]): CanvasRenderingContext2D {
  const noop = (): void => undefined;
  const target: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillText: (text: string) => void texts.push(text),
    strokeText: noop,
  };
  return new Proxy(target, { get: (t, k: string) => t[k] ?? noop, set: (t, k: string, v) => ((t[k] = v), true) }) as unknown as CanvasRenderingContext2D;
}

function options(over: Partial<RenderOptions> = {}): RenderOptions {
  return {
    dpr: 1, touch: false, time: 0, best: 0, board: [], fresh: new Set(), theme: themeFor(false),
    reducedMotion: false, getReady: false, control: 'hold', naming: false, demo: false, demoBoard: null, ...over,
  };
}

function draw(t: number, players: number, o: RenderOptions, landed: boolean[] = []): string[] {
  const texts: string[] = [];
  const base = createState(1, players);
  const state: GameState = {
    ...base, phase: 'playing', t, level: 3,
    balloons: base.balloons.map((b, i) => ({ ...b, mult: 5, landed: landed[i] === true })),
  };
  render(fakeCtx(texts), state, 1280, 720, [false, false], o);
  return texts;
}

describe('overtime on screen', () => {
  it('shows the banner and +0 at the start', () => {
    const texts = draw(ROUND_SECONDS + 0.5, 1, options());
    expect(texts).toContain('Overtime');
    expect(texts).toContain('One hit ends it');
    expect(texts).toContain('+0');
    expect(texts).not.toContain('Level 3');
  });
  it('shows the extra seconds and no banner later', () => {
    const texts = draw(ROUND_SECONDS + 5, 1, options());
    expect(texts).toContain('+5');
    expect(texts).not.toContain('Overtime');
  });
  it('shows no banner in the demo', () => {
    expect(draw(ROUND_SECONDS + 0.5, 1, options({ demo: true }))).not.toContain('Overtime');
  });
  it('shows Out for a landed balloon in two players', () => {
    const texts = draw(ROUND_SECONDS + 5, 2, options(), [false, true]);
    expect(texts).toContain('Out');
    expect(texts).toContain('×5');
  });
});

describe('stars after overtime', () => {
  function starFills(starX: number): number {
    let fills = 0;
    let style: unknown = null;
    const noop = (): void => undefined;
    const theme = themeFor(false);
    const target: Record<string, unknown> = {
      measureText: (t: string) => ({ width: t.length * 10 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      fill: () => { if (style === theme.star) fills++; },
    };
    const ctx = new Proxy(target, {
      get: (t, k: string) => t[k] ?? noop,
      set: (t, k: string, v) => { if (k === 'fillStyle') style = v; t[k] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const base = createState(1, 2);
    const state: GameState = {
      ...base, phase: 'over', t: 3, x: 1730,
      course: { ...base.course, stars: [{ x: starX, y: 45 }] },
      balloons: base.balloons.map((b, i) => ({ ...b, landed: true, starsTaken: [i === 0] })),
    };
    render(ctx, state, 1280, 720, [false, false], options({ theme }));
    return fills;
  }
  it('hides a star past 45 s taken by only the first balloon', () => {
    expect(starFills(1740)).toBe(0);
  });
  it('still shows a star before 45 s taken by only the first balloon', () => {
    expect(starFills(1710)).toBe(1);
  });
});
