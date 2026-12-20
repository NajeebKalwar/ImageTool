import factory, { type AVIFModule } from '@jsquash/avif/codec/enc/avif_enc.js';
import wasm from '@jsquash/avif/codec/enc/avif_enc.wasm?url';
import { defaultOptions } from '@jsquash/avif/meta.js';

// Use a single encoder in the batch worker, including on non-isolated pages.
let encoder: Promise<AVIFModule> | undefined;
export async function avif(image: ImageData, quality: number) {
  const module = await (encoder ??= factory({ locateFile: () => wasm }));
  const bytes = module.encode(new Uint8Array(image.data.buffer), image.width, image.height, {
    ...defaultOptions,
    quality,
    speed: 8,
  });
  if (!bytes) throw Error('AVIF encoding failed. Try a smaller size.');
  return new Blob([new Uint8Array(bytes)], { type: 'image/avif' });
}
