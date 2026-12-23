// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  contrastLabel, controlLabel, nextPlayers, playersLabel, initialOptions, loadOptions, motionLabel, nextControl, nextSpeed, OPTIONS_KEY,
  parseOptions, saveOptions, serializeOptions, speedLabel, toggleContrast, toggleReducedMotion, toggleSound, soundLabel,
} from './options';

const init = initialOptions({ contrast: false, reducedMotion: false });

describe('options', () => {
  it('starts from the system preferences', () => {
    const o = initialOptions({ contrast: true, reducedMotion: true });
    expect(o).toEqual({ speed: 1, control: 'hold', contrast: true, reducedMotion: true, sound: true });
  });
  it('cycles speed 1, 0.75, 0.5 and back', () => {
    const a = nextSpeed(init);
    const b = nextSpeed(a);
    expect([a.speed, b.speed, nextSpeed(b).speed]).toEqual([0.75, 0.5, 1]);
  });
  it('switches control and toggles the flags', () => {
    expect(nextControl(init).control).toBe('switch');
    expect(nextControl(nextControl(init)).control).toBe('hold');
    expect(toggleContrast(init).contrast).toBe(true);
    expect(toggleReducedMotion(init).reducedMotion).toBe(true);
  });
  it('labels', () => {
    expect(speedLabel(init)).toBe('Speed: 100%');
    expect(speedLabel(nextSpeed(init))).toBe('Speed: 75%');
    expect(controlLabel(init)).toBe('Control: hold');
    expect(controlLabel(nextControl(init))).toBe('Control: press to switch');
    expect(contrastLabel(init)).toBe('High contrast: off');
    expect(motionLabel(toggleReducedMotion(init))).toBe('Reduced motion: on');
  });
  it('players toggle between 1 and 2 and are not stored', () => {
    expect(nextPlayers(1)).toBe(2);
    expect(nextPlayers(2)).toBe(1);
    expect(playersLabel(2)).toBe('Players: 2');
    expect(serializeOptions(init)).not.toContain('players');
  });
  it('round-trips through the stored text', () => {
    const o = { speed: 0.5, control: 'switch', contrast: true, reducedMotion: true, sound: false } as const;
    expect(parseOptions(serializeOptions(o), init)).toEqual(o);
  });
  it('replaces every invalid value with the initial one', () => {
    const initial = initialOptions({ contrast: true, reducedMotion: false });
    expect(parseOptions(null, initial)).toEqual(initial);
    expect(parseOptions('not json', initial)).toEqual(initial);
    expect(parseOptions('[1]', initial)).toEqual(initial);
    expect(parseOptions('null', initial)).toEqual(initial);
    expect(parseOptions('{"speed":2,"control":"x","contrast":"yes","reducedMotion":1}', initial)).toEqual(initial);
    expect(parseOptions('{"speed":0.75,"control":"nope","contrast":false}', initial)).toEqual({
      ...initial, speed: 0.75, contrast: false,
    });
  });
  it('sound is on by default, toggles, and a stored text without it means on', () => {
    expect(init.sound).toBe(true);
    expect(toggleSound(init).sound).toBe(false);
    expect(soundLabel(init)).toBe('Sound: on');
    expect(soundLabel(toggleSound(init))).toBe('Sound: off');
    expect(parseOptions('{"speed":0.5,"control":"hold","contrast":false,"reducedMotion":false}', init).sound).toBe(true);
    expect(parseOptions('{"sound":false}', init).sound).toBe(false);
    expect(parseOptions('{"sound":"no"}', init).sound).toBe(true);
  });
  it('works without a usable storage', () => {
    expect(loadOptions(null, init)).toEqual(init);
    const broken = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('full'); },
    };
    expect(loadOptions(broken, init)).toEqual(init);
    expect(() => saveOptions(broken, init)).not.toThrow();
    expect(() => saveOptions(null, init)).not.toThrow();
  });
  it('saves and loads with the v1 key', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const o = nextSpeed(init);
    saveOptions(storage, o);
    expect([...store.keys()]).toEqual([OPTIONS_KEY]);
    expect(loadOptions(storage, init)).toEqual(o);
  });
});
