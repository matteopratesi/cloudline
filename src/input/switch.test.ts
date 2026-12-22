// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { nextSwitchHeld } from './switch';

describe('nextSwitchHeld', () => {
  it('flips on every press and keeps its value otherwise', () => {
    let held = false;
    const seen: boolean[] = [];
    for (const p of [false, true, false, false, true, true]) {
      held = nextSwitchHeld(held, p);
      seen.push(held);
    }
    expect(seen).toEqual([false, true, true, true, false, true]);
  });
  it('counts presses: two in one step flip twice', () => {
    expect(nextSwitchHeld(false, 2)).toBe(false);
    expect(nextSwitchHeld(false, 3)).toBe(true);
    expect(nextSwitchHeld(true, 0)).toBe(true);
    expect(nextSwitchHeld(true, 1)).toBe(false);
  });
});
