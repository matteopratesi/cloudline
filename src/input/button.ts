// SPDX-License-Identifier: Apache-2.0
import { browserPads, EMPTY_PADS, readPads, resetPads, type GetPads, type PadMemory } from './gamepad';

const IGNORED_KEYS = new Set(['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta']);
const FUNCTION_KEY = /^F([1-9]|1[0-2])$/;
const PREVENT_DEFAULT_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace']);
const RIGHT_HAND_KEYS = new Set([
  'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace',
  'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'KeyN', 'KeyM',
]);

/** Every key counts as the button, except navigation, function and modifier keys. */
export function countsAsButton(key: string): boolean {
  return !IGNORED_KEYS.has(key) && !FUNCTION_KEY.test(key);
}

/** Player (1 or 2) of a key in a two-player game, by `code`. */
export function playerOfKey(code: string): 1 | 2 {
  return RIGHT_HAND_KEYS.has(code) || code.startsWith('Numpad') ? 2 : 1;
}

/** Player index (0 or 1) of a pointer by its x position; the left half is player 1. */
export function playerOfPointer(x: number, width: number, players: number): number {
  return players >= 2 && x >= width / 2 ? 1 : 0;
}

/** Keys typed into a page control (menu, button) are not the game button. */
function fromControl(e: KeyboardEvent): boolean {
  const t = e.target;
  return typeof Element !== 'undefined' && t instanceof Element && t.closest('button, dialog') !== null;
}

export interface Button {
  /** Reads the gamepads; call once per frame. */
  poll(): void;
  /** Number of players: 1 (everything is player 1) or 2. */
  setPlayers(n: number): void;
  /** Button down, per player. */
  held(): boolean[];
  isHeld(): boolean;
  /** Presses per player since the last call; consumes them. */
  takePressCounts(): number[];
  /** One press per player since the last call; consumes them. */
  takePressedBy(): boolean[];
  /** True once per press of anybody; consumes it. */
  takePressed(): boolean;
  /** Forgets keys, pointers and pad that are down, and any pending press. */
  reset(): void;
  dispose(): void;
}

export function createButton(canvas: HTMLElement, getPads: GetPads = browserPads): Button {
  let players = 1;
  const keys: Set<string>[] = [new Set(), new Set()];
  const pointers = new Map<number, number>();
  let pad: boolean[] = [false, false];
  let padMemory: PadMemory = EMPTY_PADS;
  let pressed: number[] = [0, 0];
  const press = (p: number, n = 1): void => {
    pressed[p] = (pressed[p] ?? 0) + n;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!countsAsButton(e.key) || fromControl(e)) return;
    if (PREVENT_DEFAULT_KEYS.has(e.key)) e.preventDefault();
    if (e.repeat) return;
    const p = players >= 2 ? playerOfKey(e.code) - 1 : 0;
    keys[p]?.add(e.code);
    press(p);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    for (const k of keys) k.delete(e.code);
  };
  const onPointerDown = (e: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    const p = playerOfPointer(e.clientX - rect.left, rect.width, players);
    pointers.set(e.pointerId, p);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already be gone.
    }
    press(p);
  };
  const onPointerEnd = (e: PointerEvent): void => {
    pointers.delete(e.pointerId);
  };
  const clear = (): void => {
    for (const k of keys) k.clear();
    pointers.clear();
  };
  const onBlur = (): void => {
    clear();
    pad = [false, false];
    padMemory = resetPads(getPads());
  };
  const heldBy = (): boolean[] =>
    Array.from({ length: players }, (_, i) => (keys[i]?.size ?? 0) > 0 || [...pointers.values()].includes(i) || pad[i] === true);

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);

  return {
    poll: () => {
      const r = readPads(padMemory, getPads(), players);
      padMemory = r.memory;
      r.presses.forEach((n, i) => {
        if (n > 0) press(i, n);
      });
      pad = [r.held[0] === true, r.held[1] === true];
    },
    setPlayers: (n) => {
      players = n >= 2 ? 2 : 1;
      clear();
      pad = [false, false];
      padMemory = resetPads(getPads());
      pressed = [0, 0];
    },
    held: heldBy,
    isHeld: () => heldBy().some(Boolean),
    takePressCounts: () => {
      const p = Array.from({ length: players }, (_, i) => pressed[i] ?? 0);
      pressed = [0, 0];
      return p;
    },
    takePressedBy: () => {
      const p = Array.from({ length: players }, (_, i) => (pressed[i] ?? 0) > 0);
      pressed = [0, 0];
      return p;
    },
    takePressed: () => {
      const p = pressed.some((n) => n > 0);
      pressed = [0, 0];
      return p;
    },
    reset: () => {
      clear();
      padMemory = resetPads(getPads());
      pad = [false, false];
      pressed = [0, 0];
    },
    dispose: () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
    },
  };
}
