import { SCREEN_BACKGROUND } from './screenBackground';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const tailwind = require('../../tailwind.config.js') as { theme: { extend: { colors: { surface: { DEFAULT: string } } } } };

describe('SCREEN_BACKGROUND (E4)', () => {
  it('tailwind surface token değeriyle aynı', () => {
    expect(SCREEN_BACKGROUND.toLowerCase()).toBe(tailwind.theme.extend.colors.surface.DEFAULT.toLowerCase());
  });
});
