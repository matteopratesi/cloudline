// SPDX-License-Identifier: Apache-2.0
import {
  CLOUD_CIRCLES, CLOUD_CORNER, CLOUD_H, CLOUD_HALF_W, FIELD_H, GATE_WIDTH, LEVEL_BANNER_SECONDS,
  LEVEL_SECONDS, NORMAL_REACH_X, OVERTIME_BANNER_SECONDS, PLAYER_GAP, ROUND_SECONDS, STAR_R,
} from '../game/config';
import type { Cloud, Rect } from '../game/course';
import type { Control } from '../options/options';
import { restartReady } from '../game/step';
import { gateTally, winnerOf, type Balloon, type GameState } from '../game/state';
import { layout, MIN_FONT, type Layout } from './layout';
import { formatPoints, TOP_SIZE } from '../scores/board';
import { drawLeaderboard } from './leaderboard';
import { drawRowColumns, measureColumns } from './rows';
import type { Score } from '../scores/score';
import type { Theme } from './theme';

export interface RenderOptions {
  readonly dpr: number;
  readonly touch: boolean;
  /** Wall-clock seconds, only for decorative motion on the title. */
  readonly time: number;
  /** Best score of today, from the archive. */
  readonly best: number;
  /** Today's top 10, best first. */
  readonly board: readonly Score[];
  /** Ids of the rows saved by the round that just ended. */
  readonly fresh: ReadonlySet<string>;
  readonly theme: Theme;
  /** Skyline and title clouds stand still. */
  readonly reducedMotion: boolean;
  /** Countdown after the menu closed in the middle of a round. */
  readonly getReady: boolean;
  /** Chosen control, for the instructions. */
  readonly control: Control;
  /** The name dialog is open over the score screen. */
  readonly naming: boolean;
  /** A demo round is on: a fixed line replaces the level banner. */
  readonly demo: boolean;
  /** The leaderboard shown after a demo round. */
  readonly demoBoard: { readonly title: string; readonly rows: readonly Score[] } | null;
}

interface View {
  readonly s: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
  readonly camX: number;
  readonly bx: number;
  readonly theme: Theme;
  readonly skyCam: number;
  readonly portrait: boolean;
  readonly panelH: number;
  readonly groundTop: number;
  readonly groundH: number;
}

const CLOUD_EDGE = 0.6;
const PANEL = '#0b1b33';
const BALL_DRAW_R = 5;

const sx = (v: View, wx: number): number => v.bx * v.s + (wx - v.camX) * v.s;
const sy = (v: View, y: number): number => v.oy + y * v.s;

function drawSky(ctx: CanvasRenderingContext2D, v: View): void {
  const g = ctx.createLinearGradient(0, 0, 0, v.h);
  g.addColorStop(0, v.theme.skyTop);
  g.addColorStop(1, v.theme.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.w, v.h);
  ctx.fillStyle = v.theme.ground;
  const top = v.oy + FIELD_H * v.s;
  ctx.fillRect(0, top, v.w, v.h - top);
}

function drawSkyline(ctx: CanvasRenderingContext2D, v: View): void {
  if (v.theme.skyline === null) return;
  const period = 16;
  const first = Math.floor((v.skyCam * 0.3) / period) - 1;
  const bottom = sy(v, FIELD_H);
  ctx.fillStyle = v.theme.skyline;
  for (let i = first; i < first + v.w / (period * v.s) + 3; i++) {
    const wx = i * period;
    const hh = 14 + (((i * 7919) % 5) + 5) % 5 * 5;
    const px = (wx - v.skyCam * 0.3) * v.s;
    ctx.fillRect(px, bottom - hh * v.s, 11 * v.s, hh * v.s);
  }
}

function drawBuilding(ctx: CanvasRenderingContext2D, v: View, r: Rect): void {
  const x = sx(v, r.x);
  const y = sy(v, r.y);
  const w = r.w * v.s;
  const h = r.h * v.s;
  ctx.fillStyle = v.theme.building;
  ctx.fillRect(x, y, w, h);
  if (v.theme.windows === null) return;
  ctx.fillStyle = v.theme.windows;
  const cell = 3.5 * v.s;
  const ww = 1.6 * v.s;
  for (let py = y + cell * 0.6; py + ww <= y + h - cell * 0.3; py += cell) {
    for (let px = x + cell * 0.6; px + ww <= x + w - cell * 0.3; px += cell) ctx.fillRect(px, py, ww, ww);
  }
}

/** Cloud: outline pass, then body pass; every shape is filled on its own. */
function drawCloud(ctx: CanvasRenderingContext2D, v: View, c: Cloud): void {
  const passes: readonly [string, number][] = v.theme.cloudOutline === null
    ? [[v.theme.cloudBody, 0]]
    : [[v.theme.cloudOutline, CLOUD_EDGE], [v.theme.cloudBody, 0]];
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

function drawStar(ctx: CanvasRenderingContext2D, v: View, cx: number, cy: number, r: number): void {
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
  ctx.fillStyle = v.theme.star;
  ctx.fill();
  if (v.theme.starOutline !== null) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = v.theme.starOutlineW * v.s;
    ctx.strokeStyle = v.theme.starOutline;
    ctx.stroke();
  }
}

function drawBalloon(ctx: CanvasRenderingContext2D, v: View, b: Balloon, held: boolean, player: number, label: boolean): void {
  const cx = (v.bx - PLAYER_GAP * player) * v.s;
  const cy = sy(v, b.y);
  const r = BALL_DRAW_R * v.s;
  ctx.save();
  ctx.globalAlpha = b.invuln > 0 && !v.theme.invulnRing ? 0.4 : 1;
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
  if (player === 0) {
    const slices = 6;
    for (let i = 0; i < slices; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e4572e' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, (i * 2 * Math.PI) / slices, ((i + 1) * 2 * Math.PI) / slices);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const bands = 6;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = v.theme.p2Bands[i % 2] as string;
      ctx.fillRect(cx - r, cy - r + (i * 2 * r) / bands, 2 * r, (2 * r) / bands + 0.5);
    }
    ctx.restore();
  }
  if (v.theme.balloonOutline !== null) {
    ctx.strokeStyle = v.theme.balloonOutline;
    ctx.lineWidth = v.theme.balloonOutlineW * v.s;
    ctx.beginPath();
    ctx.arc(cx, cy, r + ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (b.invuln > 0 && v.theme.invulnRing) {
    ctx.lineWidth = 0.8 * v.s;
    for (const [radius, color] of [[6.5, '#000000'], [7.3, '#ffffff']] as const) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * v.s, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (label) {
    const size = Math.max(MIN_FONT, 3 * v.s);
    drawText(ctx, `${player + 1}`, cx, cy - r - v.theme.balloonOutlineW * v.s - 0.5 * v.s, size, 'center', 'bottom', v.theme.text, v.theme.textOutline);
  }
}

function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign, baseline: CanvasTextBaseline, fill: string, stroke: string): void {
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

/** White text on a dark box, for the scores over the sky. */
function drawBoxed(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign): void {
  const px = Math.max(MIN_FONT, size);
  ctx.font = `bold ${px}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const tw = ctx.measureText(text).width;
  const padX = px * 0.3;
  const left = align === 'left' ? x : align === 'right' ? x - tw : x - tw / 2;
  ctx.fillStyle = PANEL;
  ctx.fillRect(left - padX, y - px * 0.1, tw + 2 * padX, px * 1.25);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y);
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameState, lay: Layout, w: number, theme: Theme, control: Control, demo: boolean): void {
  const first = state.balloons[0];
  const second = state.balloons[1];
  const size = lay.hudSize;
  const portrait = lay.portrait;
  if (portrait) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, w, lay.panelH);
  }
  if (first !== undefined && state.phase !== 'title') {
    const timed = state.phase === 'playing' || state.phase === 'ready';
    const pad = portrait ? Math.max(10, (lay.panelH - size * 2.2) / 2) : 10;
    const text = (t: string, x: number, y: number, sz: number, align: CanvasTextAlign): void => {
      if (portrait) drawText(ctx, t, x, y, sz, align, 'top', '#ffffff', PANEL);
      else drawBoxed(ctx, t, x, y, sz, align);
    };
    text(`${first.score}`, 12, pad, size, 'left');
    const multText = (b: Balloon): string => (second !== undefined && b.landed && state.phase === 'playing' ? 'Out' : `×${b.mult}`);
    text(multText(first), 12, pad + size * 1.2, size * 0.8, 'left');
    const overtime = state.phase === 'playing' && state.t >= ROUND_SECONDS;
    const clock = overtime ? `+${Math.floor(state.t - ROUND_SECONDS)}` : null;
    const left = state.phase === 'playing' ? Math.ceil(ROUND_SECONDS - state.t) : state.phase === 'ready' ? ROUND_SECONDS : 0;
    const shown = clock ?? `${Math.max(0, left)}`;
    if (second !== undefined) {
      text(`${second.score}`, w - 12, pad, size, 'right');
      text(multText(second), w - 12, pad + size * 1.2, size * 0.8, 'right');
      if (timed) text(shown, w / 2, pad, size, 'center');
    } else if (timed) {
      text(shown, w - 12, pad, size, 'right');
    }
  }
  if (portrait && !demo && (state.phase === 'ready' || state.phase === 'playing')) {
    const gs = Math.max(MIN_FONT, Math.min(lay.groundH * 0.2, w * 0.07));
    const gy = lay.groundTop + lay.groundH / 2;
    if (second === undefined) {
      drawText(ctx, control === 'switch' ? 'Press here to switch' : 'Hold here to rise', w / 2, gy, gs, 'center', 'middle', '#ffffff', theme.ground);
    } else {
      drawText(ctx, '1', w / 4, gy, gs, 'center', 'middle', '#ffffff', theme.ground);
      drawText(ctx, '2', (w * 3) / 4, gy, gs, 'center', 'middle', '#ffffff', theme.ground);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w / 2 - 1, lay.groundTop, 2, lay.groundH);
    }
  }
}

/** Room kept free at the bottom in landscape for the "Options" button (44 px tall, 12 px from the edge). */
const OPTIONS_RESERVED = 60;

interface OverSizes {
  readonly hs: number;
  readonly ms: number;
  readonly line: number;
  readonly rs: number;
  readonly rowH: number;
  readonly top: number;
  readonly bottom: number;
}

/** Sizes of the score screen scaled by `f`; `bottom` is where the restart hint ends. */
function overSizes(v: View, players: number, f: number): OverSizes {
  const big = Math.max(MIN_FONT, 9 * v.s);
  const fit = (n: number): number => Math.max(MIN_FONT, n * f);
  const hs = fit(Math.min(big * 0.8, v.h * 0.07));
  const ms = fit(Math.min(4 * v.s, v.h * 0.04, v.w * 0.06));
  const line = Math.max(MIN_FONT, ms * 0.9);
  const rs = fit(Math.min(v.h * 0.04, v.w * 0.045, 28));
  const rowH = rs * 1.4;
  const top = v.portrait ? v.panelH + 8 : v.h * 0.04 * f;
  const bottom = top + hs * 1.3 + ms * 1.3 + players * line * 1.3 + ms * 0.3 + TOP_SIZE * rowH + ms * 0.3 + line * 1.3;
  return { hs, ms, line, rs, rowH, top, bottom };
}

/** Score screen: result, best of today, gates, today's board and the restart hint, stacked from the top. */
function drawOver(ctx: CanvasRenderingContext2D, v: View, state: GameState, o: RenderOptions): void {
  if (state.balloons[0] === undefined) return;
  const many = state.balloons.length > 1;
  const win = winnerOf(state.balloons);
  const cx = v.w / 2;
  const limit = v.portrait ? v.h : v.h - OPTIONS_RESERVED;
  const rowsShown = Math.min(TOP_SIZE, o.board.length);
  let f = 1;
  let z = overSizes(v, state.balloons.length, f);
  while (f > 0.3 && z.bottom - (TOP_SIZE - rowsShown) * z.rowH > limit) {
    f -= 0.05;
    z = overSizes(v, state.balloons.length, f);
  }
  const { hs, ms, line, rs, rowH } = z;
  const dt = (text: string, y: number, size: number): void =>
    drawText(ctx, text, cx, y, size, 'center', 'top', v.theme.text, v.theme.textOutline);
  let y = z.top;
  const head = many ? (win === null ? 'Draw' : `Player ${win + 1} wins`) : `Score ${formatPoints(state.balloons[0].score)}`;
  dt(head, y, hs);
  y += hs * 1.3;
  if (!o.naming) dt(`Best today ${formatPoints(o.best)}`, y, ms);
  y += ms * 1.3;
  state.balloons.forEach((p, i) => {
    const tally = gateTally(p);
    const text = many
      ? `Player ${i + 1}: ${formatPoints(p.score)}   Gates ${tally.clean} / ${tally.passed}`
      : `Gates ${tally.clean} / ${tally.passed}`;
    dt(text, y, line);
    y += line * 1.3;
  });
  y += ms * 0.3;
  const fixed = z.bottom - TOP_SIZE * rowH;
  const room = Math.max(0, Math.floor((limit - fixed) / rowH));
  const shown = o.board.map((s, i) => ({ s, rank: i + 1 }));
  let list = shown;
  if (shown.length > room) {
    const isNew = (e: { s: Score }): boolean => o.fresh.has(e.s.id);
    let slots = Math.max(0, room - shown.filter(isNew).length);
    list = shown.filter((e) => {
      if (isNew(e)) return true;
      if (slots <= 0) return false;
      slots -= 1;
      return true;
    });
  }
  if (list.length > 0) {
    const cols = measureColumns(ctx, list.map((e) => e.s), rs);
    const marker = rs * 1.3;
    const bw = Math.min(v.w - 8, cols.total + marker + rs * 1.2);
    const left = cx - bw / 2;
    const edge = rs <= 14 ? 1.5 : 3;
    list.forEach(({ s, rank }, i) => {
      const top = y + i * rowH;
      const isNew = o.fresh.has(s.id);
      ctx.fillStyle = PANEL;
      ctx.fillRect(left, top, bw, rowH - 3);
      if (isNew) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = edge;
        ctx.strokeRect(left + edge / 2, top + edge / 2, bw - edge, rowH - 3 - edge);
        ctx.font = `bold ${rs}px system-ui, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffd23f';
        ctx.fillText('\u25BA', left + rs * 0.4, top + (rowH - 3) / 2);
      }
      drawRowColumns(ctx, rank, s, cols, left + marker, top + (rowH - 3) / 2, rs, isNew ? '#ffd23f' : '#ffffff');
    });
    y += list.length * rowH;
  }
  y += ms * 0.3;
  if (!o.naming && restartReady(state.t, state.idle)) dt(o.touch ? 'Tap to play again' : 'Press to play again', y, line);
}

function drawOverlay(ctx: CanvasRenderingContext2D, v: View, state: GameState, o: RenderOptions): void {
  const cx = v.w / 2;
  const cy = v.h / 2;
  const big = Math.max(MIN_FONT, 9 * v.s);
  const mid = Math.max(MIN_FONT, 4 * v.s);
  const small = Math.max(MIN_FONT, 3 * v.s);
  const dt = (text: string, x: number, y: number, size: number, align: CanvasTextAlign, baseline: CanvasTextBaseline): void =>
    drawText(ctx, text, x, y, size, align, baseline, v.theme.text, v.theme.textOutline);
  const again = o.touch ? 'Tap to play again' : 'Press to play again';
  const rule = o.control === 'switch' ? 'Press to rise. Press again to sink.' : 'Hold to rise. Let go to sink.';
  const start = state.balloons.length > 1
    ? (o.touch ? '1: left side   2: right side' : '1: Space   2: Enter')
    : (o.touch ? 'Tap to play' : 'Press any button');
  if (o.demoBoard !== null) {
    const area = { top: v.portrait ? v.panelH + 8 : v.h * 0.04, bottomReserve: v.portrait ? 0 : 60, opaque: false };
    drawLeaderboard(ctx, { title: o.demoBoard.title, rows: o.demoBoard.rows, fresh: new Set(), selected: null, hint: null, empty: '' }, v.w, v.h, area);
    return;
  }
  switch (state.phase) {
    case 'title':
      if (v.portrait) {
        const ground = (text: string, f: number, size: number): void =>
          drawText(ctx, text, cx, v.groundTop + v.groundH * f, size, 'center', 'middle', '#ffffff', v.theme.ground);
        const gs = Math.max(MIN_FONT, Math.min(v.groundH * 0.14, v.w * 0.05));
        drawText(ctx, 'CLOUDLINE', cx, v.panelH / 2, Math.max(MIN_FONT, Math.min(v.panelH * 0.3, v.w * 0.11)), 'center', 'middle', '#ffffff', PANEL);
        ground(rule, 0.22, gs);
        ground(start, 0.5, gs);
        ground('Hold for options', 0.78, gs);
        break;
      }
      dt('CLOUDLINE', cx, cy - big, big, 'center', 'middle');
      dt(rule, cx, cy + mid * 0.2, mid, 'center', 'middle');
      dt(start, cx, cy + mid * 1.8, small, 'center', 'middle');
      dt('Hold for options', cx, cy + mid * 2.9, small, 'center', 'middle');
      break;
    case 'ready':
      dt('Get ready', cx, cy - mid, big * 0.8, 'center', 'middle');
      break;
    case 'over':
      drawOver(ctx, v, state, o);
      break;
    case 'playing':
      if (o.getReady) dt('Get ready', cx, cy - mid, big * 0.8, 'center', 'middle');
      else if (o.demo) dt(o.touch ? 'Demo. Tap to play' : 'Demo. Press any button', cx, v.portrait ? v.oy + FIELD_H * v.s * 0.12 : v.h / 6, mid, 'center', 'middle');
      else if (state.t >= ROUND_SECONDS && state.t - ROUND_SECONDS < OVERTIME_BANNER_SECONDS) {
        const by = v.portrait ? v.oy + FIELD_H * v.s * 0.12 : v.h / 6;
        dt('Overtime', cx, by, big * 0.8, 'center', 'middle');
        dt('One hit ends it', cx, by + big * 0.8, mid, 'center', 'middle');
      } else if (state.t - (state.level - 1) * LEVEL_SECONDS < LEVEL_BANNER_SECONDS) {
        dt(`Level ${state.level}`, cx, v.portrait ? v.oy + FIELD_H * v.s * 0.12 : v.h / 6, big * 0.8, 'center', 'middle');
      }
      break;
  }
}

/** Draws the whole frame; w and h are CSS pixels. */
export function render(ctx: CanvasRenderingContext2D, state: GameState, w: number, h: number, held: readonly boolean[], o: RenderOptions): void {
  const lay = layout(w, h);
  const s = lay.s;
  const camX = state.phase === 'title' ? (o.reducedMotion ? 0 : o.time * 20) : state.x;
  const v: View = { s, oy: lay.oy, w, h, camX, bx: lay.balloonX, theme: o.theme, skyCam: o.reducedMotion ? 0 : camX,
    portrait: lay.portrait, panelH: lay.panelH, groundTop: lay.groundTop, groundH: lay.groundH };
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
      const flying = state.balloons.filter((b) => !b.landed);
      if (flying.length > 0) {
        if (flying.every((b) => b.starsTaken[i] === true)) return;
      } else if (st.x > NORMAL_REACH_X ? state.balloons.some((b) => b.starsTaken[i] === true) : state.balloons.every((b) => b.starsTaken[i] === true)) {
        // Nobody flies: a star past the normal reach stays hidden if any balloon took it.
        return;
      }
      if (sx(v, st.x) < -STAR_R * s || sx(v, st.x) > w + STAR_R * s) return;
      drawStar(ctx, v, sx(v, st.x), sy(v, st.y), STAR_R * s);
    });
  }
  const many = state.balloons.length > 1;
  state.balloons.forEach((b, i) => {
    if (many && b.landed && state.phase === 'playing') return;
    drawBalloon(ctx, v, b, held[i] === true && state.phase === 'playing', i, many);
  });
  if (o.demoBoard === null) drawHud(ctx, state, lay, w, o.theme, o.control, o.demo);
  drawOverlay(ctx, v, state, o);
}
