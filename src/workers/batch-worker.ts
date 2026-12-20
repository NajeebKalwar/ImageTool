import { calculateTargetDimensions } from '../lib/canvas-ops';
import { MAX_FILE_BYTES, MAX_PIXELS } from '../lib/worker-protocol';
import { fit } from '../lib/editor/geometry';
import {
  iconFile,
  iconSizes,
  outputName,
  type Job,
  type Update,
  type Format,
  type BatchSettings,
} from '../lib/batch/options';

const send = (update: Update) => self.postMessage(update);

function draw(
  image: ImageBitmap,
  width: number,
  height: number,
  mode: 'cover' | 'pad' | 'inside' | 'original',
  white = false,
) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Cannot create a canvas. Try a smaller image.');
  if (white) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
  }
  const target = { x: 0, y: 0, width, height };
  const box = mode === 'cover' || mode === 'pad' ? fit(image, target, mode === 'cover') : target;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, box.x, box.y, box.width, box.height);
  return ctx;
}

async function convert(image: ImageBitmap, s: BatchSettings, format: Format) {
  if (format === 'ico') {
    const frames: Blob[] = [];
    for (const size of iconSizes) {
      const ctx = draw(image, size, size, 'pad');
      frames.push(await ctx.canvas.convertToBlob({ type: 'image/png' }));
    }
    return { blob: iconFile(frames), width: 256, height: 256 };
  }
  const { width, height } =
    s.mode === 'original'
      ? image
      : calculateTargetDimensions(image.width, image.height, {
          width: s.width,
          height: s.height,
          fit: s.mode,
        });
  if (Math.max(width, height) > 16384 || width * height > MAX_PIXELS)
    throw Error('Reduce output dimensions to 25 MP and 16,384 px per side.');
  const ctx = draw(image, width, height, s.mode, format === 'jpg');
  try {
    const type = format === 'jpg' ? 'image/jpeg' : 'image/' + format;
    const blob =
      format === 'avif'
        ? await (await import('../lib/batch/avif')).avif(ctx.getImageData(0, 0, width, height), s.quality)
        : await ctx.canvas.convertToBlob({ type, quality: s.quality / 100 });
    if (blob.type !== type) throw Error('This browser cannot export ' + type);
    return { blob, width, height };
  } finally {
    ctx.canvas.width = 0;
  }
}

self.onmessage = async ({ data: { files, settings } }: MessageEvent<Job>) => {
  const used = new Set<string>();
  for (const [index, file] of files.entries()) {
    send({ type: 'progress', index });
    let bitmap: ImageBitmap | undefined;
    try {
      if (!['image/jpeg', 'image/png', 'image/avif', 'image/webp'].includes(file.type))
        throw Error('Unsupported input format.');
      if (!file.size || file.size > MAX_FILE_BYTES) throw Error('Choose a nonempty file up to 50 MB.');
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (bitmap.width * bitmap.height > MAX_PIXELS) throw Error('Image exceeds 25 megapixels.');
      for (const format of settings.formats) {
        try {
          const result = await convert(bitmap, settings, format);
          const name = outputName(file.name, settings.prefix, index, format, used);
          send({ type: 'output', index, name, ...result });
        } catch (e) {
          send({
            type: 'error',
            index,
            message: format.toUpperCase() + ' · ' + (e instanceof Error ? e.message : 'Export failed.'),
          });
        }
      }
    } catch (e) {
      send({ type: 'error', index, message: e instanceof Error ? e.message : 'Cannot open this image.' });
    } finally {
      bitmap?.close();
    }
  }
  send({ type: 'done' });
};
