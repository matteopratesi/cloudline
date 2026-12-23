// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { BOARD_ROTATE_MS, HIGHLIGHT_MS, createBoard } from './board';
import { leaderboardLayout } from './render/leaderboard';
import { localDay, type Score } from './scores/score';
import { SCORES_KEY, loadScores, type KeyValueStorage } from './scores/store';

const NOW = new Date(2026, 11, 22, 12).getTime();
const today = localDay(NOW);

const make = (id: string, score: number, day = today): Score => ({ id, name: id.toUpperCase(), score, gates: 1, speed: 1, day, at: score });

function memory(initial: Score[]): KeyValueStorage & { data: string } {
  const m = { data: JSON.stringify(initial), getItem: () => m.data, setItem: (_k: string, v: string) => void (m.data = v) };
  return m;
}

function fakeTarget(): { target: Window; fire: (type: string, e: object) => void } {
  const listeners = new Map<string, ((e: never) => void)[]>();
  const target = {
    addEventListener: (t: string, f: (e: never) => void) => void listeners.set(t, [...(listeners.get(t) ?? []), f]),
    removeEventListener: () => undefined,
  } as unknown as Window;
  return { target, fire: (type, e) => listeners.get(type)?.forEach((f) => f(e as never)) };
}

function fakeCanvas(): { canvas: HTMLElement; click: (y: number) => void } {
  let onClick: ((e: MouseEvent) => void) | null = null;
  const canvas = {
    addEventListener: (_t: string, f: (e: MouseEvent) => void) => void (onClick = f),
    removeEventListener: () => undefined,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }),
  } as unknown as HTMLElement;
  return { canvas, click: (y) => onClick?.({ clientX: 10, clientY: y } as MouseEvent) };
}

function fakeCtx(texts: string[]): CanvasRenderingContext2D {
  const noop = (): void => undefined;
  const target: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 10 }),
    fillText: (t: string) => void texts.push(t),
    strokeText: noop,
  };
  return new Proxy(target, { get: (t, k: string) => t[k] ?? noop, set: (t, k: string, v) => ((t[k] = v), true) }) as unknown as CanvasRenderingContext2D;
}

function draw(board: ReturnType<typeof createBoard>, now: number): string[] {
  const texts: string[] = [];
  board.draw(fakeCtx(texts), 1000, 800, now);
  return texts;
}

describe('leaderboard window', () => {
  it('alternates today and all time every 10 s, today first', () => {
    const storage = memory([make('a', 100), make('b', 900, '2026-01-01')]);
    const board = createBoard(fakeCanvas().canvas, storage, () => NOW, fakeTarget().target);
    expect(draw(board, 0)).toContain("Today's best");
    expect(draw(board, BOARD_ROTATE_MS - 1)).toContain("Today's best");
    const all = draw(board, BOARD_ROTATE_MS);
    expect(all).toContain('Best of all time');
    expect(all).toContain('B');
    expect(draw(board, 2 * BOARD_ROTATE_MS)).toContain("Today's best");
  });

  it('follows the storage event and marks new rows for 10 s', () => {
    const storage = memory([make('a', 100)]);
    const { target, fire } = fakeTarget();
    let clock = NOW;
    const board = createBoard(fakeCanvas().canvas, storage, () => clock, target);
    expect(draw(board, 0)).not.toContain('\u25BA');
    storage.data = JSON.stringify([make('a', 100), make('c', 500)]);
    fire('storage', { key: SCORES_KEY });
    const after = draw(board, 1);
    expect(after).toContain('C');
    expect(after.filter((t) => t === '\u25BA')).toHaveLength(1);
    clock = NOW + HIGHLIGHT_MS - 1;
    expect(draw(board, 2).filter((t) => t === '\u25BA')).toHaveLength(1);
    clock = NOW + HIGHLIGHT_MS + 1;
    expect(draw(board, 3).filter((t) => t === '\u25BA')).toHaveLength(0);
  });

  it('changes the list when the day changes', () => {
    const storage = memory([make('a', 100)]);
    let clock = NOW;
    const board = createBoard(fakeCanvas().canvas, storage, () => clock, fakeTarget().target);
    expect(draw(board, 0)).toContain('A');
    clock = NOW + 24 * 3600 * 1000;
    expect(draw(board, 1)).not.toContain('A');
  });

  it('removes a picked row only in edit mode: click picks, Delete removes, Esc leaves it', () => {
    const rows = [make('a', 300), make('b', 200), make('c', 100)];
    const view = (editable: boolean) => {
      const storage = memory(rows);
      const { target, fire } = fakeTarget();
      const { canvas, click } = fakeCanvas();
      const board = createBoard(canvas, storage, () => NOW, target, editable);
      draw(board, 0);
      return { storage, fire, click, board };
    };
    const rowY = (i: number): number => 800 * 0.04 + 44 * 1.5 + 20 + i * 40;
    const plain = view(false);
    plain.click(rowY(1));
    plain.fire('keydown', { key: 'Delete', preventDefault: () => undefined });
    expect(loadScores(plain.storage)).toHaveLength(3);

    const edit = view(true);
    edit.click(rowY(1));
    edit.fire('keydown', { key: 'Escape' });
    edit.fire('keydown', { key: 'Delete', preventDefault: () => undefined });
    expect(loadScores(edit.storage)).toHaveLength(3);
    edit.click(rowY(1));
    edit.fire('keydown', { key: 'Backspace', preventDefault: () => undefined });
    expect(loadScores(edit.storage).map((s) => s.id).sort()).toEqual(['a', 'c']);
    expect(draw(edit.board, 5)).not.toContain('B');
  });

  describe('a picked row pushed out of the top ten', () => {
    const rowY = (i: number): number => {
      const lay = leaderboardLayout(1000, 800, { top: 800 * 0.04, bottomReserve: 0, opaque: true }, true);
      return lay.rowsTop + (i + 0.5) * lay.rowH;
    };
    const ten = Array.from({ length: 10 }, (_, i) => make(`r${i}`, 1000 - i * 10));
    const higher = [make('h1', 2000), make('h2', 2100)];

    const setup = () => {
      const storage = memory(ten);
      const { target, fire } = fakeTarget();
      const { canvas, click } = fakeCanvas();
      const board = createBoard(canvas, storage, () => NOW, target, true);
      draw(board, 0);
      click(rowY(9));
      const pushOut = (): void => {
        storage.data = JSON.stringify([...ten, ...higher]);
        fire('storage', { key: SCORES_KEY });
      };
      const del = (): void => fire('keydown', { key: 'Delete', preventDefault: () => undefined });
      return { storage, board, pushOut, del };
    };

    it('removes nothing when Delete comes before the next draw', () => {
      const { storage, pushOut, del } = setup();
      pushOut();
      del();
      expect(loadScores(storage)).toHaveLength(12);
      expect(loadScores(storage).some((s) => s.id === 'r9')).toBe(true);
    });

    it('drops the pick at the next draw, and the lists alternate again', () => {
      const a = setup();
      a.pushOut();
      expect(draw(a.board, 1)).toContain("Today's best");
      a.del();
      expect(loadScores(a.storage)).toHaveLength(12);

      const b = setup();
      b.pushOut();
      expect(draw(b.board, 1)).toContain("Today's best");
      expect(draw(b.board, BOARD_ROTATE_MS + 1)).toContain('Best of all time');
      expect(draw(b.board, 2 * BOARD_ROTATE_MS + 2)).toContain("Today's best");
    });
  });
});
