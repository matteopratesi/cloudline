// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { countsAsButton, playerOfKey, playerOfPointer } from './button';
import { anyPadButton, padsByPlayer, readPads, resetPads, EMPTY_PADS } from './gamepad';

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

describe('playerOfKey', () => {
  it('gives the right-hand keys to player 2', () => {
    const two = ['Enter', 'NumpadEnter', 'Numpad0', 'Numpad5', 'NumpadAdd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace',
      ...'YUIOPHJKLNM'.split('').map((c) => `Key${c}`)];
    for (const c of two) expect(playerOfKey(c), c).toBe(2);
  });
  it('gives everything else, space included, to player 1', () => {
    const one = ['Space', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB',
      'Digit1', 'Digit0', 'ShiftLeft', 'Comma', 'Period', 'Slash', 'Semicolon', 'Quote', 'Minus', 'Equal', 'Delete'];
    for (const c of one) expect(playerOfKey(c), c).toBe(1);
  });
});

describe('playerOfPointer', () => {
  it('splits the screen in two halves only with two players', () => {
    expect(playerOfPointer(10, 400, 2)).toBe(0);
    expect(playerOfPointer(199, 400, 2)).toBe(0);
    expect(playerOfPointer(200, 400, 2)).toBe(1);
    expect(playerOfPointer(390, 400, 1)).toBe(0);
  });
});

describe('padsByPlayer', () => {
  const down = { connected: true, buttons: [{ pressed: true }] };
  const up = { connected: true, buttons: [{ pressed: false }] };
  const gone = { connected: false, buttons: [{ pressed: true }] };
  it('one player: any pad', () => {
    expect(padsByPlayer([up, down], 1)).toEqual([true]);
    expect(padsByPlayer([], 1)).toEqual([false]);
  });
  it('two players: first connected pad is player 1, second is player 2', () => {
    expect(padsByPlayer([null, down, up], 2)).toEqual([true, false]);
    expect(padsByPlayer([up, gone, down], 2)).toEqual([false, true]);
    expect(padsByPlayer([down], 2)).toEqual([true, false]);
  });
});

describe('readPads', () => {
  const pad = (index: number, down: boolean | boolean[], connected = true) => ({
    index, connected, buttons: (Array.isArray(down) ? down : [down]).map((pressed) => ({ pressed })),
  });
  it('a new press is up to down of the same pad', () => {
    let r = readPads(EMPTY_PADS, [pad(0, false)], 1);
    expect(r.presses).toEqual([0]);
    r = readPads(r.memory, [pad(0, true)], 1);
    expect(r.presses).toEqual([1]);
    expect(r.held).toEqual([true]);
    r = readPads(r.memory, [pad(0, true)], 1);
    expect(r.presses).toEqual([0]);
  });
  it('a pad that disconnects does not make the other one press again', () => {
    let r = readPads(EMPTY_PADS, [pad(0, false), pad(1, false)], 2);
    r = readPads(r.memory, [pad(0, false), pad(1, true)], 2);
    expect(r.presses).toEqual([0, 1]);
    r = readPads(r.memory, [pad(0, false, false), pad(1, true)], 2);
    expect(r.held).toEqual([true, false]);
    expect(r.presses).toEqual([0, 0]);
  });
  it('a second button counts while the first is still down', () => {
    let r = readPads(EMPTY_PADS, [pad(0, [false, false])], 1);
    r = readPads(r.memory, [pad(0, [true, false])], 1);
    expect(r.presses).toEqual([1]);
    r = readPads(r.memory, [pad(0, [true, true])], 1);
    expect(r.presses).toEqual([1]);
    expect(r.held).toEqual([true]);
    r = readPads(r.memory, [pad(0, [true, true])], 1);
    expect(r.presses).toEqual([0]);
  });
  it('several buttons in the same read all count', () => {
    const r = readPads(EMPTY_PADS, [pad(0, [true, true, true])], 1);
    expect(r.presses).toEqual([3]);
  });
  it('two pads with one player: both presses count', () => {
    const r = readPads(EMPTY_PADS, [pad(0, true), pad(1, true)], 1);
    expect(r.presses).toEqual([2]);
    const two = readPads(EMPTY_PADS, [pad(0, true), pad(1, [false, true])], 2);
    expect(two.presses).toEqual([1, 1]);
  });
  it('after reset a button already down is ignored until released', () => {
    const mem = resetPads([pad(0, [true, false])]);
    let r = readPads(mem, [pad(0, [true, false])], 1);
    expect(r.held).toEqual([false]);
    expect(r.presses).toEqual([0]);
    r = readPads(r.memory, [pad(0, [true, true])], 1);
    expect(r.held).toEqual([true]);
    expect(r.presses).toEqual([1]);
    r = readPads(r.memory, [pad(0, [false, true])], 1);
    r = readPads(r.memory, [pad(0, [true, true])], 1);
    expect(r.presses).toEqual([1]);
  });
});
