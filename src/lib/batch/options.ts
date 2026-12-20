import { MAX_PIXELS } from '../worker-protocol';
import { uniqueName } from './download';

export const formats = ['webp', 'jpg', 'png', 'avif', 'ico'] as const;
export type Format = (typeof formats)[number];
export type BatchSettings = {
  formats: Format[];
  mode: 'original' | 'inside' | 'cover';
  width: number;
  height: number;
  quality: number;
  prefix: string;
};
export const defaults: BatchSettings = {
  formats: ['webp'],
  mode: 'original',
  width: 1600,
  height: 1600,
  quality: 82,
  prefix: '',
};
export type Job = { files: File[]; settings: BatchSettings };
export type Update =
  | { type: 'progress'; index: number }
  | { type: 'output'; index: number; name: string; blob: Blob; width: number; height: number }
  | { type: 'error'; index: number; message: string }
  | { type: 'done' };
export const iconSizes = [16, 32, 48, 64, 128, 256];

export function validate(s: BatchSettings) {
  if (!s.formats.length) return 'Select at least one format.';
  if (s.mode === 'original' || s.formats.every((f) => f === 'ico')) return '';
  if (![s.width, s.height].every((n) => Number.isInteger(n) && n >= 1 && n <= 16384))
    return 'Use whole pixel dimensions between 1 and 16,384.';
  if (s.mode === 'cover' && s.width * s.height > MAX_PIXELS) return 'Use a crop of 25 megapixels or less.';
  return '';
}

export function outputName(name: string, prefix: string, index: number, format: Format, used: Set<string>) {
  const stem = prefix.trim()
    ? prefix.trim() + '-' + String(index + 1).padStart(3, '0')
    : name.replace(/\.[^/.]+$/, '');
  return uniqueName(stem, format, used);
}

// ICO entries point at one PNG per resolution. Zero represents 256 pixels.
export function iconFile(frames: Blob[]) {
  if (frames.length !== iconSizes.length) throw Error('Incomplete icon set.');
  const header = new DataView(new ArrayBuffer(6 + 16 * frames.length));
  header.setUint16(2, 1, true);
  header.setUint16(4, frames.length, true);
  let offset = header.byteLength;
  frames.forEach((frame, i) => {
    const pos = 6 + 16 * i;
    header.setUint8(pos, iconSizes[i] % 256);
    header.setUint8(pos + 1, iconSizes[i] % 256);
    header.setUint16(pos + 4, 1, true);
    header.setUint16(pos + 6, 32, true);
    header.setUint32(pos + 8, frame.size, true);
    header.setUint32(pos + 12, offset, true);
    offset += frame.size;
  });
  return new Blob([header.buffer, ...frames], { type: 'image/x-icon' });
}
