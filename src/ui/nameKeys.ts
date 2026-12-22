// SPDX-License-Identifier: Apache-2.0
export type NameMode = 'scan' | 'type';

export type NameAction =
  | { readonly kind: 'activate' }
  | { readonly kind: 'type'; readonly char: string }
  | { readonly kind: 'confirm' }
  | { readonly kind: 'skip' }
  | { readonly kind: 'none' };

const NONE: NameAction = { kind: 'none' };

/**
 * What a key does in the name dialog. While the focus scans, Space, Enter and Tab pick the focused
 * entry and the first letter or digit starts typing; once typing, Enter confirms, Escape skips and
 * everything else (space included) is written by the text field itself.
 */
export function nameKey(mode: NameMode, key: string, repeat: boolean): NameAction {
  if (key === 'Escape') return repeat ? NONE : { kind: 'skip' };
  if (mode === 'type') return key === 'Enter' && !repeat ? { kind: 'confirm' } : NONE;
  if (key === ' ' || key === 'Enter' || key === 'Tab') return repeat ? NONE : { kind: 'activate' };
  if (/^[A-Za-z0-9]$/.test(key)) return { kind: 'type', char: key.toUpperCase() };
  return NONE;
}
