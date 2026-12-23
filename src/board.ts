// SPDX-License-Identifier: Apache-2.0
import { BOARD_EMPTY, BOARD_HINT, BOARD_TITLES, drawLeaderboard, leaderboardRowAt, type LeaderboardArea } from './render/leaderboard';
import { topAllTime, topToday } from './scores/board';
import { localDay, type Score } from './scores/score';
import { SCORES_KEY, loadScores, newIds, removeScore, type KeyValueStorage } from './scores/store';
import { browserStorage } from './options/options';

/** Seconds a freshly saved score stays highlighted. */
export const HIGHLIGHT_MS = 10_000;
/** Milliseconds the board stays on one list before it shows the other. */
export const BOARD_ROTATE_MS = 10_000;

export type BoardKind = 'today' | 'all';

export interface BoardController {
  /** Draws the board for the clock reading `now` (milliseconds); `w` and `h` are CSS pixels. */
  draw(c: CanvasRenderingContext2D, w: number, h: number, now: number): void;
  dispose(): void;
}

const AREA = (h: number): LeaderboardArea => ({ top: h * 0.04, bottomReserve: 0, opaque: true });

/**
 * The leaderboard window: alternates today's and the all-time top 10, follows the changes made by
 * the game window (`storage` event), marks new rows and, when `editable`, lets the operator remove one.
 */
export function createBoard(
  canvas: HTMLElement,
  storage: KeyValueStorage | null,
  clock: () => number,
  target: Window = window,
  editable = false,
): BoardController {
  let scores = loadScores(storage);
  const highlights = new Map<string, number>();
  let selected: string | null = null;
  let kind: BoardKind = 'today';
  let shownSince: number | null = null;
  let size = { w: 1, h: 1 };
  let shown: readonly Score[] = [];

  const listFor = (k: BoardKind): Score[] => (k === 'today' ? topToday(scores, localDay(clock())) : topAllTime(scores));

  const reload = (): void => {
    const next = loadScores(storage);
    const until = clock() + HIGHLIGHT_MS;
    for (const id of newIds(scores, next)) highlights.set(id, until);
    scores = next;
    if (selected !== null && !scores.some((s) => s.id === selected)) selected = null;
  };
  const onStorage = (e: StorageEvent): void => {
    if (e.key === null || e.key === SCORES_KEY) reload();
  };
  const onClick = (e: MouseEvent): void => {
    if (!editable) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const y = ((e.clientY - rect.top) / rect.height) * size.h;
    const i = leaderboardRowAt(shown.length, size.w, size.h, AREA(size.h), true, y);
    selected = shown[i]?.id ?? null;
  };
  const onKey = (e: KeyboardEvent): void => {
    if (!editable) return;
    if (e.key === 'Escape') {
      selected = null;
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected !== null) {
      if (!listFor(kind).some((s) => s.id === selected)) {
        selected = null;
        return;
      }
      e.preventDefault();
      const next = removeScore(storage, selected);
      if (next !== null) scores = next;
      selected = null;
    }
  };

  target.addEventListener('storage', onStorage);
  target.addEventListener('keydown', onKey);
  canvas.addEventListener('click', onClick);

  return {
    draw: (c, w, h, now) => {
      size = { w, h };
      if (shownSince === null) shownSince = now;
      // A row picked for removal stays on screen until it is decided.
      else if (now - shownSince >= BOARD_ROTATE_MS && selected === null) {
        kind = kind === 'today' ? 'all' : 'today';
        shownSince = now;
      }
      for (const [id, until] of highlights) if (clock() >= until) highlights.delete(id);
      shown = listFor(kind);
      if (selected !== null && !shown.some((s) => s.id === selected)) selected = null;
      drawLeaderboard(c, {
        title: BOARD_TITLES[kind], rows: shown, fresh: new Set(highlights.keys()), selected,
        hint: editable ? BOARD_HINT : null, empty: BOARD_EMPTY,
      }, w, h, AREA(h));
    },
    dispose: () => {
      target.removeEventListener('storage', onStorage);
      target.removeEventListener('keydown', onKey);
      canvas.removeEventListener('click', onClick);
    },
  };
}

/** Runs the leaderboard window on the page canvas. */
export function startBoard(editable: boolean): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const board = createBoard(canvas, browserStorage(), () => Date.now(), window, editable);
  let dpr = 1;
  const resize = (): void => {
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  };
  resize();
  window.addEventListener('resize', resize);
  let frameId = 0;
  const frame = (): void => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    board.draw(ctx, window.innerWidth, window.innerHeight, Date.now());
    frameId = requestAnimationFrame(frame);
  };
  frameId = requestAnimationFrame(frame);
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      cancelAnimationFrame(frameId);
      board.dispose();
      window.removeEventListener('resize', resize);
    });
  }
}
