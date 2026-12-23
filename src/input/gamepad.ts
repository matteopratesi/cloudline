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

/** What the previous read saw, by pad `index` and button: `"pad:button"`. */
export interface PadMemory {
  /** Buttons that are down. */
  readonly down: ReadonlySet<string>;
  /** Buttons that were down when the memory was reset: ignored until released. */
  readonly ignored: ReadonlySet<string>;
}

export const EMPTY_PADS: PadMemory = { down: new Set(), ignored: new Set() };

type Connected = { readonly id: number; readonly buttons: readonly boolean[] };

function connectedPads(pads: readonly (PadLike | null)[]): Connected[] {
  const out: Connected[] = [];
  pads.forEach((pad, pos) => {
    if (pad !== null && pad.connected) out.push({ id: pad.index ?? pos, buttons: pad.buttons.map((b) => b.pressed) });
  });
  return out;
}

const downKeys = (pads: readonly Connected[]): Set<string> => {
  const keys = new Set<string>();
  for (const p of pads) p.buttons.forEach((on, i) => on && keys.add(`${p.id}:${i}`));
  return keys;
};

/** Memory for pads read now: whatever is down is held and pressed, and ignored until it is released. */
export function resetPads(pads: readonly (PadLike | null)[]): PadMemory {
  const down = downKeys(connectedPads(pads));
  return { down, ignored: new Set(down) };
}

/**
 * One read of the pads. A new press is a button going from up to down, tracked
 * by its pad `index` and its own number, so every button counts, even with
 * another one already down, and players changing pads do not turn a held
 * button into a press.
 */
export function readPads(
  memory: PadMemory,
  pads: readonly (PadLike | null)[],
  players: number,
): { readonly held: boolean[]; readonly presses: number[]; readonly memory: PadMemory } {
  const connected = connectedPads(pads);
  const down = downKeys(connected);
  const ignored = new Set([...memory.ignored].filter((k) => down.has(k)));
  const active = (p: Connected): string[] =>
    [...downKeys([p])].filter((k) => !ignored.has(k));
  const fresh = (p: Connected): number => active(p).filter((k) => !memory.down.has(k)).length;
  const next: PadMemory = { down, ignored };
  if (players <= 1) {
    return { held: [connected.some((p) => active(p).length > 0)], presses: [connected.reduce((n, p) => n + fresh(p), 0)], memory: next };
  }
  const slots = Array.from({ length: players }, (_, i) => connected[i]);
  return {
    held: slots.map((p) => p !== undefined && active(p).length > 0),
    presses: slots.map((p) => (p === undefined ? 0 : fresh(p))),
    memory: next,
  };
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
