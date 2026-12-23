// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { nameKey } from './nameKeys';

describe('nameKey', () => {
  it('scanning: space, enter and tab pick the focused entry', () => {
    for (const k of [' ', 'Enter', 'Tab']) expect(nameKey('scan', k, false)).toEqual({ kind: 'activate' });
    expect(nameKey('scan', ' ', true)).toEqual({ kind: 'none' });
  });
  it('scanning: the first letter or digit starts typing and is written', () => {
    expect(nameKey('scan', 'a', false)).toEqual({ kind: 'type', char: 'A' });
    expect(nameKey('scan', '7', false)).toEqual({ kind: 'type', char: '7' });
    expect(nameKey('scan', 'ArrowUp', false)).toEqual({ kind: 'none' });
    expect(nameKey('scan', '-', false)).toEqual({ kind: 'none' });
  });
  it('typing: enter confirms, escape skips, space is written by the field', () => {
    expect(nameKey('type', 'Enter', false)).toEqual({ kind: 'confirm' });
    expect(nameKey('type', 'Escape', false)).toEqual({ kind: 'skip' });
    expect(nameKey('type', ' ', false)).toEqual({ kind: 'none' });
    expect(nameKey('type', 'a', false)).toEqual({ kind: 'none' });
    expect(nameKey('type', 'Enter', true)).toEqual({ kind: 'none' });
  });
  it('escape skips while scanning too, once', () => {
    expect(nameKey('scan', 'Escape', false)).toEqual({ kind: 'skip' });
    expect(nameKey('scan', 'Escape', true)).toEqual({ kind: 'none' });
  });
  it('an accented first letter counts as its plain letter while scanning', () => {
    expect(nameKey('scan', '\u00C9', false)).toEqual({ kind: 'type', char: 'E' });
    expect(nameKey('scan', '\u00E7', false)).toEqual({ kind: 'type', char: 'C' });
    expect(nameKey('scan', '\u00DF', false)).toEqual({ kind: 'none' });
  });
  it('Enter while composing does not confirm', () => {
    expect(nameKey('type', 'Enter', false, true)).toEqual({ kind: 'none' });
    expect(nameKey('type', 'Enter', false, false)).toEqual({ kind: 'confirm' });
  });
});
