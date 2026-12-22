// SPDX-License-Identifier: Apache-2.0
import { TOP_SIZE } from '../scores/board';
import type { Score } from '../scores/score';
import { MIN_FONT } from './layout';
import { drawRowColumns, measureColumns } from './rows';

const PANEL = '#0b1b33';
const GOLD = '#ffd23f';

export const BOARD_TITLES = { today: "Today's best", all: 'Best of all time' } as const;
export const BOARD_EMPTY = 'No scores yet. Be the first!';
export const BOARD_HINT = 'Click a row, then press Delete to remove it. Esc: deselect.';

export interface LeaderboardView {
  readonly title: string;
  readonly rows: readonly Score[];
  /** Ids drawn with a frame and the ► mark. */
  readonly fresh: ReadonlySet<string>;
  /** Id of the row picked for removal. */
  readonly selected: string | null;
  readonly hint: string | null;
  readonly empty: string;
}

export interface LeaderboardArea {
  /** Top of the content in pixels. */
  readonly top: number;
  /** Pixels kept free at the bottom. */
  readonly bottomReserve: number;
  /** Fill the whole canvas first (a window of its own) instead of dimming what is behind. */
  readonly opaque: boolean;
}

export interface LeaderboardLayout {
  readonly titleSize: number;
  readonly titleY: number;
  readonly rs: number;
  readonly rowH: number;
  readonly rowsTop: number;
  readonly hintSize: number;
  readonly hintY: number;
}

/** Positions for ten rows; the same for any number of rows, so rows do not jump. */
export function leaderboardLayout(w: number, h: number, area: LeaderboardArea, hint: boolean): LeaderboardLayout {
  const titleSize = Math.max(MIN_FONT, Math.min(h * 0.08, w * 0.07, 44));
  const hintSize = Math.max(MIN_FONT, Math.min(h * 0.03, 18));
  const hintRoom = hint ? hintSize * 2 : 0;
  const titleY = area.top;
  const rowsTop = titleY + titleSize * 1.5;
  const room = h - area.bottomReserve - hintRoom - rowsTop - 4;
  const rs = Math.max(MIN_FONT, Math.min(room / (TOP_SIZE * 1.4), w * 0.045, 34));
  return { titleSize, titleY, rs, rowH: rs * 1.4, rowsTop, hintSize, hintY: h - area.bottomReserve - hintSize * 1.5 };
}

/** Index of the row under a point, or -1. Rows span the width of the canvas. */
export function leaderboardRowAt(count: number, w: number, h: number, area: LeaderboardArea, hint: boolean, y: number): number {
  const lay = leaderboardLayout(w, h, area, hint);
  const i = Math.floor((y - lay.rowsTop) / lay.rowH);
  return i >= 0 && i < count ? i : -1;
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = PANEL;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function drawLeaderboard(ctx: CanvasRenderingContext2D, view: LeaderboardView, w: number, h: number, area: LeaderboardArea): void {
  const lay = leaderboardLayout(w, h, area, view.hint !== null);
  ctx.fillStyle = area.opaque ? PANEL : 'rgba(11, 27, 51, 0.55)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  text(ctx, view.title, cx, lay.titleY, lay.titleSize, '#ffffff');
  if (view.rows.length === 0) {
    text(ctx, view.empty, cx, lay.rowsTop, lay.rs, '#ffffff');
  } else {
    const { rs, rowH } = lay;
    const cols = measureColumns(ctx, view.rows, rs);
    const marker = rs * 1.3;
    const bw = Math.min(w - 8, cols.total + marker + rs * 1.2);
    const left = cx - bw / 2;
    view.rows.forEach((s, i) => {
      const top = lay.rowsTop + i * rowH;
      const isNew = view.fresh.has(s.id);
      const chosen = view.selected === s.id;
      ctx.fillStyle = chosen ? '#7a1f2b' : PANEL;
      ctx.fillRect(left, top, bw, rowH - 3);
      if (isNew || chosen) {
        ctx.strokeStyle = chosen ? '#ff6b6b' : GOLD;
        ctx.lineWidth = 3;
        ctx.strokeRect(left + 1.5, top + 1.5, bw - 3, rowH - 6);
      }
      if (isNew) {
        ctx.font = `bold ${rs}px system-ui, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = GOLD;
        ctx.fillText('\u25BA', left + rs * 0.4, top + (rowH - 3) / 2);
      }
      drawRowColumns(ctx, i + 1, s, cols, left + marker, top + (rowH - 3) / 2, rs, isNew ? GOLD : '#ffffff');
    });
  }
  if (view.hint !== null) text(ctx, view.hint, cx, lay.hintY, lay.hintSize, '#cfd8e8');
}
