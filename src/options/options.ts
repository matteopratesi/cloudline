// SPDX-License-Identifier: Apache-2.0
export const OPTIONS_KEY = 'cloudline-options-v1';

export const SPEEDS = [1, 0.75, 0.5] as const;
export type Speed = (typeof SPEEDS)[number];
export const CONTROLS = ['hold', 'switch'] as const;
export type Control = (typeof CONTROLS)[number];

export interface Options {
  readonly speed: Speed;
  readonly control: Control;
  readonly contrast: boolean;
  readonly reducedMotion: boolean;
  readonly sound: boolean;
}

export interface Preferences {
  readonly contrast: boolean;
  readonly reducedMotion: boolean;
}

/** Initial options: the system preferences decide contrast and motion. */
export function initialOptions(prefs: Preferences): Options {
  return { speed: 1, control: 'hold', contrast: prefs.contrast, reducedMotion: prefs.reducedMotion, sound: true };
}

/** Preferences of the system; anything that goes wrong means "no preference". */
export function systemPreferences(): Preferences {
  const query = (q: string): boolean => {
    try {
      return typeof matchMedia === 'function' && matchMedia(q).matches;
    } catch {
      return false;
    }
  };
  return { contrast: query('(prefers-contrast: more)'), reducedMotion: query('(prefers-reduced-motion: reduce)') };
}

function cycle<T>(list: readonly T[], v: T): T {
  const i = list.indexOf(v);
  return list[(i + 1) % list.length] as T;
}

export const nextSpeed = (o: Options): Options => ({ ...o, speed: cycle(SPEEDS, o.speed) });
export const nextControl = (o: Options): Options => ({ ...o, control: cycle(CONTROLS, o.control) });
export const toggleContrast = (o: Options): Options => ({ ...o, contrast: !o.contrast });
export const toggleReducedMotion = (o: Options): Options => ({ ...o, reducedMotion: !o.reducedMotion });
export const toggleSound = (o: Options): Options => ({ ...o, sound: !o.sound });

/** Reads stored text; every field that is not valid falls back to the initial one. */
export function parseOptions(raw: string | null, initial: Options): Options {
  if (raw === null) return initial;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return initial;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return initial;
  const d = data as Record<string, unknown>;
  const speed = SPEEDS.find((s) => s === d.speed) ?? initial.speed;
  const control = CONTROLS.find((c) => c === d.control) ?? initial.control;
  return {
    speed,
    control,
    contrast: typeof d.contrast === 'boolean' ? d.contrast : initial.contrast,
    reducedMotion: typeof d.reducedMotion === 'boolean' ? d.reducedMotion : initial.reducedMotion,
    sound: typeof d.sound === 'boolean' ? d.sound : initial.sound,
  };
}

export const serializeOptions = (o: Options): string =>
  JSON.stringify({ speed: o.speed, control: o.control, contrast: o.contrast, reducedMotion: o.reducedMotion, sound: o.sound });

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** The browser storage, or null when it is not available. */
export function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadOptions(storage: StorageLike | null, initial: Options): Options {
  if (storage === null) return initial;
  try {
    return parseOptions(storage.getItem(OPTIONS_KEY), initial);
  } catch {
    return initial;
  }
}

export function saveOptions(storage: StorageLike | null, o: Options): void {
  if (storage === null) return;
  try {
    storage.setItem(OPTIONS_KEY, serializeOptions(o));
  } catch {
    // Full or blocked storage: the game works anyway.
  }
}

export const speedLabel = (o: Options): string => `Speed: ${Math.round(o.speed * 100)}%`;
export const controlLabel = (o: Options): string => `Control: ${o.control === 'hold' ? 'hold' : 'press to switch'}`;
export const contrastLabel = (o: Options): string => `High contrast: ${o.contrast ? 'on' : 'off'}`;
export const motionLabel = (o: Options): string => `Reduced motion: ${o.reducedMotion ? 'on' : 'off'}`;
export const soundLabel = (o: Options): string => `Sound: ${o.sound ? 'on' : 'off'}`;

/** Players are not stored: they apply from the next game. */
export type Players = 1 | 2;
export const nextPlayers = (n: Players): Players => (n === 1 ? 2 : 1);
export const playersLabel = (n: Players): string => `Players: ${n}`;
