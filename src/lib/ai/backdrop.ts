type Color = [number, number, number];

// Average a small patch to avoid picking JPEG noise or a single grain pixel.
function sample(src: Uint8ClampedArray, w: number, h: number, x: number, y: number): Color | null {
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let row = Math.max(0, y - 2); row <= Math.min(h - 1, y + 2); row++) {
    for (let col = Math.max(0, x - 2); col <= Math.min(w - 1, x + 2); col++) {
      const i = (row * w + col) * 4;
      if (src[i + 3] < 240) continue;
      r += src[i];
      g += src[i + 1];
      b += src[i + 2];
      n++;
    }
  }
  return n ? [r / n, g / n, b / n] : null;
}

// Give brightness variation less weight on colored backdrops so a sky
// gradient remains one region. Keep luminance discrimination for gray studios.
function distance(r: number, g: number, b: number, lightnessWeight: number) {
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  return Math.max(chroma, Math.abs((r + 2 * g + b) / 4) * lightnessWeight);
}

function findBackdrop(src: Uint8ClampedArray, w: number, h: number): Color | null {
  if (Math.min(w, h) < 32) return null;
  let best: Color | null = null;
  let bestScore = 0;
  for (let side = 0; side < 4; side++) {
    const samples: Color[] = [];
    let inconsistent = 0;
    for (let k = 0; k < 40; k++) {
      const t = (k + 0.5) / 40;
      const x = side < 2 ? (side ? w - 3 : 2) : Math.floor(w * t);
      const y = side < 2 ? Math.floor(h * t) : side === 2 ? 2 : h - 3;
      const color = sample(src, w, h, x, y);
      if (!color) continue;
      samples.push(color);
      // Check just inside the border too. A narrow rim may be blurred or padded.
      const insetX = side < 2 ? Math.round((w - 1) * (side ? 0.95 : 0.05)) : x;
      const insetY = side < 2 ? y : Math.round((h - 1) * (side === 2 ? 0.05 : 0.95));
      const inside = sample(src, w, h, insetX, insetY);
      if (!inside || inside.some((value, c) => Math.abs(value - color[c]) > 14)) inconsistent++;
    }
    if (samples.length < 36 || inconsistent > 7) continue;
    // Gradients change slowly. A similar average hue can hide a textured
    // background (grass, foliage) that would leave scattered opaque islands.
    let jumps = 0;
    for (let i = 1; i < samples.length; i++) {
      if (samples[i].some((value, c) => Math.abs(value - samples[i - 1][c]) > 10)) jumps++;
    }
    if (jumps > 7) continue;
    const center: Color = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      const sorted = samples.map((rgb) => rgb[c]).sort((a, b) => a - b);
      center[c] = sorted[Math.floor(sorted.length / 2)];
    }
    const [r, g, b] = center;
    const chroma = Math.max(...center) - Math.min(...center);
    // Leave dark, low-contrast portraits to the matting model.
    if (Math.max(...center) < 110 || (chroma < 22 && Math.min(...center) < 200)) continue;
    const weight = chroma < 22 ? 1 : 0.55;
    const matches = samples.filter(([a, d, e]) => distance(a - r, d - g, e - b, weight) < 24).length;
    if (matches < 36) continue;
    // Require support on another edge, and a distinctly different subject.
    let support = 0,
      different = 0,
      transition = 0,
      centralMatches = 0;
    for (let j = 0; j < 24; j++) {
      for (let i = 0; i < 24; i++) {
        const x = Math.round((i * (w - 1)) / 23),
          y = Math.round((j * (h - 1)) / 23);
        const p = (y * w + x) * 4;
        if (src[p + 3] === 0) continue;
        const diff = distance(src[p] - r, src[p + 1] - g, src[p + 2] - b, weight);
        if (diff < 24 && (side < 2 ? j === 0 || j === 23 : i === 0 || i === 23)) support++;
        if (diff < 24 && i >= 8 && i < 16 && j >= 8 && j < 16) centralMatches++;
        if (diff > 52) different++;
        if (diff >= 24 && diff < 44) transition++;
      }
    }
    if (support < 4 || different < 30 || transition > 50) continue;
    // If opposite sides are both uniform, prefer the color that does not
    // also fill the central subject. A column can touch three frame edges.
    const score = matches + support - transition - centralMatches * 0.75;
    if (score > bestScore) {
      best = center;
      bestScore = score;
    }
  }
  return best;
}

// Compare every pixel, including enclosed openings and gaps between objects.
export function backdropMask(src: Uint8ClampedArray, w: number, h: number, pick: number | 'auto') {
  const key = pick === 'auto' ? findBackdrop(src, w, h) : sample(src, w, h, pick % w, Math.floor(pick / w));
  if (!key) return null;
  const [r, g, b] = key;
  const chroma = Math.max(...key) - Math.min(...key);
  const weight = chroma < 22 ? 1 : 0.55;
  const low = chroma < 22 ? 13 : Math.min(30, chroma * 0.76);
  const mask = new Uint8ClampedArray(w * h);
  let removed = 0,
    retained = 0;
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4;
    const diff = distance(src[p] - r, src[p + 1] - g, src[p + 2] - b, weight);
    const t = Math.max(0, Math.min(1, (diff - low) / 15));
    mask[i] = 255 * t * t * (3 - 2 * t);
    if (src[p + 3] > 0) {
      if (mask[i] < 20) removed++;
      if (mask[i] > 235) retained++;
    }
  }
  if (!removed || !retained) return null;
  if (pick === 'auto' && Math.min(removed, retained) < mask.length * 0.04) return null;
  return mask;
}
