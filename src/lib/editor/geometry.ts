export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type Rect = Point & Size;
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export function centered({ width, height }: Size, ratio: number): Rect {
  const w = ratio ? Math.max(1, Math.min(width, Math.round(height * ratio))) : width;
  const h = ratio ? Math.max(1, Math.min(height, Math.round(width / ratio))) : height;
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), width: w, height: h };
}

export function selection(a: Point, b: Point, ratio = 0): Rect {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const size = centered({ width: Math.max(1, Math.abs(dx)), height: Math.max(1, Math.abs(dy)) }, ratio);
  return {
    x: dx < 0 ? a.x - size.width : a.x,
    y: dy < 0 ? a.y - size.height : a.y,
    width: size.width,
    height: size.height,
  };
}

export function rotated({ width, height }: Size, angle: number): Size {
  const rad = (angle * Math.PI) / 180,
    c = Math.abs(Math.cos(rad)),
    s = Math.abs(Math.sin(rad));
  return {
    width: Math.ceil(width * c + height * s - 1e-8),
    height: Math.ceil(width * s + height * c - 1e-8),
  };
}

export function fit(image: Size, box: Rect, cover: boolean): Rect {
  const factor = (cover ? Math.max : Math.min)(box.width / image.width, box.height / image.height);
  const width = image.width * factor,
    height = image.height * factor;
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

export function pageLayout(image: Size, paper: string, orientation: string, margin: number) {
  const landscape = orientation === 'Auto' ? image.width > image.height : orientation === 'Landscape';
  const [a, b] = paper === 'Letter' ? [612, 792] : [595.28, 841.89];
  const [width, height] = landscape ? [b, a] : [a, b];
  const rect = fit(
    image,
    { x: margin, y: margin, width: width - 2 * margin, height: height - 2 * margin },
    false,
  );
  return { width, height, rect };
}

export function colors(r: number, g: number, b: number) {
  const hex =
    '#' +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (min + max) / 510;
  const h = d === 0 ? 0 : 60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d);
  const s = d === 0 ? 0 : d / 255 / (1 - Math.abs(2 * l - 1));
  return {
    hex,
    rgb: 'rgb(' + [r, g, b].join(', ') + ')',
    hsl:
      'hsl(' +
      (Math.round(h + 360) % 360) +
      ', ' +
      Math.round(s * 100) +
      '%, ' +
      Math.round(l * 100) +
      '%)',
  };
}

export function palette(data: Uint8ClampedArray) {
  const map = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 32) continue;
    const key = (data[i] >> 5) * 64 + (data[i + 1] >> 5) * 8 + (data[i + 2] >> 5);
    const bin = map.get(key) ?? [0, 0, 0, 0];
    for (let k = 0; k < 3; k++) bin[k] += data[i + k];
    bin[3]++;
    map.set(key, bin);
  }
  const result: ReturnType<typeof colors>[] = [];
  for (const [r, g, b, n] of [...map.values()].sort((a, b) => b[3] - a[3])) {
    result.push(colors(Math.round(r / n), Math.round(g / n), Math.round(b / n)));
    if (result.length === 8) break;
  }
  return result;
}
