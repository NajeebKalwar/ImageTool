import { describe, it, expect } from 'vitest';
import { unzipSync } from 'fflate';
import { archive, uniqueName } from './download';
import { defaults, outputName, validate, iconFile, iconSizes } from './options';

describe('batch image exports', () => {
  it('keeps a common sequence number across formats', () => {
    const used = new Set<string>();
    expect(outputName('IMG.01.jpeg', ' catalog ', 1, 'avif', used)).toBe('catalog-002.avif');
    expect(outputName('IMG.01.jpeg', ' catalog ', 1, 'jpg', used)).toBe('catalog-002.jpg');
    expect(outputName('IMG.01.jpeg', '', 1, 'png', used)).toBe('IMG.01.png');
  });
  it('produces safe, case-insensitively unique filenames', () => {
    const used = new Set<string>();
    expect(uniqueName('CON', 'jpg', used)).toBe('_CON.jpg');
    expect(uniqueName('con', 'jpg', used)).toBe('_con-2.jpg');
    expect(uniqueName('../photo', 'jpg', used)).toBe('_photo.jpg');
  });
  it('rejects invalid dimensions only for outputs that use them', () => {
    expect(validate({ ...defaults, formats: [] })).toBeTruthy();
    expect(validate({ ...defaults, width: 0, mode: 'inside' })).toBeTruthy();
    expect(validate({ ...defaults, width: 10000, height: 5000, mode: 'cover' })).toBeTruthy();
    expect(validate({ ...defaults, width: 0, mode: 'cover', formats: ['ico'] })).toBe('');
  });
  it('preserves both copies of a duplicate in ZIP downloads', async () => {
    const zip = await archive([
      { name: 'photo.png', blob: new Blob(['one']) },
      { name: 'photo.png', blob: new Blob(['two']) },
    ]);
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    expect(Object.keys(files)).toEqual(['photo.png', 'photo-2.png']);
    expect(new TextDecoder().decode(files['photo-2.png'])).toBe('two');
  });
  it('writes matching icon directory lengths, sizes and offsets', async () => {
    const frames = iconSizes.map((n) => new Blob([new Uint8Array(n)]));
    const data = new DataView(await iconFile(frames).arrayBuffer());
    expect(data.getUint16(2, true)).toBe(1);
    expect(data.getUint16(4, true)).toBe(6);
    let offset = 6 + 16 * frames.length;
    for (const [i, size] of iconSizes.entries()) {
      const pos = 6 + 16 * i;
      expect(data.getUint8(pos) || 256).toBe(size);
      expect(data.getUint32(pos + 8, true)).toBe(size);
      expect(data.getUint32(pos + 12, true)).toBe(offset);
      offset += size;
    }
    expect(offset).toBe(data.byteLength);
  });
});
