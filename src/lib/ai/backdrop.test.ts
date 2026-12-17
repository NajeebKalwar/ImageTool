import { describe, expect, it } from 'vitest';
import { backdropMask } from './backdrop';

function fixture(color: (x: number, y: number) => number[]) {
  const pixels = new Uint8ClampedArray(100 * 100 * 4);
  for (let i = 0; i < 10000; i++) pixels.set([...color(i % 100, Math.floor(i / 100)), 255], i * 4);
  return pixels;
}

describe('Background color detection', () => {
  it('keeps edge-touching architecture and clears sky in enclosed openings', () => {
    const image = fixture((x, y) =>
      x < 24 || (x > 65 && x < 85 && y > 12 && y < 65)
        ? [140 + 0.46 * y, 170 + 0.34 * y, 192 + 0.26 * y]
        : [215, 172, 105],
    );
    const mask = backdropMask(image, 100, 100, 'auto')!;
    expect(mask[0]).toBe(0);
    expect(mask[9900]).toBe(0);
    expect(mask[3575]).toBe(0);
    expect(mask[9950]).toBe(255);
    expect(mask[99]).toBe(255);
  });

  it.each([
    [255, 255, 255],
    [25, 220, 70],
  ])('preserves separate objects on a uniform backdrop (%i, %i, %i)', (r, g, b) => {
    const image = fixture((x, y) =>
      y > 15 && y < 85 && ((x > 10 && x < 30) || (x > 60 && x < 80)) ? [100, 20, 150] : [r, g, b],
    );
    const mask = backdropMask(image, 100, 100, 'auto')!;
    expect([mask[5020], mask[5040], mask[5070]]).toEqual([255, 0, 255]);
  });

  it('leaves a dark portrait to the model unless the background is explicitly picked', () => {
    const image = fixture((x, y) => (x > 25 && x < 75 && y > 10 ? [160, 110, 80] : [12, 12, 12]));
    expect(backdropMask(image, 100, 100, 'auto')).toBeNull();
    const mask = backdropMask(image, 100, 100, 0)!;
    expect(mask[0]).toBe(0);
    expect(mask[5050]).toBe(255);
  });

  it('declines empty and ambiguous scenes', () => {
    expect(
      backdropMask(
        fixture(() => [255, 255, 255]),
        100,
        100,
        'auto',
      ),
    ).toBeNull();
    expect(
      backdropMask(
        fixture((x, y) => [x * 2, y * 2, 50]),
        100,
        100,
        'auto',
      ),
    ).toBeNull();
  });
});

it('defers textured grass to AI even when most pixels have similar hues', () => {
  const pixels = fixture((x, y) => {
    if (x > 30 && x < 70 && y > 20) return [80, 75, 85];
    const v = (Math.floor(y / 8) + Math.floor(x / 8)) % 2 ? 18 : -18;
    return [105 + v, 162 + v, 76 + v];
  });
  expect(backdropMask(pixels, 100, 100, 'auto')).toBeNull();
  expect(backdropMask(pixels, 100, 100, 0)).not.toBeNull();
});
