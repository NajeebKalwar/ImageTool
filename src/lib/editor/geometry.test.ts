import { describe, expect, it } from 'vitest';
import { centered, selection, rotated, fit, pageLayout, colors, palette } from './geometry';
import { dimensions, initial, type Photo } from './render';

describe('local editors', () => {
  const image = { width: 800, height: 600 };
  it('centers a square and preserves all pixels in free mode', () => {
    expect(centered(image, 1)).toEqual({ x: 100, y: 0, width: 600, height: 600 });
    expect(centered(image, 0)).toEqual({ x: 0, y: 0, ...image });
  });
  it('anchors a constrained reverse drag at the starting corner', () => {
    expect(selection({ x: 350, y: 240 }, { x: 50, y: 40 }, 1)).toEqual({
      x: 150,
      y: 40,
      width: 200,
      height: 200,
    });
  });
  it('avoids rounding artifacts at right angles', () => {
    expect(rotated(image, 270)).toEqual({ width: 600, height: 800 });
    expect(rotated(image, 180)).toEqual(image);
    expect(rotated(image, -45)).toEqual({ width: 990, height: 990 });
  });
  it('centers fitted and clipped tiles', () => {
    const box = { x: 10, y: 20, width: 120, height: 120 };
    expect(fit(image, box, true)).toEqual({ x: -10, y: 20, width: 160, height: 120 });
    expect(fit(image, box, false)).toEqual({ x: 10, y: 35, width: 120, height: 90 });
  });
  it('includes borders and partial rows in collage size', () => {
    expect(dimensions('collage', Array<Photo>(3), initial, centered(image, 0))).toEqual({
      width: 1244,
      height: 1244,
    });
  });
  it('orients each PDF page and keeps photos inside the margins', () => {
    const page = pageLayout(image, 'Letter', 'Auto', 36);
    expect(page).toEqual({ width: 792, height: 612, rect: { x: 36, y: 36, width: 720, height: 540 } });
    expect(pageLayout(image, 'A4', 'Portrait', 0).width).toBeLessThan(600);
  });
  it('formats hue wraparound and grayscale', () => {
    expect(colors(255, 0, 255)).toEqual({
      hex: '#FF00FF',
      rgb: 'rgb(255, 0, 255)',
      hsl: 'hsl(300, 100%, 50%)',
    });
    expect(colors(128, 128, 128).hsl).toBe('hsl(0, 0%, 50%)');
  });
  it('ignores transparent pixels and ranks grouped colors by count', () => {
    const pixels = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 255, 255, 255, 0, 0, 255, 253, 0, 0, 255]);
    expect(palette(pixels).map((c) => c.hex)).toEqual(['#FE0000', '#0000FF']);
  });
});
