// SPDX-License-Identifier: Apache-2.0
export interface PadLike {
  /** Slot of the pad in the browser list; falls back to the position in the array. */
  readonly index?: number;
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

/** What the previous read saw, by pad `index`. */
export interface PadMemory {
  /** Pads with a button down. */
  readonly down: ReadonlySet<number>;
  /** Pads that were down when the memory was reset: ignored until released. */
  readonly ignored: ReadonlySet<number>;
}

export const EMPTY_PADS: PadMemory = { down: new Set(), ignored: new Set() };

type Connected = { readonly id: number; readonly down: boolean };

function connectedPads(pads: readonly (PadLike | null)[]): Connected[] {
  const out: Connected[] = [];
  pads.forEach((pad, pos) => {
    if (pad !== null && pad.connected) out.push({ id: pad.index ?? pos, down: isDown(pad) });
  });
  return out;
}

/** Memory for pads read now: whatever is down is held and pressed, and ignored until it is released. */
export function resetPads(pads: readonly (PadLike | null)[]): PadMemory {
  const down = new Set(connectedPads(pads).filter((p) => p.down).map((p) => p.id));
  return { down, ignored: new Set(down) };
}

/**
 * One read of the pads. A new press is a pad going from up to down, tracked by
 * its own `index`, so players changing pads do not turn a held button into a press.
 */
export function readPads(
  memory: PadMemory,
  pads: readonly (PadLike | null)[],
  players: number,
): { readonly held: boolean[]; readonly presses: boolean[]; readonly memory: PadMemory } {
  const connected = connectedPads(pads);
  const down = new Set(connected.filter((p) => p.down).map((p) => p.id));
  const ignored = new Set([...memory.ignored].filter((id) => down.has(id)));
  const active = (p: Connected | undefined): boolean => p !== undefined && p.down && !ignored.has(p.id);
  const fresh = (p: Connected | undefined): boolean => active(p) && p !== undefined && !memory.down.has(p.id);
  const next: PadMemory = { down, ignored };
  if (players <= 1) {
    return { held: [connected.some(active)], presses: [connected.some(fresh)], memory: next };
  }
  const slots = Array.from({ length: players }, (_, i) => connected[i]);
  return { held: slots.map(active), presses: slots.map(fresh), memory: next };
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
