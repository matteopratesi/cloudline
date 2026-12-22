// SPDX-License-Identifier: Apache-2.0
/** Control "switch": every press flips between rising and sinking. */
export const nextSwitchHeld = (held: boolean, pressed: boolean): boolean => (pressed ? !held : held);
