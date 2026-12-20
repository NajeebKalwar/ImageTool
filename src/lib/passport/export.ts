import type { Preset } from '../../content/passport';
import type { Rect } from '../editor/geometry';
import { surface } from '../editor/render';
import { sheetLayout, type Paper } from './frame';

export function paint(ctx: CanvasRenderingContext2D, bitmap: ImageBitmap, r: Rect) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, r.x, r.y, r.width, r.height, 0, 0, width, height);
}

export async function jpeg(bitmap: ImageBitmap, rect: Rect, p: Preset) {
  if (p.original) throw Error('This application requires the original file.');
  const { canvas } = surface(p.width, p.height);
  paint(canvas.getContext('2d')!, bitmap, rect);
  const encode = (q: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) =>
          b?.type === 'image/jpeg'
            ? resolve(b)
            : reject(Error('JPEG export failed. Try a different browser.')),
        'image/jpeg',
        q,
      ),
    );
  const limit = (p.maxKB ?? Infinity) * 1000;
  let result = await encode(0.96);
  if (
    result.size < (p.minKB ?? 0) * 1000 ||
    (p.id === 'us-visa' && result.size < (p.width * p.height * 3) / 20)
  ) {
    result = await encode(1);
  }
  if (result.size > limit) {
    let low = 0.45,
      high = 1;
    result = await encode(low);
    for (let i = 0; i < 6; i++) {
      const q = (low + high) / 2;
      const next = await encode(q);
      if (next.size <= limit) {
        low = q;
        result = next;
      } else high = q;
    }
  }
  return result;
}

export async function printSheet(blob: Blob, mm: [number, number], paper: Paper) {
  const { PDFDocument, grayscale } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(await blob.arrayBuffer());
  const layout = sheetLayout(mm, paper);
  const pt = 72 / 25.4;
  const page = doc.addPage([layout.width * pt, layout.height * pt]);
  const [width, height] = mm.map((n) => n * pt);
  for (const pos of layout.positions) {
    const x = pos.x * pt,
      y = pos.y * pt;
    page.drawImage(image, { x, y, width, height });
    // Place short trim marks in the gutter, outside the photo.
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        const a = x + (dx > 0 ? width : 0),
          b = y + (dy > 0 ? height : 0);
        for (const [u, v] of [
          [dx, 0],
          [0, dy],
        ]) {
          page.drawLine({
            start: { x: a + u, y: b + v },
            end: { x: a + u * 5, y: b + v * 5 },
            thickness: 0.4,
            color: grayscale(0.38),
          });
        }
      }
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}
