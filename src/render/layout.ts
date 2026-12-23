// SPDX-License-Identifier: Apache-2.0
import { BALLOON_SCREEN_X, FIELD_H, MIN_VIEW_W } from '../game/config';

export const PORTRAIT_VIEW_W = 80;
export const PORTRAIT_BALLOON_X = 20;
export const MIN_FONT = 14;
/** Least height, in pixels, of the panel and of the ground in portrait. */
export const MIN_BAND_PX = 110;

export interface Layout {
  /** Height greater than width. */
  readonly portrait: boolean;
  /** Pixels per world unit. */
  readonly s: number;
  /** Visible width in world units. */
  readonly viewW: number;
  /** Distance of the balloons from the left edge, in world units. */
  readonly balloonX: number;
  /** Top of the playing band in pixels. */
  readonly oy: number;
  /** Height of the panel above the band (0 in landscape). */
  readonly panelH: number;
  /** Top of the ground in pixels. */
  readonly groundTop: number;
  /** Height of the ground area under the band. */
  readonly groundH: number;
  /** Font size of score, multiplier and time. */
  readonly hudSize: number;
}

/** Scale, positions and heights of a frame; w and h are CSS pixels. */
export function layout(w: number, h: number): Layout {
  const portrait = h > w;
  const viewW = portrait ? PORTRAIT_VIEW_W : MIN_VIEW_W;
  const balloonX = portrait ? PORTRAIT_BALLOON_X : BALLOON_SCREEN_X;
  const availH = portrait ? Math.max(1, h - 2 * MIN_BAND_PX) : h;
  const s = Math.min(availH / FIELD_H, w / viewW);
  const oy = (h - FIELD_H * s) / 2;
  const groundTop = oy + FIELD_H * s;
  const panelH = portrait ? oy : 0;
  const hudSize = portrait ? Math.max(MIN_FONT, Math.min(panelH * 0.3, w * 0.12)) : Math.max(MIN_FONT, 4 * s);
  return { portrait, s, viewW, balloonX, oy, panelH, groundTop, groundH: h - groundTop, hudSize };
}
