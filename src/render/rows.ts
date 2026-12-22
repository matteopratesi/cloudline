// SPDX-License-Identifier: Apache-2.0
import { rowParts, type RowParts } from '../scores/board';
import type { Score } from '../scores/score';

/** Widths of the columns of a block of rows, in pixels. */
export interface RowColumns {
  readonly rank: number;
  readonly name: number;
  readonly points: number;
  readonly pct: number;
  readonly gap: number;
  readonly total: number;
}

const FONT = (size: number): string => `bold ${size}px system-ui, sans-serif`;

/** Column widths that fit every row of the block at the given font size. */
export function measureColumns(ctx: CanvasRenderingContext2D, scores: readonly Score[], size: number): RowColumns {
  ctx.font = FONT(size);
  const parts = scores.map((s, i) => rowParts(i + 1, s));
  const widest = (pick: (p: RowParts) => string, least: string): number =>
    Math.max(ctx.measureText(least).width, ...parts.map((p) => ctx.measureText(pick(p)).width));
  const gap = size * 0.7;
  const rank = widest((p) => p.rank, '#10');
  const name = widest((p) => p.name, 'MMMMMM');
  const points = widest((p) => p.points, '0,000');
  const pct = widest((p) => p.pct, '100%');
  return { rank, name, points, pct, gap, total: rank + name + points + pct + gap * 3 };
}

/** Draws one row in columns: rank and name on the left, points on the right, percentage on its own. */
export function drawRowColumns(
  ctx: CanvasRenderingContext2D, rank: number, s: Score, cols: RowColumns, x: number, yMid: number, size: number, color: string,
): void {
  const p = rowParts(rank, s);
  ctx.font = FONT(size);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(p.rank, x, yMid);
  ctx.fillText(p.name, x + cols.rank + cols.gap, yMid);
  ctx.textAlign = 'right';
  ctx.fillText(p.points, x + cols.rank + cols.name + cols.points + cols.gap * 2, yMid);
  ctx.textAlign = 'left';
  if (p.pct !== '') ctx.fillText(p.pct, x + cols.rank + cols.name + cols.points + cols.gap * 3, yMid);
}
