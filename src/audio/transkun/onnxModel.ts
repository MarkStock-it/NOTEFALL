import * as ort from 'onnxruntime-web/webgpu';

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const MODEL_CACHE_NAME = 'notefall-transkun-v2';

// Configure ONNX Runtime WebGPU/WASM runtime assets served from /ort-wasm/
ort.env.wasm.wasmPaths = `${ASSET_BASE}ort-wasm/`;
ort.env.wasm.numThreads = 1;

export type GpuComputeBackend = 'webgpu' | 'wasm';

export interface GpuCapabilityInfo {
  hasWebGpu: boolean;
  adapterLabel: string | null;
}

export async function detectWebGpuSupport(): Promise<GpuCapabilityInfo> {
  try {
    const nav = navigator as Navigator & {
      gpu?: {
        requestAdapter: () => Promise<{
          info?: { description?: string; architecture?: string; vendor?: string };
        } | null>;
      };
    };
    if (!nav.gpu) {
      return { hasWebGpu: false, adapterLabel: null };
    }
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) {
      return { hasWebGpu: false, adapterLabel: null };
    }
    const info = adapter.info;
    const label =
      info?.description ||
      [info?.vendor, info?.architecture].filter(Boolean).join(' ') ||
      'WebGPU Hardware Adapter';
    return { hasWebGpu: true, adapterLabel: label };
  } catch {
    return { hasWebGpu: false, adapterLabel: null };
  }
}

export async function fetchCachedModelBytes(
  url: string,
  onDownloadProgress?: (loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  // Check browser CacheStorage first so repeat uploads are instant
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        const buf = await cached.arrayBuffer();
        const bytes = new Uint8Array(buf);
        onDownloadProgress?.(bytes.byteLength, bytes.byteLength);
        return bytes;
      }
    } catch {
      // CacheStorage unavailable (e.g. private browsing) — continue with fetch
    }
  }

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Failed to download AI model (${res.status} ${res.statusText}).`);
  }

  const contentLength = Number(res.headers.get('content-length') || 0);
  if (!res.body) {
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    onDownloadProgress?.(bytes.byteLength, bytes.byteLength);
    return bytes;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    if (signal?.aborted) {
      await reader.cancel().catch(() => undefined);
      throw new DOMException('Cancelled', 'AbortError');
    }
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      onDownloadProgress?.(received, contentLength || received);
    }
  }

  const combined = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  // Persist into CacheStorage for future sessions
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      await cache.put(
        url,
        new Response(combined.buffer, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(combined.byteLength),
          },
        })
      );
    } catch {
      // Ignore quota / storage errors
    }
  }

  return combined;
}

export class TranskunModel {
  private session: ort.InferenceSession | null = null;
  private activeBackend: GpuComputeBackend = 'wasm';
  private modelBytes: Uint8Array | null = null;

  constructor(private readonly url: string) {}

  get backend(): GpuComputeBackend {
    return this.activeBackend;
  }

  async load(
    preferWebGpu: boolean,
    onDownloadProgress?: (loadedBytes: number, totalBytes: number) => void,
    signal?: AbortSignal
  ): Promise<GpuComputeBackend> {
    if (this.session) return this.activeBackend;

    if (!this.modelBytes) {
      this.modelBytes = await fetchCachedModelBytes(this.url, onDownloadProgress, signal);
    }

    if (preferWebGpu) {
      try {
        this.session = await ort.InferenceSession.create(this.modelBytes, {
          executionProviders: ['webgpu'],
        });
        this.activeBackend = 'webgpu';
        return this.activeBackend;
      } catch (err) {
        console.warn('WebGPU session creation failed, falling back to WASM:', err);
      }
    }

    this.session = await ort.InferenceSession.create(this.modelBytes, {
      executionProviders: ['wasm'],
    });
    this.activeBackend = 'wasm';
    return this.activeBackend;
  }

  async run(
    features: Float32Array,
    nFrame: number,
    nMels: number,
    nWindows: number
  ): Promise<{ s: Float32Array; ctx: Float32Array; t: number }> {
    if (!this.session) {
      throw new Error('TranskunModel is not loaded yet.');
    }

    const input = new ort.Tensor('float32', features, [1, nFrame, nMels, nWindows]);
    try {
      const results = await this.session.run({ featuresBatch: input });
      const sTensor = results['S'];
      const ctxTensor = results['ctx'];
      const t = sTensor.dims[0];

      // Always use getData() so WebGPU GPU-buffer outputs are transferred to CPU cleanly
      const sRaw = (await sTensor.getData()) as Float32Array;
      const ctxRaw = (await ctxTensor.getData()) as Float32Array;
      const s = new Float32Array(sRaw);
      const ctx = new Float32Array(ctxRaw);

      sTensor.dispose();
      ctxTensor.dispose();
      input.dispose();

      return { s, ctx, t };
    } catch (err) {
      input.dispose();
      if (this.activeBackend === 'webgpu') {
        console.warn('WebGPU inference failed mid-run, falling back to WASM:', err);
        this.session = null;
        await this.load(false);
        return this.run(features, nFrame, nMels, nWindows);
      }
      throw err;
    }
  }
}

export class TranskunHeadsModel {
  private session: ort.InferenceSession | null = null;
  private modelBytes: Uint8Array | null = null;

  constructor(private readonly url: string) {}

  async load(
    preferWebGpu: boolean,
    onDownloadProgress?: (loadedBytes: number, totalBytes: number) => void,
    signal?: AbortSignal
  ): Promise<void> {
    if (this.session) return;

    if (!this.modelBytes) {
      this.modelBytes = await fetchCachedModelBytes(this.url, onDownloadProgress, signal);
    }

    if (preferWebGpu) {
      try {
        this.session = await ort.InferenceSession.create(this.modelBytes, {
          executionProviders: ['webgpu'],
        });
        return;
      } catch {
        // Fallback to WASM cleanly
      }
    }

    this.session = await ort.InferenceSession.create(this.modelBytes, {
      executionProviders: ['wasm'],
    });
  }

  async run(
    attr: Float32Array,
    n: number
  ): Promise<{ velLogits: Float32Array; ofRaw: Float32Array }> {
    if (!this.session) {
      throw new Error('TranskunHeadsModel is not loaded yet.');
    }
    if (n === 0) {
      return { velLogits: new Float32Array(0), ofRaw: new Float32Array(0) };
    }

    const input = new ort.Tensor('float32', attr, [n, 768]);
    try {
      const results = await this.session.run({ attr: input });
      const velTensor = results['velLogits'];
      const ofTensor = results['ofRaw'];

      const velRaw = (await velTensor.getData()) as Float32Array;
      const ofRawData = (await ofTensor.getData()) as Float32Array;
      const velLogits = new Float32Array(velRaw);
      const ofRaw = new Float32Array(ofRawData);

      velTensor.dispose();
      ofTensor.dispose();
      input.dispose();

      return { velLogits, ofRaw };
    } catch (err) {
      input.dispose();
      throw err;
    }
  }
}
