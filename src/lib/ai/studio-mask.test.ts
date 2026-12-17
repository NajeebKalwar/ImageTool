import { expect, it } from 'vitest';
import { studioMask } from './studio-mask';

it('retains transparent interiors, dark liquid and separate products on a gray sweep', () => {
  const width = 240,
    height = 320;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const col = x % 120;
      const inside = col >= 20 && col <= 96 && y >= 60 && y <= 250;
      const rim = inside && (col < 23 || col > 93 || y < 63 || y > 247);
      const value = rim ? 145 : inside && y > 150 && y < 200 ? 12 : 185 + y / 8;
      pixels.set([value, value, value, 255], (y * width + x) * 4);
    }
  }
  const mask = studioMask(pixels, width, height)!;
  for (const x of [60, 180]) {
    expect(mask[100 * width + x]).toBe(255);
    expect(mask[180 * width + x]).toBe(255);
  }
  expect(mask[180 * width + 120]).toBe(0);
  expect(mask[10 * width + 60]).toBe(0);
});

it('declines blank studio frames and colorful scenes', () => {
  const pixels = new Uint8ClampedArray(200 * 200 * 4).fill(255);
  expect(studioMask(pixels, 200, 200)).toBeNull();
  for (let i = 0; i < pixels.length; i += 4) pixels[i] = 0;
  expect(studioMask(pixels, 200, 200)).toBeNull();
});
