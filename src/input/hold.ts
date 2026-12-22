// SPDX-License-Identifier: Apache-2.0
export const MENU_HOLD_SECONDS = 1.5;
export const SCAN_SECONDS = 1.5;

export interface HoldState {
  /** Seconds the button has been down; 0 when up. */
  readonly down: number;
  /** The menu was already opened by this press. */
  readonly opened: boolean;
}

export type HoldAction = 'none' | 'start' | 'menu';

export const INITIAL_HOLD: HoldState = { down: 0, opened: false };

/**
 * One button on the title: released before 1.5 s starts the game on release,
 * held for 1.5 s opens the menu (once), and releasing that press does nothing.
 * `dt` is real time. `tapped` is a press that began and ended between two updates.
 */
export function updateHold(prev: HoldState, held: boolean, dt: number, tapped = false): { readonly state: HoldState; readonly action: HoldAction } {
  if (held) {
    const down = prev.down + dt;
    if (!prev.opened && down >= MENU_HOLD_SECONDS - 1e-9) return { state: { down, opened: true }, action: 'menu' };
    return { state: { down, opened: prev.opened }, action: 'none' };
  }
  const action: HoldAction = (prev.down > 0 && !prev.opened) || (prev.down === 0 && tapped) ? 'start' : 'none';
  return { state: INITIAL_HOLD, action };
}

/** Item that gets the focus after `index` when scanning. */
export const nextFocus = (index: number, count: number): number => (count <= 0 ? 0 : (index + 1) % count);
