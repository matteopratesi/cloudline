// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { CONTRAST_THEME, contrastRatio, NORMAL_THEME, themeFor } from './theme';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });
});

describe.each([['normal', NORMAL_THEME], ['high contrast', CONTRAST_THEME]])('%s theme', (_name, theme) => {
  for (const [end, sky] of [['top', theme.skyTop], ['bottom', theme.skyBottom]] as const) {
    it(`has 3:1 on the ${end} of the sky`, () => {
      expect(contrastRatio(theme.building, sky)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.cloudOutline ?? theme.cloudBody, sky)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.starOutline ?? theme.star, sky)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.text, sky)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe('themeFor', () => {
  it('picks the theme and follows the table', () => {
    expect(themeFor(false)).toBe(NORMAL_THEME);
    expect(themeFor(true)).toBe(CONTRAST_THEME);
    expect(CONTRAST_THEME).toMatchObject({
      skyTop: '#000000', skyBottom: '#000000', skyline: null, building: '#ffd86b', windows: null,
      cloudBody: '#ffffff', cloudOutline: null, star: '#00e5ff', ground: '#4a4a4a', text: '#ffffff',
      textOutline: '#000000', balloonOutline: '#ffffff', balloonOutlineW: 0.6, p2Bands: ['#4da3ff', '#000000'],
    });
    expect(NORMAL_THEME).toMatchObject({ p2Bands: ['#2f6fde', '#ffffff'], starOutline: '#4a5a70', starOutlineW: 0.4 });
  });
});
