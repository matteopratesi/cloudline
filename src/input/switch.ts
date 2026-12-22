// SPDX-License-Identifier: Apache-2.0
/** Control "switch": every press flips between rising and sinking. Takes a press count (or yes/no). */
export const nextSwitchHeld = (held: boolean, presses: boolean | number): boolean => {
  const n = typeof presses === 'number' ? presses : presses ? 1 : 0;
  return n % 2 === 1 ? !held : held;
};
