// SPDX-License-Identifier: Apache-2.0
export interface Theme {
  readonly skyTop: string;
  readonly skyBottom: string;
  /** Far skyline; null when it is not drawn. */
  readonly skyline: string | null;
  readonly ground: string;
  readonly building: string;
  /** Windows of the buildings; null when there are none. */
  readonly windows: string | null;
  readonly cloudBody: string;
  readonly cloudOutline: string | null;
  readonly star: string;
  readonly starOutline: string | null;
  /** In world units. */
  readonly starOutlineW: number;
  readonly text: string;
  readonly textOutline: string;
  readonly balloonOutline: string | null;
  /** In world units. */
  readonly balloonOutlineW: number;
  /** Invulnerable balloon: false fades it, true keeps it opaque and draws a ring around it. */
  readonly invulnRing: boolean;
  /** The two bands of player 2's balloon. */
  readonly p2Bands: readonly [string, string];
}

export const NORMAL_THEME: Theme = {
  skyTop: '#8fd3ff',
  skyBottom: '#e8f6ff',
  skyline: '#b9d4ea',
  ground: '#3d5a40',
  building: '#2f3e5c',
  windows: '#ffd86b',
  cloudBody: '#ffffff',
  cloudOutline: '#4a5a70',
  star: '#ffd23f',
  starOutline: '#4a5a70',
  starOutlineW: 0.4,
  text: '#0b1b33',
  textOutline: '#ffffff',
  balloonOutline: null,
  balloonOutlineW: 0,
  invulnRing: false,
  p2Bands: ['#2f6fde', '#ffffff'],
};

export const CONTRAST_THEME: Theme = {
  skyTop: '#000000',
  skyBottom: '#000000',
  skyline: null,
  ground: '#4a4a4a',
  building: '#ffd86b',
  windows: null,
  cloudBody: '#ffffff',
  cloudOutline: null,
  star: '#00e5ff',
  starOutline: null,
  starOutlineW: 0,
  text: '#ffffff',
  textOutline: '#000000',
  balloonOutline: '#ffffff',
  balloonOutlineW: 0.6,
  invulnRing: true,
  p2Bands: ['#4da3ff', '#000000'],
};

export const themeFor = (contrast: boolean): Theme => (contrast ? CONTRAST_THEME : NORMAL_THEME);

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const lin = (c: number): number => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
