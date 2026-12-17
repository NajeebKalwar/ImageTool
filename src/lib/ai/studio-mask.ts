// A smooth, neutral studio sweep can show through transparent objects.
// Use closed contours instead of keying away every matching interior pixel.
export function studioMask(src: Uint8ClampedArray, width: number, height: number) {
  if (Math.min(width, height) < 96) return null;
  // Reject non-studio scenes before allocating a working image.
  for (let k = 0; k < 24; k++) {
    const offset = Math.floor(((k + 0.5) * height) / 24) * width;
    for (const x of [2, width - 3]) {
      const p = (offset + x) * 4;
      if (
        src[p + 3] !== 255 ||
        src[p + 1] < 125 ||
        Math.abs(src[p] - src[p + 1]) + Math.abs(src[p + 1] - src[p + 2]) > 15
      )
        return null;
    }
  }
  const scale = Math.max(1, Math.max(width, height) / 900);
  const w = Math.round(width / scale),
    h = Math.round(height / scale);
  const gray = new Uint8Array(w * h);
  let neutral = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * width) / w),
        x1 = Math.floor(((x + 1) * width) / w);
      const y0 = Math.floor((y * height) / h),
        y1 = Math.floor(((y + 1) * height) / h);
      let sum = 0;
      for (let row = y0; row < y1; row++) {
        for (let col = x0; col < x1; col++) {
          const p = (row * width + col) * 4;
          sum += src[p + 1];
        }
      }
      gray[y * w + x] = Math.round(sum / ((x1 - x0) * (y1 - y0)));
      const p = (y0 * width + x0) * 4;
      if (Math.abs(src[p] - src[p + 1]) + Math.abs(src[p + 1] - src[p + 2]) < 12 && src[p + 3] === 255)
        neutral++;
    }
  }
  if (neutral < w * h * 0.95) return null;
  const edge = new Uint8Array(w * h);
  let rim = 0,
    good = 0;
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const p = y * w + x;
      const dx = Math.abs(gray[p + 1] + gray[p + 2] - gray[p - 1] - gray[p - 2]);
      const dy = Math.abs(gray[p + w] + gray[p + 2 * w] - gray[p - w] - gray[p - 2 * w]);
      if (dx > 10 || dy > 14) edge[p] = 1;
      if (x < w * 0.06 || x >= w * 0.94 || y < h * 0.06 || y >= h * 0.94) {
        rim++;
        if (!edge[p] && gray[p] > 130) good++;
      }
    }
  }
  if (good < rim * 0.985) return null;
  const radius = Math.max(2, Math.round(Math.min(w, h) * 0.009));
  const closed = morph(edge, w, h, radius, true);
  const queue = new Int32Array(w * h);
  // Flood from outside. Only closed regions and their boundaries survive.
  let head = 0,
    end = 0;
  function visit(i: number) {
    if (closed[i] !== 0) return;
    closed[i] = 2;
    queue[end++] = i;
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  while (head < end) {
    const i = queue[head++];
    if (i % w) visit(i - 1);
    if (i % w < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  for (let i = 0; i < closed.length; i++) closed[i] = Number(closed[i] !== 2);
  const mask = morph(closed, w, h, radius + 1, false);
  // Drop isolated noise, retaining separate products of meaningful size.
  let area = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== 1) continue;
    head = 0;
    end = 1;
    queue[0] = i;
    mask[i] = 2;
    while (head < end) {
      const p = queue[head++];
      for (const next of [p - w, p + w, p - 1, p + 1]) {
        if (mask[next] !== 1 || (Math.abs(next - p) === 1 && Math.floor(p / w) !== Math.floor(next / w)))
          continue;
        mask[next] = 2;
        queue[end++] = next;
      }
    }
    if (end < w * h * 0.002) {
      for (let j = 0; j < end; j++) mask[queue[j]] = 0;
    } else area += end;
  }
  if (area < w * h * 0.035 || area > w * h * 0.85) return null;
  for (let i = 0; i < mask.length; i++) mask[i] = Number(mask[i] === 2);
  // Remove thin noise spurs, then bridge local gaps along near-vertical rims.
  const clean = morph(morph(mask, w, h, 2, false), w, h, 2, true);
  // Preserve thin vertical structures that an opening can break.
  for (let i = 3 * w; i < mask.length - 3 * w; i++) {
    if (mask[i] && mask[i - 3 * w] && mask[i + 3 * w]) clean[i] = 1;
  }
  for (const step of [1, -1]) {
    const sides = new Int32Array(h).fill(-1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (clean[y * w + (step === 1 ? x : w - 1 - x)]) {
          sides[y] = x;
          break;
        }
      }
    }
    for (let y = 1; y < h; y++) {
      const start = sides[y - 1];
      if (start < 0 || sides[y] - start < 4 || Math.abs(sides[Math.max(0, y - 6)] - start) > 5) continue;
      for (let j = y + 1; j < Math.min(h, y + Math.round(h * 0.11)); j++) {
        if (sides[j] < 0 || sides[j] - start > w * 0.07) break;
        if (
          Math.abs(sides[Math.min(h - 1, j + 6)] - sides[j]) > 3 ||
          sides[j - 1] - sides[j] < 2 ||
          Math.abs(sides[j] - start) > w * 0.04
        )
          continue;
        for (let row = y; row < j; row++) {
          const x0 = Math.round(start + ((sides[j] - start) * (row - y + 1)) / (j - y + 1));
          for (let x = x0; x < sides[row]; x++) clean[row * w + (step === 1 ? x : w - 1 - x)] = 1;
        }
        y = j;
        break;
      }
    }
  }
  // Smooth the binary outline before magnification to reduce stair steps.
  // A narrow transition keeps the silhouette sharp at the original size.
  const coverage = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      coverage[i] =
        (4 * clean[i] +
          2 * (clean[i - w] + clean[i + w] + clean[i - 1] + clean[i + 1]) +
          clean[i - w - 1] +
          clean[i - w + 1] +
          clean[i + w - 1] +
          clean[i + w + 1]) /
        16;
    }
  }
  // Interpolate the silhouette back onto the original pixel grid.
  const full = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const sy = Math.max(0, ((y + 0.5) * h) / height - 0.5);
    const y0 = Math.floor(sy),
      y1 = Math.min(h - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < width; x++) {
      const sx = Math.max(0, ((x + 0.5) * w) / width - 0.5);
      const x0 = Math.floor(sx),
        x1 = Math.min(w - 1, x0 + 1);
      const fx = sx - x0;
      const top = coverage[y0 * w + x0] * (1 - fx) + coverage[y0 * w + x1] * fx;
      const bottom = coverage[y1 * w + x0] * (1 - fx) + coverage[y1 * w + x1] * fx;
      full[y * width + x] = 255 * (top * (1 - fy) + bottom * fy - 0.25) * 2;
    }
  }
  return full;
}

function morph(src: Uint8Array, w: number, h: number, r: number, dilate: boolean) {
  const stride = w + 1;
  const sums = new Uint32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const t = Math.max(0, y - r),
      b = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - r),
        right = Math.min(w, x + r + 1);
      const n =
        sums[b * stride + right] - sums[t * stride + right] - sums[b * stride + l] + sums[t * stride + l];
      out[y * w + x] = Number(dilate ? n > 0 : n === (b - t) * (right - l));
    }
  }
  return out;
}
