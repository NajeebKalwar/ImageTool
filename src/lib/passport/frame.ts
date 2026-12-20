import type { Preset } from '../../content/passport';
import { clamp, type Rect, type Size, type Point } from '../editor/geometry';

export type Face = Point & { headHeight: number }; // midpoint of eyes and estimated crown-to-chin distance
export const eyes = 0.43;
export const maxZoom = 6;

export function move(size: Size, rect: Rect, dx: number, dy: number): Rect {
  return {
    ...rect,
    x: clamp(rect.x + dx, 0, Math.max(0, size.width - rect.width)),
    y: clamp(rect.y + dy, 0, Math.max(0, size.height - rect.height)),
  };
}

export function frame(size: Size, preset: Preset, face?: Face): Rect {
  const { width: w, height: h } = size;
  if (preset.original) return { x: 0, y: 0, width: w, height: h };
  const ratio = preset.print ? preset.print[0] / preset.print[1] : preset.width / preset.height;
  const full = Math.min(h, w / ratio);
  const height = face ? clamp(face.headHeight / preset.head, full / maxZoom, full) : full;
  const width = height * ratio;
  const x = (face?.x ?? w / 2) - width / 2;
  const y = face ? face.y - height * eyes : (h - height) / 2;
  return move(size, { x, y, width, height }, 0, 0);
}

export function zoom(size: Size, rect: Rect, full: Rect, factor: number) {
  const width = full.width / factor,
    height = full.height / factor;
  return move(size, { ...rect, width, height }, (rect.width - width) / 2, (rect.height - height) * eyes);
}

export function fileWarnings(p: Preset, size: Size, file: Blob) {
  const warnings: string[] = [];
  if (p.original) {
    if (size.width < p.width || size.height < p.height) warnings.push('Use a larger original photo.');
    if (p.id === 'uk-visa' && size.width >= size.height) warnings.push('Choose a portrait photo.');
    if (p.id === 'uk-visa' && file.type !== 'image/jpeg') warnings.push('Use an original JPEG.');
  } else if (size.width < p.width - 1 || size.height < p.height - 1)
    warnings.push('This crop enlarges the image. Use a higher-resolution photo for sharper detail.');
  if (p.maxKB && file.size > p.maxKB * 1000)
    warnings.push('The file exceeds the ' + p.maxKB + ' KB limit.');
  if (p.minKB && file.size < p.minKB * 1000)
    warnings.push('The file is below the ' + p.minKB + ' KB minimum.');
  if (p.id === 'us-visa' && file.size < (p.width * p.height * 3) / 20)
    warnings.push('JPEG compression may exceed 20:1. Try a more detailed original.');
  return warnings;
}

export const papers = { '4 × 6 in': [101.6, 152.4], A4: [210, 297] } as const;
export type Paper = keyof typeof papers;
export function sheetLayout([w, h]: [number, number], paper: Paper) {
  const [width, height] = papers[paper];
  const gap = 4,
    margin = 5;
  const cols = Math.floor((width - 2 * margin + gap) / (w + gap)),
    rows = Math.floor((height - 2 * margin + gap) / (h + gap));
  const left = (width - cols * w - (cols - 1) * gap) / 2,
    bottom = (height - rows * h - (rows - 1) * gap) / 2;
  return {
    width,
    height,
    positions: Array.from({ length: rows * cols }, (_, i) => ({
      x: left + (i % cols) * (w + gap),
      y: bottom + Math.floor(i / cols) * (h + gap),
    })),
  };
}
