import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { zipSync } from 'fflate';
import type { VideoCapabilityReport } from './capabilities';
import {
  drawWrappedFrame,
  WRAPPED_HEIGHT,
  WRAPPED_WIDTH,
  type WrappedRenderAssets,
} from './wrappedRenderer';
import type { WrappedPayload } from './wrappedScenes';

import unbounded700Url from '@fontsource/unbounded/files/unbounded-latin-700-normal.woff2?url';
import unbounded900Url from '@fontsource/unbounded/files/unbounded-latin-900-normal.woff2?url';
import spaceGrotesk500Url from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2?url';
import spaceGrotesk700Url from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url';

export interface VideoExportResult {
  blob: Blob;
  mimeType: string;
  filename: string;
  formatLabel: 'MP4' | 'WebM';
  fps: number;
}

async function fetchFontBuffers(): Promise<
  Array<{ family: string; weight: string; data: ArrayBuffer }>
> {
  const specs = [
    { family: 'Unbounded', weight: '700', url: unbounded700Url },
    { family: 'Unbounded', weight: '900', url: unbounded900Url },
    { family: 'Space Grotesk', weight: '500', url: spaceGrotesk500Url },
    { family: 'Space Grotesk', weight: '700', url: spaceGrotesk700Url },
  ];

  const loaded = await Promise.all(
    specs.map(async (s) => {
      const res = await fetch(s.url);
      if (!res.ok) throw new Error(`Gagal memuat font ${s.family}`);
      const data = await res.arrayBuffer();
      return { family: s.family, weight: s.weight, data };
    }),
  );
  return loaded;
}

async function prepareBitmaps(
  logoUrl: string,
  mediaBlobs: Map<string, Blob>,
): Promise<{
  logoBitmap: ImageBitmap | null;
  mediaBitmaps: Record<string, ImageBitmap>;
}> {
  let logoBitmap: ImageBitmap | null = null;
  try {
    const res = await fetch(logoUrl);
    const logoBlob = await res.blob();
    logoBitmap = await createImageBitmap(logoBlob);
  } catch {
    // Keep null if logo fails to decode
  }

  const mediaBitmaps: Record<string, ImageBitmap> = {};
  for (const [id, blob] of mediaBlobs.entries()) {
    try {
      mediaBitmaps[id] = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      // Skip unreadable bitmap cleanly
    }
  }

  return { logoBitmap, mediaBitmaps };
}

export async function loadRenderAssetsForMainThread(
  logoUrl: string,
  mediaBlobs: Map<string, Blob>,
): Promise<{ assets: WrappedRenderAssets; cleanup: () => void }> {
  const cleanups: Array<() => void> = [];
  let logo: CanvasImageSource | null = null;

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Logo gagal dimuat'));
      img.src = logoUrl;
    });
    logo = img;
    cleanups.push(() => {
      img.src = '';
    });
  } catch {
    // Keep null if logo fails to load
  }

  const mediaById: WrappedRenderAssets['mediaById'] = {};
  for (const [id, blob] of mediaBlobs.entries()) {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      mediaById[id] = { source: bmp, width: bmp.width, height: bmp.height };
      cleanups.push(() => bmp.close());
    } catch {
      // Ignore unreadable individual blob
    }
  }

  return {
    assets: { logo, mediaById },
    cleanup: () => {
      cleanups.forEach((fn) => fn());
    },
  };
}

async function exportViaWebCodecsWorker(
  payload: WrappedPayload,
  logoUrl: string,
  mediaBlobs: Map<string, Blob>,
  fps: 30 | 60,
  codec: string,
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
): Promise<VideoExportResult> {
  const [{ logoBitmap, mediaBitmaps }, fonts] = await Promise.all([
    prepareBitmaps(logoUrl, mediaBlobs),
    fetchFontBuffers(),
  ]);

  const worker = new Worker(new URL('./exportWorker.ts', import.meta.url), {
    type: 'module',
  });

  const transferables: Transferable[] = [];
  if (logoBitmap) transferables.push(logoBitmap);
  Object.values(mediaBitmaps).forEach((b) => transferables.push(b));
  fonts.forEach((f) => transferables.push(f.data));

  return await new Promise<VideoExportResult>((resolve, reject) => {
    const onAbort = () => {
      worker.postMessage({ type: 'cancel' });
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (ev: MessageEvent) => {
      const msg = ev.data;
      if (msg.type === 'progress') {
        onProgress(msg.progress);
      } else if (msg.type === 'done') {
        signal?.removeEventListener('abort', onAbort);
        worker.terminate();
        const blob = new Blob([msg.buffer], { type: 'video/mp4' });
        resolve({
          blob,
          mimeType: 'video/mp4',
          filename: `khazna-wrapped-${fps}fps.mp4`,
          formatLabel: 'MP4',
          fps,
        });
      } else if (msg.type === 'cancelled') {
        signal?.removeEventListener('abort', onAbort);
        worker.terminate();
        reject(new DOMException('Ekspor video dibatalkan.', 'AbortError'));
      } else if (msg.type === 'error') {
        signal?.removeEventListener('abort', onAbort);
        worker.terminate();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (e) => {
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
      reject(new Error(e.message || 'Worker encoding mengalami kegagalan.'));
    };

    worker.postMessage(
      {
        type: 'start',
        payload,
        fps,
        codec,
        bitrate: fps === 60 ? 10_000_000 : 8_500_000,
        logoBitmap,
        mediaBitmaps,
        fonts,
      },
      transferables,
    );
  });
}

async function exportViaMainThreadWebCodecs(
  payload: WrappedPayload,
  logoUrl: string,
  mediaBlobs: Map<string, Blob>,
  fps: 30 | 60,
  codec: string,
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
): Promise<VideoExportResult> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }
  const { assets, cleanup } = await loadRenderAssetsForMainThread(logoUrl, mediaBlobs);
  const canvas = document.createElement('canvas');
  canvas.width = WRAPPED_WIDTH;
  canvas.height = WRAPPED_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    cleanup();
    throw new Error('Canvas 2D tidak tersedia.');
  }

  const totalFrames = Math.max(1, Math.round(payload.totalDurationSec * fps));
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: WRAPPED_WIDTH,
      height: WRAPPED_HEIGHT,
      frameRate: fps,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encErr: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encErr = e instanceof Error ? e : new Error(String(e));
    },
  });

  try {
    encoder.configure({
      codec,
      width: WRAPPED_WIDTH,
      height: WRAPPED_HEIGHT,
      bitrate: fps === 60 ? 10_000_000 : 8_500_000,
      framerate: fps,
      avc: { format: 'avc' },
    });

    const frameDurationUs = Math.round(1_000_000 / fps);
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        throw new DOMException('Ekspor video dibatalkan.', 'AbortError');
      }
      if (encErr) throw encErr;

      while (encoder.encodeQueueSize > 6) {
        await new Promise((r) => setTimeout(r, 8));
      }

      drawWrappedFrame(ctx, payload, assets, i / fps, WRAPPED_WIDTH, WRAPPED_HEIGHT);
      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i === 0 || i % (fps * 2) === 0 });
      frame.close();

      if (i % 4 === 0) {
        onProgress((i + 1) / totalFrames);
        // Yield to UI event loop so app never freezes
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();
    onProgress(1);

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return {
      blob,
      mimeType: 'video/mp4',
      filename: `khazna-wrapped-${fps}fps.mp4`,
      formatLabel: 'MP4',
      fps,
    };
  } finally {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch {
      // Ignore double close
    }
    cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function exportViaMediaRecorder(
  payload: WrappedPayload,
  logoUrl: string,
  mediaBlobs: Map<string, Blob>,
  mimeType: string,
  isMp4: boolean,
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
): Promise<VideoExportResult> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }
  const { assets, cleanup } = await loadRenderAssetsForMainThread(logoUrl, mediaBlobs);
  const canvas = document.createElement('canvas');
  canvas.width = WRAPPED_WIDTH;
  canvas.height = WRAPPED_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx || typeof canvas.captureStream !== 'function') {
    cleanup();
    throw new Error('captureStream tidak tersedia pada browser ini.');
  }

  const fps = 30;
  const stream = canvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  try {
    const donePromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType }));
      };
      recorder.onerror = () => reject(new Error('MediaRecorder gagal merekam canvas.'));
    });

    recorder.start(250);
    const startMs = performance.now();
    const totalMs = payload.totalDurationSec * 1000;

    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal?.aborted) {
          recorder.stop();
          reject(new DOMException('Ekspor dibatalkan.', 'AbortError'));
          return;
        }
        const elapsed = performance.now() - startMs;
        const tSec = Math.min(payload.totalDurationSec, elapsed / 1000);
        drawWrappedFrame(ctx, payload, assets, tSec, WRAPPED_WIDTH, WRAPPED_HEIGHT);
        onProgress(Math.min(0.98, elapsed / totalMs));

        if (elapsed >= totalMs) {
          recorder.stop();
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const blob = await donePromise;
    onProgress(1);
    return {
      blob,
      mimeType,
      filename: isMp4 ? 'khazna-wrapped.mp4' : 'khazna-wrapped.webm',
      formatLabel: isMp4 ? 'MP4' : 'WebM',
      fps,
    };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function exportWrappedVideo(options: {
  payload: WrappedPayload;
  logoUrl: string;
  mediaBlobs: Map<string, Blob>;
  fps: 30 | 60;
  capability: VideoCapabilityReport;
  onProgress: (progress: number) => void;
  signal?: AbortSignal;
}): Promise<VideoExportResult> {
  const { payload, logoUrl, mediaBlobs, fps, capability, onProgress, signal } = options;

  if (capability.preferredCodec) {
    if (capability.hasOffscreenCanvas2d) {
      try {
        return await exportViaWebCodecsWorker(
          payload,
          logoUrl,
          mediaBlobs,
          fps,
          capability.preferredCodec,
          onProgress,
          signal,
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        // Fallback to main-thread WebCodecs if Worker OffscreenCanvas failed
      }
    }

    return await exportViaMainThreadWebCodecs(
      payload,
      logoUrl,
      mediaBlobs,
      fps,
      capability.preferredCodec,
      onProgress,
      signal,
    );
  }

  if (capability.mediaRecorderMp4Types.length > 0) {
    return await exportViaMediaRecorder(
      payload,
      logoUrl,
      mediaBlobs,
      capability.mediaRecorderMp4Types[0],
      true,
      onProgress,
      signal,
    );
  }

  if (capability.mediaRecorderWebmTypes.length > 0) {
    return await exportViaMediaRecorder(
      payload,
      logoUrl,
      mediaBlobs,
      capability.mediaRecorderWebmTypes[0],
      false,
      onProgress,
      signal,
    );
  }

  throw new Error(
    'Perangkat ini tidak mendukung ekspor video MP4 maupun WebM. Gunakan tombol Unduh Gambar Story (PNG).',
  );
}

export async function exportWrappedPngPackZip(options: {
  payload: WrappedPayload;
  logoUrl: string;
  mediaBlobs: Map<string, Blob>;
}): Promise<{ blob: Blob; filename: string; slideCount: number }> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }
  const { assets, cleanup } = await loadRenderAssetsForMainThread(
    options.logoUrl,
    options.mediaBlobs,
  );
  const canvas = document.createElement('canvas');
  canvas.width = WRAPPED_WIDTH;
  canvas.height = WRAPPED_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    cleanup();
    throw new Error('Canvas 2D tidak tersedia.');
  }

  try {
    const entries: Record<string, Uint8Array> = {};
    for (let i = 0; i < options.payload.scenes.length; i++) {
      const s = options.payload.scenes[i];
      // Render at settled animation peak (85% of scene duration)
      const timeSec = s.startSec + s.durationSec * 0.85;
      drawWrappedFrame(ctx, options.payload, assets, timeSec, WRAPPED_WIDTH, WRAPPED_HEIGHT);
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG gagal dibuat'))), 'image/png');
      });
      const buf = new Uint8Array(await pngBlob.arrayBuffer());
      entries[`khazna-story-${String(i + 1).padStart(2, '0')}-${s.kind}.png`] = buf;
    }
    const zipped = zipSync(entries, { level: 0 });
    const copy = new Uint8Array(zipped.byteLength);
    copy.set(zipped);
    return {
      blob: new Blob([copy.buffer], { type: 'application/zip' }),
      filename: 'khazna-wrapped-stories.zip',
      slideCount: options.payload.scenes.length,
    };
  } finally {
    cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}
