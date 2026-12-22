// SPDX-License-Identifier: Apache-2.0
import {
  CLOUD_CIRCLES, CLOUD_CORNER, CLOUD_H, CLOUD_HALF_W, FIELD_H, GATE_WIDTH, LEVEL_BANNER_SECONDS,
  LEVEL_SECONDS, OVER_LOCK_SECONDS, ROUND_SECONDS, STAR_R,
} from '../game/config';
import type { Cloud, Rect } from '../game/course';
import { gateTally, type Balloon, type GameState } from '../game/state';
import { layout, MIN_FONT, type Layout } from './layout';

export interface RenderOptions {
  readonly dpr: number;
  readonly touch: boolean;
  /** Wall-clock seconds, only for decorative motion on the title. */
  readonly time: number;
  /** Best score of this session. */
  readonly best: number;
}

interface View {
  readonly s: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
  readonly camX: number;
  readonly bx: number;
}

const SKY_TOP = '#8fd3ff';
const SKY_BOTTOM = '#e8f6ff';
const GROUND = '#3d5a40';
const SKYLINE = '#b9d4ea';
const BUILDING = '#2f3e5c';
const WINDOW = '#ffd86b';
const CLOUD_BODY = '#ffffff';
const CLOUD_OUTLINE = '#4a5a70';
const CLOUD_EDGE = 0.6;
const STAR = '#ffd23f';
const TEXT = '#0b1b33';
const PANEL = '#0b1b33';
const BALL_DRAW_R = 5;

const sx = (v: View, wx: number): number => v.bx * v.s + (wx - v.camX) * v.s;
const sy = (v: View, y: number): number => v.oy + y * v.s;

function drawSky(ctx: CanvasRenderingContext2D, v: View): void {
  const g = ctx.createLinearGradient(0, 0, 0, v.h);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.w, v.h);
  ctx.fillStyle = GROUND;
  const top = v.oy + FIELD_H * v.s;
  ctx.fillRect(0, top, v.w, v.h - top);
}

function drawSkyline(ctx: CanvasRenderingContext2D, v: View): void {
  const period = 16;
  const first = Math.floor((v.camX * 0.3) / period) - 1;
  const bottom = sy(v, FIELD_H);
  ctx.fillStyle = SKYLINE;
  for (let i = first; i < first + v.w / (period * v.s) + 3; i++) {
    const wx = i * period;
    const hh = 14 + (((i * 7919) % 5) + 5) % 5 * 5;
    const px = (wx - v.camX * 0.3) * v.s;
    ctx.fillRect(px, bottom - hh * v.s, 11 * v.s, hh * v.s);
  }
}

function drawBuilding(ctx: CanvasRenderingContext2D, v: View, r: Rect): void {
  const x = sx(v, r.x);
  const y = sy(v, r.y);
  const w = r.w * v.s;
  const h = r.h * v.s;
  ctx.fillStyle = BUILDING;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = WINDOW;
  const cell = 3.5 * v.s;
  const ww = 1.6 * v.s;
  for (let py = y + cell * 0.6; py + ww <= y + h - cell * 0.3; py += cell) {
    for (let px = x + cell * 0.6; px + ww <= x + w - cell * 0.3; px += cell) ctx.fillRect(px, py, ww, ww);
  }
}

/** Cloud: outline pass, then body pass; every shape is filled on its own. */
function drawCloud(ctx: CanvasRenderingContext2D, v: View, c: Cloud): void {
  const passes: readonly [string, number][] = [[CLOUD_OUTLINE, CLOUD_EDGE], [CLOUD_BODY, 0]];
  for (const [color, grow] of passes) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(
      sx(v, c.cx - CLOUD_HALF_W - grow), sy(v, c.b - CLOUD_H - grow),
      (2 * CLOUD_HALF_W + 2 * grow) * v.s, (CLOUD_H + 2 * grow) * v.s, (CLOUD_CORNER + grow) * v.s,
    );
    ctx.fill();
    for (const k of CLOUD_CIRCLES) {
      ctx.beginPath();
      ctx.arc(sx(v, c.cx + k.dx), sy(v, c.b + k.dy), (k.r + grow) * v.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = STAR;
  ctx.fill();
}

function drawBalloon(ctx: CanvasRenderingContext2D, v: View, b: Balloon, held: boolean): void {
  const cx = v.bx * v.s;
  const cy = sy(v, b.y);
  const r = BALL_DRAW_R * v.s;
  ctx.save();
  ctx.globalAlpha = b.invuln > 0 ? 0.4 : 1;
  ctx.strokeStyle = '#8b5a2b';
  ctx.lineWidth = Math.max(1, 0.35 * v.s);
  const basketTop = cy + r + 3 * v.s;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.6, cy + r * 0.8);
  ctx.lineTo(cx - 1.5 * v.s, basketTop);
  ctx.moveTo(cx + r * 0.6, cy + r * 0.8);
  ctx.lineTo(cx + 1.5 * v.s, basketTop);
  ctx.stroke();
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(cx - 1.8 * v.s, basketTop, 3.6 * v.s, 2.4 * v.s);
  if (held) {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(cx - 0.9 * v.s, basketTop);
    ctx.lineTo(cx + 0.9 * v.s, basketTop);
    ctx.lineTo(cx, basketTop - 2.2 * v.s);
    ctx.closePath();
    ctx.fill();
  }
  const slices = 6;
  for (let i = 0; i < slices; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e4572e' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, (i * 2 * Math.PI) / slices, ((i + 1) * 2 * Math.PI) / slices);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign, baseline: CanvasTextBaseline = 'top', fill = TEXT, stroke = '#ffffff'): void {
  ctx.font = `bold ${Math.max(MIN_FONT, size)}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameState, lay: Layout, w: number): void {
  const first = state.balloons[0];
  const size = lay.hudSize;
  const portrait = lay.portrait;
  if (portrait) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, w, lay.panelH);
  }
  if (first !== undefined && state.phase !== 'title') {
    const pad = portrait ? Math.max(10, (lay.panelH - size * 2.2) / 2) : 10;
    const fill = portrait ? '#ffffff' : TEXT;
    const stroke = portrait ? PANEL : '#ffffff';
    drawText(ctx, `${first.score}`, 12, pad, size, 'left', 'top', fill, stroke);
    drawText(ctx, `×${first.mult}`, 12, pad + size * 1.2, size * 0.8, 'left', 'top', fill, stroke);
    const left = state.phase === 'playing' ? Math.ceil(ROUND_SECONDS - state.t) : state.phase === 'ready' ? ROUND_SECONDS : 0;
    drawText(ctx, `${Math.max(0, left)}`, w - 12, pad, size, 'right', 'top', fill, stroke);
  }
  if (portrait && (state.phase === 'ready' || state.phase === 'playing')) {
    const gs = Math.max(MIN_FONT, Math.min(lay.groundH * 0.2, w * 0.07));
    drawText(ctx, 'Hold here to rise', w / 2, lay.groundTop + lay.groundH / 2, gs, 'center', 'middle', '#ffffff', GROUND);
  }
}

function drawOverlay(ctx: CanvasRenderingContext2D, v: View, state: GameState, o: RenderOptions): void {
  const cx = v.w / 2;
  const cy = v.h / 2;
  const big = Math.max(MIN_FONT, 9 * v.s);
  const mid = Math.max(MIN_FONT, 4 * v.s);
  const small = Math.max(MIN_FONT, 3 * v.s);
  const again = o.touch ? 'Tap to play again' : 'Press to play again';
  switch (state.phase) {
    case 'title':
      drawText(ctx, 'CLOUDLINE', cx, cy - big, big, 'center', 'middle');
      drawText(ctx, 'Hold to rise. Let go to sink.', cx, cy + mid * 0.2, mid, 'center', 'middle');
      drawText(ctx, o.touch ? 'Tap to play' : 'Press any button', cx, cy + mid * 1.8, small, 'center', 'middle');
      break;
    case 'ready':
      drawText(ctx, 'Get ready', cx, cy - mid, big * 0.8, 'center', 'middle');
      break;
    case 'over': {
      const b = state.balloons[0];
      if (b === undefined) break;
      drawText(ctx, `Score ${b.score}`, cx, cy - big, big * 0.8, 'center', 'middle');
      drawText(ctx, `Best today ${o.best}`, cx, cy - mid * 0.1, mid, 'center', 'middle');
      const tally = gateTally(b);
      drawText(ctx, `Gates ${tally.clean} / ${tally.passed}`, cx, cy + mid * 1.3, mid, 'center', 'middle');
      if (state.t >= OVER_LOCK_SECONDS) drawText(ctx, again, cx, cy + mid * 3, small, 'center', 'middle');
      break;
    }
    case 'playing':
      if (state.t - (state.level - 1) * LEVEL_SECONDS < LEVEL_BANNER_SECONDS) {
        drawText(ctx, `Level ${state.level}`, cx, v.h / 6, big * 0.8, 'center', 'middle');
      }
      break;
  }
}

/** Draws the whole frame; w and h are CSS pixels. */
export function render(ctx: CanvasRenderingContext2D, state: GameState, w: number, h: number, held: boolean, o: RenderOptions): void {
  const lay = layout(w, h);
  const s = lay.s;
  const camX = state.phase === 'title' ? o.time * 20 : state.x;
  const v: View = { s, oy: lay.oy, w, h, camX, bx: lay.balloonX };
  ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
  drawSky(ctx, v);
  drawSkyline(ctx, v);
  if (state.phase === 'title') {
    for (let i = 0; i < 8; i++) {
      const wx = camX - 10 + ((i * 37 + 40 - (camX % 296) + 296) % 296) - 0;
      const hh = 10 + ((i * 13) % 4) * 7;
      drawCloud(ctx, v, { cx: wx + CLOUD_HALF_W, b: hh });
    }
  } else {
    for (const g of state.course.gates) {
      if (sx(v, g.x + GATE_WIDTH) < 0 || sx(v, g.x) > w) continue;
      drawBuilding(ctx, v, g.building);
    }
    for (const c of state.course.clouds) {
      if (sx(v, c.cx + CLOUD_HALF_W + 1) < 0 || sx(v, c.cx - CLOUD_HALF_W - 1) > w) continue;
      drawCloud(ctx, v, c);
    }
    state.course.stars.forEach((st, i) => {
      if (state.balloons.every((b) => b.starsTaken[i] === true)) return;
      if (sx(v, st.x) < -STAR_R * s || sx(v, st.x) > w + STAR_R * s) return;
      drawStar(ctx, sx(v, st.x), sy(v, st.y), STAR_R * s);
    });
  }
  const first = state.balloons[0];
  if (first !== undefined) drawBalloon(ctx, v, first, held && state.phase === 'playing');
  drawHud(ctx, state, lay, w);
  drawOverlay(ctx, v, state, o);
}
