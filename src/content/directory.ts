import { utilities } from './utilities';

export const categories = [
  'All tools',
  'Popular',
  'Documents',
  'Edit',
  'Optimize',
  'Convert',
  'AI tools',
  'Batch',
  'Recent',
] as const;
export const directory = [
  [
    'background-remover',
    'Remove background',
    'Cut out people, pets and products.',
    'Popular|AI tools|Edit',
    'erase transparent png cutout cut bg remove background',
  ],
  [
    'passport-photo',
    'Passport photo',
    'Auto-crop a photo for a passport or visa.',
    'Popular|Documents|Edit|AI tools',
    'id size print sheet pakistan pk usa us uk uae saudi arabia australia canada germany india singapore united states kingdom emirates 35x45 2x2',
  ],
  [
    'image-compressor',
    'Compress image',
    'Make photos smaller for sharing.',
    'Popular|Optimize',
    'reduce file size shrink mb kb compress',
  ],
  [
    'image-cropper',
    'Crop image',
    'Frame a photo for a post or story.',
    'Popular|Edit',
    'trim aspect ratio social instagram square',
  ],
  ...utilities
    .slice(0, 3)
    .map(([id, title, caption, groups, keywords]) => [id, title, caption, groups, keywords] as const),
  [
    'image-resizer',
    'Resize image',
    'Change the width and height in pixels.',
    'Popular|Edit|Optimize',
    'dimensions scale size px resolution',
  ],
  [
    'webp-converter',
    'Convert image',
    'Switch between JPG, PNG and WebP.',
    'Convert|Popular|Batch',
    'jpeg format conversion',
  ],
  [
    'image-upscaler',
    'Upscale image',
    'Enlarge a photo by 2× or 4× with AI.',
    'AI tools|Optimize',
    'enhance improve enlarge details resolution',
  ],
  [
    'image-to-pdf',
    'Images to PDF',
    'Turn photos or scans into a single PDF.',
    'Popular|Documents|Convert|Batch',
    'combine merge jpg pages document',
  ],
  ...utilities
    .slice(3)
    .map(([id, title, caption, groups, keywords]) => [id, title, caption, groups, keywords] as const),
  [
    'blur-image',
    'Blur image',
    'Hide faces or private details in a photo.',
    'Edit',
    'redact cover hide screenshot privacy',
  ],
  [
    'image-collage',
    'Make a collage',
    'Combine photos in a custom grid.',
    'Edit',
    'join layout pictures merge',
  ],
  [
    'image-watermark',
    'Add watermark',
    'Place text or a logo on a photo.',
    'Edit',
    'brand signature copyright',
  ],
  [
    'rotate-image',
    'Rotate & flip',
    'Straighten, turn or mirror a photo.',
    'Edit',
    'angle horizontal vertical',
  ],
  [
    'image-color-picker',
    'Pick a color',
    'Copy color codes or save a palette.',
    'Edit',
    'eyedropper colour picker rgb hex hsl swatches',
  ],
  [
    'metadata-remover',
    'Remove metadata',
    'Strip location and camera information.',
    'Optimize',
    'gps exif privacy tags location',
  ],
  [
    'batch-image-processor',
    'Batch processing',
    'Resize, rename and export a ZIP.',
    'Batch|Optimize|Convert',
    'compress many avif ico icons multiple bulk jpg webp png jpeg',
  ],
  [
    'image-workflow',
    'AI workflows',
    'Prepare product shots and profile photos.',
    'AI tools|Optimize',
    'studio recipes avatar ecommerce',
  ],
] as const;

export type ToolId = (typeof directory)[number][0];
export type Filter = (typeof categories)[number] | 'Favorites';
export const searchable = (row: (typeof directory)[number]) =>
  row.join(' ').toLowerCase().replaceAll('-', ' ');
export function matches(text: string, query: string) {
  return query
    .toLowerCase()
    .trim()
    .split(/[\s-]+/)
    .every((word) => text.includes(word));
}
export function readList(key: 'favorites' | 'recent'): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('imagetool.' + key) ?? '[]');
    if (Array.isArray(value)) return value.filter((id) => directory.some(([slug]) => slug === id));
  } catch {
    /* Local preferences are optional. */
  }
  return [];
}
export function writeList(key: 'favorites' | 'recent', ids: string[]) {
  try {
    localStorage.setItem('imagetool.' + key, JSON.stringify(ids));
  } catch {
    /* Keep the interface usable in private browsing. */
  }
}
