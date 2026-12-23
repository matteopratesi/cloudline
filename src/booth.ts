// SPDX-License-Identifier: Apache-2.0
import type { Phase } from './game/state';

/** Seconds an open menu waits for input in booth mode before it resets everything. */
export const MENU_IDLE_SECONDS = 30;

export type BoothEvent = 'over-to-title' | 'demo-start' | 'replay' | 'menu-abandoned';

/** Booth options reset in these cases only; whoever plays again at once keeps their options. */
export function resetsOptions(booth: boolean, event: BoothEvent): boolean {
  return booth && event !== 'replay';
}

/** The event a step of the real game produced, if any. */
export function boothEvent(prev: Phase, next: Phase): BoothEvent | null {
  if (prev !== 'over') return null;
  if (next === 'title') return 'over-to-title';
  return next === 'ready' ? 'replay' : null;
}

/** Seconds the open menu has gone without input. */
export function nextMenuIdle(idle: number, dt: number, active: boolean): number {
  return active ? 0 : idle + dt;
}

export const menuAbandoned = (idle: number): boolean => idle >= MENU_IDLE_SECONDS;
