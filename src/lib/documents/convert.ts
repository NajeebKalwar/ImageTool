import type { UtilityId } from '../../content/utilities';
import { pageNumbers, type Options, types } from './options';
import { surface } from '../editor/render';

export type Output = { blob: Blob; ext: string; notes?: string[]; text?: string };
async function compress(file: File, kb: number, signal: AbortSignal): Promise<Output> {
  if (!Number.isInteger(kb) || kb < 1 || kb > 50000) throw Error('Enter a limit between 1 and 50,000 KB.');
  const image = await createImageBitmap(file);
  try {
    let scale = Math.min(
      1,
      Math.sqrt(12000000 / (image.width * image.height)),
      8192 / Math.max(image.width, image.height),
    );
    for (let step = 0; step < 23; step++) {
      const w = Math.max(1, Math.round(image.width * scale)),
        h = Math.max(1, Math.round(image.height * scale));
      const ctx = surface(w, h);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(image, 0, 0, w, h);
      let low = 0.42,
        high = 0.96,
        best: Blob | undefined;
      for (let i = 0; i < 8; i++) {
        signal.throwIfAborted();
        const quality = i === 0 ? low : (low + high) / 2;
        const blob = await new Promise<Blob | null>((resolve) =>
          ctx.canvas.toBlob(resolve, 'image/jpeg', quality),
        );
        if (!blob) throw Error('Cannot encode this image. Try a smaller photo.');
        if (blob.size <= kb * 1000) {
          best = blob;
          low = quality;
        } else if (!i) break;
        else high = quality;
      }
      ctx.canvas.width = 0;
      if (best)
        return {
          blob: best,
          ext: 'jpg',
          notes: [w + ' × ' + h + ' px · ' + best.size.toLocaleString() + ' bytes'],
        };
      scale *= 0.8;
    }
    throw Error('Try a higher file size limit.');
  } finally {
    image.close();
  }
}
export async function convert(
  id: UtilityId,
  files: File[],
  s: Options,
  progress: (label: string) => void,
  signal: AbortSignal,
): Promise<Output> {
  const file = files[0];
  if (id === 'qr-code-generator') {
    const { toCanvas } = await import('qrcode');
    const canvas = await toCanvas(s.qr.trim(), { margin: 4, width: 900, errorCorrectionLevel: 'M' });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('Could not create the QR image.');
    return { blob, ext: 'png' };
  }
  if (id === 'compress-to-kb') return compress(file, s.kb, signal);
  if (id === 'word-to-pdf' || id === 'ppt-to-pdf') {
    const { officePdf } = await import('./office');
    return { ...(await officePdf(file, id === 'word-to-pdf', progress)), ext: 'pdf' };
  }
  if (id === 'split-pdf' || id === 'merge-pdf') {
    const { PDFDocument } = await import('pdf-lib');
    const result = await PDFDocument.create();
    for (const [i, source] of files.entries()) {
      signal.throwIfAborted();
      progress('Opening PDF ' + (i + 1) + ' of ' + files.length);
      const doc = await PDFDocument.load(await source.arrayBuffer());
      const pages = pageNumbers(id === 'split-pdf' ? s.range : '', doc.getPageCount()).map((n) => n - 1);
      for (const page of await result.copyPages(doc, pages)) result.addPage(page);
    }
    return {
      blob: new Blob([new Uint8Array(await result.save())], { type: types.pdf }),
      ext: 'pdf',
      notes: [result.getPageCount() + (result.getPageCount() === 1 ? ' page' : ' pages')],
    };
  }
  const { readDocument } = await import('./read');
  return readDocument(id, file, s, progress, signal);
}
