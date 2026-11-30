import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import type { WrappedPayload } from './wrappedScenes';
import {
  drawWrappedFrame,
  WRAPPED_HEIGHT,
  WRAPPED_WIDTH,
  type WrappedRenderAssets,
} from './wrappedRenderer';

interface WorkerStartPayload {
  type: 'start';
  payload: WrappedPayload;
  fps: 30 | 60;
  codec: string;
  bitrate: number;
  logoBitmap: ImageBitmap | null;
  mediaBitmaps: Record<string, ImageBitmap>;
  fonts: Array<{ family: string; weight: string; data: ArrayBuffer }>;
}

interface WorkerCancelPayload {
  type: 'cancel';
}

type WorkerIncoming = WorkerStartPayload | WorkerCancelPayload;

let cancelled = false;

self.onmessage = async (ev: MessageEvent<WorkerIncoming>) => {
  const msg = ev.data;
  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }

  if (msg.type !== 'start') return;
  cancelled = false;

  const { payload, fps, codec, bitrate, logoBitmap, mediaBitmaps, fonts } = msg;
  const totalFrames = Math.max(1, Math.round(payload.totalDurationSec * fps));

  const cleanupBitmaps = () => {
    logoBitmap?.close();
    Object.values(mediaBitmaps).forEach((b) => b.close());
  };

  try {
    // Load self-hosted fonts inside Worker FontFaceSet if supported
    const fontSet = (self as unknown as { fonts?: FontFaceSet }).fonts;
    if (fontSet && fonts.length > 0) {
      await Promise.all(
        fonts.map(async (f) => {
          try {
            const face = new FontFace(f.family, f.data, { weight: f.weight });
            await face.load();
            fontSet.add(face);
          } catch {
            // Fallback to system sans if specific font fails inside worker
          }
        }),
      );
    }

    const canvas = new OffscreenCanvas(WRAPPED_WIDTH, WRAPPED_HEIGHT);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('OffscreenCanvas 2D context tidak tersedia di Worker.');
    }

    const assets: WrappedRenderAssets = {
      logo: logoBitmap,
      mediaById: Object.fromEntries(
        Object.entries(mediaBitmaps).map(([id, bmp]) => [
          id,
          { source: bmp, width: bmp.width, height: bmp.height },
        ]),
      ),
    };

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

    let encoderFailure: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        muxer.addVideoChunk(chunk, meta);
      },
      error: (err) => {
        encoderFailure = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({
      codec,
      width: WRAPPED_WIDTH,
      height: WRAPPED_HEIGHT,
      bitrate,
      framerate: fps,
      avc: { format: 'avc' },
    });

    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i++) {
      if (cancelled) {
        await encoder.flush().catch(() => {});
        encoder.close();
        cleanupBitmaps();
        self.postMessage({ type: 'cancelled' });
        return;
      }

      if (encoderFailure) {
        throw encoderFailure;
      }

      // Bound encoder queue to keep mobile RAM stable
      while (encoder.encodeQueueSize > 8 && !cancelled) {
        await new Promise((r) => setTimeout(r, 8));
      }

      const timeSec = i / fps;
      drawWrappedFrame(ctx, payload, assets, timeSec, WRAPPED_WIDTH, WRAPPED_HEIGHT);

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });

      const isKeyFrame = i === 0 || i % (fps * 2) === 0;
      encoder.encode(frame, { keyFrame: isKeyFrame });
      frame.close();

      if (i % 5 === 0 || i === totalFrames - 1) {
        self.postMessage({
          type: 'progress',
          currentFrame: i + 1,
          totalFrames,
          progress: (i + 1) / totalFrames,
        });
      }
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();
    cleanupBitmaps();
    canvas.width = 0;
    canvas.height = 0;

    const buffer = target.buffer;
    self.postMessage({ type: 'done', buffer }, { transfer: [buffer] } as StructuredSerializeOptions);
  } catch (err) {
    cleanupBitmaps();
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Gagal mengenkode video MP4.',
    });
  }
};
