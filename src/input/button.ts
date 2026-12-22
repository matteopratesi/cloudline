// SPDX-License-Identifier: Apache-2.0
import { anyPadButton, browserPads, type GetPads } from './gamepad';

const IGNORED_KEYS = new Set(['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta']);
const FUNCTION_KEY = /^F([1-9]|1[0-2])$/;
const PREVENT_DEFAULT_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** Every key counts as the button, except navigation, function and modifier keys. */
export function countsAsButton(key: string): boolean {
  return !IGNORED_KEYS.has(key) && !FUNCTION_KEY.test(key);
}

/** Keys typed into a page control (menu, button) are not the game button. */
function fromControl(e: KeyboardEvent): boolean {
  const t = e.target;
  return typeof Element !== 'undefined' && t instanceof Element && t.closest('button, dialog') !== null;
}

export interface Button {
  /** Reads the gamepads; call once per frame. */
  poll(): void;
  isHeld(): boolean;
  /** Forgets keys, pointers and pad that are down, and any pending press. */
  reset(): void;
  /** True once per press; consumes it. */
  takePressed(): boolean;
  dispose(): void;
}

export function createButton(canvas: HTMLElement, getPads: GetPads = browserPads): Button {
  const keys = new Set<string>();
  const pointers = new Set<number>();
  let pad = false;
  let pressed = false;

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!countsAsButton(e.key) || fromControl(e)) return;
    if (PREVENT_DEFAULT_KEYS.has(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    pressed = true;
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    keys.delete(e.code);
  };
  const onPointerDown = (e: PointerEvent): void => {
    pointers.add(e.pointerId);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already be gone.
    }
    pressed = true;
  };
  const onPointerEnd = (e: PointerEvent): void => {
    pointers.delete(e.pointerId);
  };
  const onBlur = (): void => {
    keys.clear();
    pointers.clear();
    pad = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);

  return {
    poll: () => {
      const now = anyPadButton(getPads());
      if (now && !pad) pressed = true;
      pad = now;
    },
    isHeld: () => keys.size > 0 || pointers.size > 0 || pad,
    reset: () => {
      keys.clear();
      pointers.clear();
      pad = anyPadButton(getPads());
      pressed = false;
    },
    takePressed: () => {
      const p = pressed;
      pressed = false;
      return p;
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
