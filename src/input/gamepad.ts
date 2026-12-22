// SPDX-License-Identifier: Apache-2.0
export interface PadLike {
  readonly connected: boolean;
  readonly buttons: readonly { readonly pressed: boolean }[];
}

export type GetPads = () => readonly (PadLike | null)[];

const isDown = (pad: PadLike): boolean => pad.buttons.some((b) => b.pressed);

/** True when any button of any connected pad is down. */
export function anyPadButton(pads: readonly (PadLike | null)[]): boolean {
  return pads.some((pad) => pad !== null && pad.connected && isDown(pad));
}

/**
 * Button state per player. With one player every pad counts for player 1;
 * with two the first connected pad is player 1 and the second is player 2.
 */
export function padsByPlayer(pads: readonly (PadLike | null)[], players: number): boolean[] {
  if (players <= 1) return [anyPadButton(pads)];
  const connected = pads.filter((p): p is PadLike => p !== null && p.connected);
  return Array.from({ length: players }, (_, i) => {
    const pad = connected[i];
    return pad !== undefined && isDown(pad);
  });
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
