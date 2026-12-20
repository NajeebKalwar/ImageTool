import { surface, type Photo } from '../editor/render';
import type { Face } from './frame';

export async function locate(photo: Photo): Promise<Face | 'none' | 'multiple'> {
  const { width, height, bitmap } = photo;
  const scale = Math.min(1, 768 / Math.max(width, height));
  const ctx = surface(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  ctx.drawImage(bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height);
  const { FaceDetector } = await import('@mediapipe/tasks-vision');
  const base = location.origin + '/engines/face/';
  const detector = await FaceDetector.createFromOptions(
    {
      wasmLoaderPath: base + 'vision_wasm_internal.js',
      wasmBinaryPath: base + 'vision_wasm_internal.wasm',
    },
    {
      baseOptions: { modelAssetPath: base + 'blaze_face_short_range.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.55,
    },
  );
  try {
    const faces = detector.detect(ctx.canvas).detections;
    if (faces.length > 1) return 'multiple';
    const box = faces[0]?.boundingBox,
      points = faces[0]?.keypoints;
    if (!box || !points?.[1]) return 'none';
    // BlazeFace's bounding square omits part of the forehead. Leave extra room for the crown.
    return {
      x: ((points[0].x + points[1].x) * width) / 2,
      y: ((points[0].y + points[1].y) * height) / 2,
      headHeight: ((box.height * height) / ctx.canvas.height) * 1.56,
    };
  } finally {
    detector.close();
  }
}
