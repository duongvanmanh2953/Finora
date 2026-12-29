import { describe, expect, it } from 'vitest';
import { getPercentChangeColor } from './finance';

describe('Percentage direction colours', () => {
  it('keeps increases green and decreases red across the former magnitude thresholds', () => {
    expect(getPercentChangeColor(6).color).toBe('#237A45');
    expect(getPercentChangeColor(6.1)).toEqual(getPercentChangeColor(6));
    expect(getPercentChangeColor(-6).color).toBe('#B33444');
    expect(getPercentChangeColor(-6.1)).toEqual(getPercentChangeColor(-6));
    expect(getPercentChangeColor(0).color).toBe('#626861');
  });
  it('uses the same direction palette at every magnitude in dark mode', () => {
    expect(getPercentChangeColor(20, true)).toEqual(getPercentChangeColor(2, true));
    expect(getPercentChangeColor(-20, true)).toEqual(getPercentChangeColor(-2, true));
    const colors = [-20, 0, 20].map(value => getPercentChangeColor(value, true));
    expect(new Set(colors.map(color => color.color)).size).toBe(3);
    for (const color of colors) expect(color.bgColor).not.toBe(color.color);
  });
});
