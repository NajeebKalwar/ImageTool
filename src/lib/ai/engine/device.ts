/**
 * Hardware Acceleration Detector for Worker and Main Thread.
 *
 * Safe for execution inside Web Workers, browsers, and Node.js test runners.
 */

export type WorkerExecutionBackend = 'webgpu' | 'wasm';

export interface WorkerDeviceCapabilities {
  backend: WorkerExecutionBackend;
  hasWebGPU: boolean;
  maxStorageBuffersPerShaderStage?: number;
  hasWasm: boolean;
}

/**
 * Detects whether WebGPU is available in the current context (Window or DedicatedWorker).
 * Falls back to WebAssembly (WASM).
 */
export async function detectWorkerBackend(): Promise<WorkerDeviceCapabilities> {
  let hasWebGPU = false;
  let maxStorageBuffersPerShaderStage: number | undefined;

  if (typeof navigator !== 'undefined' && 'gpu' in navigator && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        hasWebGPU = true;
        maxStorageBuffersPerShaderStage = adapter.limits?.maxStorageBuffersPerShaderStage;
      }
    } catch {
      hasWebGPU = false;
    }
  }

  const hasWasm = typeof WebAssembly !== 'undefined';

  return {
    backend: hasWebGPU ? 'webgpu' : 'wasm',
    hasWebGPU,
    maxStorageBuffersPerShaderStage,
    hasWasm,
  };
}

// The pinned BiRefNet-lite decoder splits into 32, 16 and 8 outputs,
// then concatenates up to 1024 tensors. Keep these groups together on CPU
// to avoid exceeding the WebGPU storage binding limit or copying each slice.
export function decoderCpuNodes(limit = 8): string[] {
  const nodes: string[] = [];
  for (const [first, count, concat] of [[0, 32, 0], [33, 16, 7], [50, 8, 14], [59, 4, 21]]) {
    if (count * count + 1 <= limit) continue;
    for (let i = first; i <= first + count; i++) {
      nodes.push(i === 0 ? '/decoder/Split' : '/decoder/Split_' + i);
    }
    nodes.push(concat === 0 ? '/decoder/Concat' : '/decoder/Concat_' + concat);
  }
  return nodes;
}
