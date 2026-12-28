import { describe, expect, it } from 'vitest';
import { getPercentChangeColor } from './finance';

describe('Percentage direction and magnitude colours', () => {
  it('uses green up to 6%, purple above 6%, red down to -6%, and cyan below -6%', () => {
    expect(getPercentChangeColor(6).color).toBe('#237A45');
    expect(getPercentChangeColor(6.1).color).toBe('#7041AD');
    expect(getPercentChangeColor(-6).color).toBe('#B33444');
    expect(getPercentChangeColor(-6.1).color).toBe('#087384');
    expect(getPercentChangeColor(0).color).toBe('#626861');
  });
  it('keeps all four levels distinct in dark mode with paired surfaces', () => {
    const colors = [-20, -2, 0, 2, 20].map(value => getPercentChangeColor(value, true));
    expect(new Set(colors.map(color => color.color)).size).toBe(5);
    for (const color of colors) expect(color.bgColor).not.toBe(color.color);
  });
});
