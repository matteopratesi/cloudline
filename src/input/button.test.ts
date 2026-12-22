// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { countsAsButton } from './button';
import { anyPadButton } from './gamepad';

describe('countsAsButton', () => {
  it('accepts ordinary keys', () => {
    for (const k of [' ', 'ArrowUp', 'a', 'Enter', 'Backspace', '1', 'F13']) expect(countsAsButton(k)).toBe(true);
  });
  it('rejects Tab, Escape, F1-F12 and modifiers', () => {
    const rejected = ['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)];
    for (const k of rejected) expect(countsAsButton(k)).toBe(false);
  });
});

describe('anyPadButton', () => {
  it('sees any button of any connected pad', () => {
    const up = { connected: true, buttons: [{ pressed: false }, { pressed: true }] };
    const idle = { connected: true, buttons: [{ pressed: false }] };
    const gone = { connected: false, buttons: [{ pressed: true }] };
    expect(anyPadButton([null, idle, up])).toBe(true);
    expect(anyPadButton([null, idle, gone])).toBe(false);
    expect(anyPadButton([])).toBe(false);
  });
});
