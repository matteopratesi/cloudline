// SPDX-License-Identifier: Apache-2.0
export interface PadLike {
  readonly connected: boolean;
  readonly buttons: readonly { readonly pressed: boolean }[];
}

export type GetPads = () => readonly (PadLike | null)[];

/** True when any button of any connected pad is down. */
export function anyPadButton(pads: readonly (PadLike | null)[]): boolean {
  return pads.some((pad) => pad !== null && pad.connected && pad.buttons.some((b) => b.pressed));
}

export function browserPads(): readonly (PadLike | null)[] {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      return Array.from(navigator.getGamepads());
    }
  } catch {
    // Fall through to no pads.
  }
  return [];
}
