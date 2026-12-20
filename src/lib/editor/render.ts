import type { EditorKind } from '../../content/editors';
import { MAX_FILE_BYTES, MAX_PIXELS } from '../worker-protocol';
import { fit, pageLayout, rotated, type Rect, type Size } from './geometry';

export type Photo = Size & { file: File; bitmap: ImageBitmap; thumb: string };
export const initial = {
  angle: 0,
  tilt: 0,
  flipX: false,
  flipY: false,
  text: 'Your name',
  ink: '#ffffff',
  opacity: 80,
  size: 23,
  position: 8,
  strength: 18,
  solid: false,
  areas: [] as Rect[],
  paper: 'A4',
  orientation: 'Auto',
  margin: 24,
  cols: 2,
  tile: 600,
  shape: 1,
  gap: 12,
  border: 16,
  background: '#ffffff',
  cover: true,
};
export type Settings = typeof initial;

export function surface(width: number, height: number) {
  if (width * height > MAX_PIXELS || Math.max(width, height) > 16384 || Math.min(width, height) < 1)
    throw Error('Choose a smaller size. The canvas limit is 25 megapixels and 16,384 px per side.');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Your browser could not create a drawing surface.');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

export async function openPhoto(file: File, multi = false): Promise<Photo> {
  if (
    !['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(file.type) ||
    file.size > MAX_FILE_BYTES
  )
    throw Error('Choose PNG, JPEG, WebP or AVIF images up to 50 MB each.');
  let bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = bitmap;
  try {
    if (width * height > MAX_PIXELS)
      throw Error(file.name + ' exceeds 25 megapixels. Resize the image first.');
    if (multi && Math.max(width, height) > 1200) {
      const scale = 1200 / Math.max(width, height);
      const small = await createImageBitmap(bitmap, {
        resizeWidth: Math.max(1, Math.round(width * scale)),
        resizeHeight: Math.max(1, Math.round(height * scale)),
        resizeQuality: 'high',
      });
      bitmap.close();
      bitmap = small;
    }
    const thumb = surface(72, 72);
    const r = fit(bitmap, { x: 0, y: 0, width: 72, height: 72 }, true);
    thumb.drawImage(bitmap, r.x, r.y, r.width, r.height);
    return { file, width, height, bitmap, thumb: thumb.canvas.toDataURL() };
  } catch (error) {
    bitmap.close();
    throw error;
  }
}

export function dimensions(kind: EditorKind, photos: Photo[], s: Settings, crop: Rect) {
  const first = photos[0];
  if (kind === 'crop') return crop;
  if (kind === 'rotate') return rotated(first, s.angle + s.tilt);
  if (kind === 'collage') {
    const cols = Math.min(s.cols, photos.length),
      rows = Math.ceil(photos.length / cols);
    return {
      width: s.tile * cols + (cols - 1) * s.gap + 2 * s.border,
      height: Math.round(s.tile / s.shape) * rows + (rows - 1) * s.gap + 2 * s.border,
    };
  }
  if (kind === 'pdf') return pageLayout(first, s.paper, s.orientation, s.margin);
  return first;
}

export function render(
  canvas: HTMLCanvasElement,
  kind: EditorKind,
  photos: Photo[],
  s: Settings,
  crop: Rect,
  logo: Photo | null,
  preview: boolean,
  white = false,
) {
  const first = photos[0];
  const { width, height } = preview && kind === 'crop' ? first : dimensions(kind, photos, s, crop);
  if (!preview && (width * height > MAX_PIXELS || Math.max(width, height) > 16384))
    throw Error('Output too large. Reduce the tile size or input dimensions.');
  const scale = preview ? Math.min(1, 1200 / Math.max(width, height)) : 1;
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable. Try a smaller file.');
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.imageSmoothingQuality = 'high';
  if (white || kind === 'pdf' || kind === 'collage') {
    ctx.fillStyle = kind === 'collage' ? s.background : '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  if (kind === 'collage') {
    const cols = Math.min(s.cols, photos.length),
      h = Math.round(s.tile / s.shape);
    photos.forEach(({ bitmap }, i) => {
      const box = {
        x: s.border + (i % cols) * (s.tile + s.gap),
        y: s.border + Math.floor(i / cols) * (h + s.gap),
        width: s.tile,
        height: h,
      };
      const dest = fit(bitmap, box, s.cover);
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.width, box.height);
      ctx.clip();
      ctx.drawImage(bitmap, dest.x, dest.y, dest.width, dest.height);
      ctx.restore();
    });
    return;
  }
  if (kind === 'pdf') {
    const r = pageLayout(first, s.paper, s.orientation, s.margin).rect;
    ctx.drawImage(first.bitmap, r.x, r.y, r.width, r.height);
    return;
  }
  if (kind === 'rotate') {
    ctx.translate(width / 2, height / 2);
    ctx.scale(s.flipX ? -1 : 1, s.flipY ? -1 : 1);
    ctx.rotate(((s.angle + s.tilt) * Math.PI) / 180);
    ctx.drawImage(first.bitmap, -first.width / 2, -first.height / 2);
    return;
  }
  if (kind === 'crop' && !preview) {
    ctx.drawImage(first.bitmap, crop.x, crop.y, width, height, 0, 0, width, height);
    return;
  }
  ctx.drawImage(first.bitmap, 0, 0, width, height);
  if (kind === 'watermark') {
    const padding = Math.min(width, height) * 0.04;
    const maxWidth = (width * s.size) / 100;
    const box = logo ? fit(logo, { x: 0, y: 0, width: maxWidth, height: height * 0.8 }, false) : null;
    ctx.font = 'bold 100px system-ui';
    const fs = Math.min(height * 0.45, (100 * maxWidth) / Math.max(1, ctx.measureText(s.text).width));
    ctx.font = 'bold ' + fs + 'px system-ui';
    const w = box?.width ?? ctx.measureText(s.text).width,
      h = box?.height ?? fs;
    const x = padding + ((width - w - 2 * padding) * (s.position % 3)) / 2;
    const y = padding + ((height - h - 2 * padding) * Math.floor(s.position / 3)) / 2;
    ctx.globalAlpha = s.opacity / 100;
    if (logo) ctx.drawImage(logo.bitmap, x, y, w, h);
    else {
      ctx.fillStyle = s.ink;
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#0009';
      ctx.shadowBlur = fs * scale * 0.09;
      ctx.fillText(s.text, x, y + h / 2);
    }
  }
  if (kind === 'blur' && s.areas.length) {
    if (!s.solid && !('filter' in ctx))
      throw Error('Blur is unavailable in this browser. Select Solid cover.');
    ctx.beginPath();
    for (const a of s.areas) ctx.rect(a.x, a.y, a.width, a.height);
    ctx.clip();
    if (s.solid) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, width, height);
    } else {
      // Replace selected pixels so semi-transparent areas don't reveal the original detail.
      ctx.clearRect(0, 0, width, height);
      if (white) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.filter = 'blur(' + Math.max(0.5, s.strength * scale) + 'px)';
      ctx.drawImage(first.bitmap, 0, 0, width, height);
    }
  }
}

export function encode(canvas: HTMLCanvasElement, format: string) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== format) reject(Error('Export failed. Try PNG or a smaller size.'));
        else resolve(blob);
      },
      format,
      0.93,
    ),
  );
}

export async function makePdf(photos: Photo[], s: Settings) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  for (const photo of photos) {
    const { width, height, rect } = pageLayout(photo, s.paper, s.orientation, s.margin);
    const bitmap = await createImageBitmap(photo.file, { imageOrientation: 'from-image' });
    try {
      const ctx = surface(photo.width, photo.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, photo.width, photo.height);
      ctx.drawImage(bitmap, 0, 0);
      const jpeg = await encode(ctx.canvas, 'image/jpeg');
      ctx.canvas.width = 0;
      const image = await pdf.embedJpg(await jpeg.arrayBuffer());
      pdf.addPage([width, height]).drawImage(image, rect);
    } finally {
      bitmap.close();
    }
  }
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
}
