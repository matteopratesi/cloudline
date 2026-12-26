// SPDX-License-Identifier: Apache-2.0
export const FIELD_H = 90;
export const MIN_VIEW_W = 120;
export const BALLOON_SCREEN_X = 30;
export const BALLOON_R = 4;
/** Player 2 flies this far behind player 1. */
export const PLAYER_GAP = 12;
export const START_X = 30;
export const START_Y = 45;
export const VMAX = 40;
export const LIFT = 120;
export const SINK = 80;
export const ROUND_SECONDS = 45;
export const SPEED_START = 30;
export const SPEED_END = 45;
export const FIRST_GATE_X = 120;
export const GATE_SPACING = 40;
export const GATE_WIDTH = 14;
export const GAP_START = 38;
export const GAP_END = 28;
export const MARGIN = 6;
export const REACH_FACTOR = 0.35;
export const COURSE_LENGTH = ROUND_SECONDS * (SPEED_START + SPEED_END) / 2 + 200;
// Where a normal round ends: the start x plus the distance covered in ROUND_SECONDS.
export const NORMAL_REACH_X = START_X + ROUND_SECONDS * (SPEED_START + SPEED_END) / 2;
export const STAR_R = 2;
export const GATE_POINTS = 10;
export const STAR_POINTS = 5;
export const MULT_MAX = 5;
export const STREAK_FOR_MULT = 3;
export const INVULNERABLE_SECONDS = 1.5;
export const READY_SECONDS = 1.5;
export const OVER_LOCK_SECONDS = 2;
export const OVER_QUIET_SECONDS = 0.6;
export const OVER_TO_TITLE_SECONDS = 20;
export const LEVEL_SECONDS = 15;
export const LEVELS = 3;
export const LEVEL_BANNER_SECONDS = 1.5;
export const EXTRA_CLOUD_CHANCE: readonly number[] = [0.25, 0.5, 0.85];
export const CLOUD_HALF_W = 11;
export const CLOUD_H = 6;
export const CLOUD_CORNER = 3;
export const CLOUD_MIN_B = 8;
export const CLOUD_CLEARANCE = 4;
/** Circles of a cloud: offset from (cx, b) and radius. */
export const CLOUD_CIRCLES: readonly { readonly dx: number; readonly dy: number; readonly r: number }[] = [
  { dx: -6, dy: -6, r: 5 },
  { dx: 0.5, dy: -8.5, r: 6.5 },
  { dx: 6.5, dy: -6, r: 4.5 },
];
/** Longest overtime, in seconds. */
export const OVERTIME_SECONDS = 45;
/** Overtime speed gain, in units/s per second. */
export const OVERTIME_ACCEL = 2;
/** Gap at the end of the overtime ramp. */
export const OVERTIME_GAP_END = 18;
/** Seconds of overtime to reach `OVERTIME_GAP_END`. */
export const OVERTIME_GAP_SECONDS = 30;
export const OVERTIME_BANNER_SECONDS = 2;
/** Whole path: the round plus the ground covered in a full overtime from `SPEED_END`. */
export const TOTAL_LENGTH = COURSE_LENGTH + SPEED_END * OVERTIME_SECONDS + OVERTIME_ACCEL * OVERTIME_SECONDS ** 2 / 2;
