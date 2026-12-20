import { GlobalWorkerOptions, getDocument, type PDFPageProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Worker as OcrWorker } from 'tesseract.js';
import { pageNumbers, joinText, type Options, types } from './options';
import type { UtilityId } from '../../content/utilities';
import { archive } from '../batch/download';
import { surface, encode } from '../editor/render';
GlobalWorkerOptions.workerSrc = workerUrl;

async function raster(page: PDFPageProxy, limit: number) {
  const original = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: limit / Math.max(original.width, original.height) });
  const ctx = surface(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvas: ctx.canvas, viewport }).promise;
  return ctx.canvas;
}

export async function readDocument(
  id: UtilityId,
  file: File,
  s: Options,
  progress: (label: string) => void,
  signal: AbortSignal,
) {
  let worker: OcrWorker | undefined;
  let label = '';
  async function recognize(canvas: HTMLCanvasElement) {
    if (!worker) {
      progress('Loading text recognition…');
      const { createWorker, OEM } = await import('tesseract.js');
      const base = location.origin + '/engines/ocr';
      worker = await createWorker(s.lang, OEM.LSTM_ONLY, {
        workerPath: base + '/worker.min.js',
        workerBlobURL: false,
        corePath: base,
        langPath: base,
        gzip: false,
        logger: ({ status, progress: fraction }) => {
          if (status === 'recognizing text')
            progress(label + 'Reading text · ' + Math.round(100 * fraction) + '%');
        },
      });
    }
    signal.throwIfAborted();
    return (await worker.recognize(canvas)).data.text.trim();
  }
  const texts: string[] = [];
  const images: { name: string; blob: Blob }[] = [];
  let deck: import('pptxgenjs').default | undefined;
  let ratio = 1;
  const pdf = file.name.toLowerCase().endsWith('.pdf');
  const task = pdf
    ? getDocument({
        data: await file.arrayBuffer(),
        cMapUrl: location.origin + '/engines/pdf/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: location.origin + '/engines/pdf/standard_fonts/',
        wasmUrl: location.origin + '/engines/pdf/wasm/',
        useWorkerFetch: true,
        maxImageSize: 25000000,
      })
    : null;
  try {
    if (!task) {
      const bitmap = await createImageBitmap(file);
      try {
        const scale = Math.min(2, 2400 / Math.max(bitmap.width, bitmap.height));
        const ctx = surface(
          Math.max(1, Math.round(bitmap.width * scale)),
          Math.max(1, Math.round(bitmap.height * scale)),
        );
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.drawImage(bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height);
        texts.push(await recognize(ctx.canvas));
      } finally {
        bitmap.close();
      }
    } else {
      const doc = await task.promise;
      const pages = pageNumbers(s.range, doc.numPages);
      if (id === 'pdf-to-ppt') {
        const { default: Slides } = await import('pptxgenjs');
        deck = new Slides();
        deck.author = 'ImageTool';
      }
      for (const [i, num] of pages.entries()) {
        signal.throwIfAborted();
        label = 'Page ' + num + ' (' + (i + 1) + ' of ' + pages.length + ') · ';
        progress(label + 'Preparing…');
        const page = await doc.getPage(num);
        let canvas: HTMLCanvasElement | undefined;
        try {
          if (deck) {
            canvas = await raster(page, 1800);
            const aspect = canvas.width / canvas.height;
            if (!i) {
              ratio = Math.min(3, Math.max(0.4, aspect));
              deck.defineLayout({ name: 'Pages', width: 10 * ratio, height: 10 });
              deck.layout = 'Pages';
            }
            const w = Math.min(10 * ratio, 10 * aspect),
              h = w / aspect;
            deck.addSlide().addImage({
              data: canvas.toDataURL('image/jpeg', 0.93),
              x: (10 * ratio - w) / 2,
              y: (10 - h) / 2,
              w,
              h,
            });
          } else if (id === 'pdf-to-image') {
            canvas = await raster(page, 2000);
            images.push({
              name: 'page-' + num + '.' + s.format,
              blob: await encode(canvas, s.format === 'png' ? 'image/png' : 'image/jpeg'),
            });
          } else {
            let text = id === 'pdf-to-word' ? joinText((await page.getTextContent()).items) : '';
            if (!text) {
              canvas = await raster(page, 2200);
              text = await recognize(canvas);
            }
            texts.push(text);
          }
        } finally {
          if (canvas) canvas.width = 0;
          page.cleanup();
        }
      }
    }
    signal.throwIfAborted();
    progress('Preparing your download…');
    if (deck)
      return { blob: (await deck.write({ outputType: 'blob', compression: true })) as Blob, ext: 'pptx' };
    if (images.length)
      return images.length === 1
        ? { blob: images[0].blob, ext: s.format }
        : { blob: await archive(images), ext: 'zip' };
    if (!texts.some((t) => t.trim()))
      throw Error('No text found. Try a sharper photo or a different language.');
    if (id === 'image-to-text') {
      const text = texts.join('\n\n');
      return { blob: new Blob([text], { type: 'text/plain' }), ext: 'txt', text };
    }
    const { Document, Paragraph, Packer } = await import('docx');
    const docx = new Document({
      sections: texts.map((t) => ({
        children: t.split(/\r?\n/).map(
          (line) =>
            new Paragraph({
              text: line,
              bidirectional: /^[\s\d]*[\u0600-\u06ff]/.test(line),
              spacing: { after: 50 },
            }),
        ),
      })),
    });
    const output = await Packer.toBlob(docx);
    return {
      blob: new Blob([output], { type: types.word }),
      ext: 'docx',
      notes: texts.some((t) => !t) ? ['Some pages had no readable text.'] : [],
    };
  } finally {
    await worker?.terminate();
    await task?.destroy();
  }
}
