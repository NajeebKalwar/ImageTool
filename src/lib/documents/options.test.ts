import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { convert } from './convert';
import { defaults, joinText, pageNumbers } from './options';

describe('document tools', () => {
  it('selects all pages by default', () => {
    expect(pageNumbers(' ', 3)).toEqual([1, 2, 3]);
  });
  it('keeps the requested order without duplicating overlapping pages', () => {
    expect(pageNumbers('4, 1 - 2, 2, 5', 5)).toEqual([4, 1, 2, 5]);
  });
  it.each(['-1', '0', '4', '3 - 2', '2,,3', '2.2', '2-999999999'])(
    'rejects invalid page selection %s',
    (range) => {
      expect(() => pageNumbers(range, 3)).toThrow();
    },
  );
  it('keeps line breaks when converting PDF text to Word paragraphs', () => {
    const span = (str: string, y: number, hasEOL = false) => ({
      str,
      transform: [12, 0, 0, 12, 30, y],
      hasEOL,
    });
    expect(
      joinText([span('First ', 92), span('row', 92, true), span('Second', 72), span('Third', 52)]),
    ).toBe('First row\nSecond\nThird');
  });
  async function sample(widths: number[]) {
    const doc = await PDFDocument.create();
    widths.forEach((w) => doc.addPage([w, 300]));
    return new File([new Uint8Array(await doc.save())], 'test.pdf', { type: 'application/pdf' });
  }
  it('merges source pages in the chosen file order', async () => {
    const files = [await sample([310, 340]), await sample([270])];
    const output = await convert('merge-pdf', files, defaults, () => {}, new AbortController().signal);
    const doc = await PDFDocument.load(await output.blob.arrayBuffer());
    expect(doc.getPages().map((p) => p.getWidth())).toEqual([310, 340, 270]);
  });
  it('exports requested pages and ignores unselected ones', async () => {
    const output = await convert(
      'split-pdf',
      [await sample([115, 124, 133])],
      { ...defaults, range: '3,1' },
      () => {},
      new AbortController().signal,
    );
    const doc = await PDFDocument.load(await output.blob.arrayBuffer());
    expect(doc.getPages().map((p) => p.getWidth())).toEqual([133, 115]);
  });
});
