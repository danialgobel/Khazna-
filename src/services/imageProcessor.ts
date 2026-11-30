export interface ProcessedImageResult {
  mainBlob: Blob;
  thumbnailBlob: Blob;
  mimeType: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  wasFallbackJpeg: boolean;
}

export const MAIN_MAX_SIDE = 2048;
export const THUMB_MAX_SIDE = 720;
export const WEBP_MAIN_QUALITY = 0.90;
export const JPEG_MAIN_QUALITY = 0.92;
export const WEBP_THUMB_QUALITY = 0.86;
export const JPEG_THUMB_QUALITY = 0.88;

export class ImageProcessingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageProcessingError';
  }
}

export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxLongestSide: number,
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new ImageProcessingError('Dimensi gambar tidak valid.');
  }
  const longest = Math.max(srcWidth, srcHeight);
  if (longest <= maxLongestSide) {
    return { width: srcWidth, height: srcHeight };
  }
  const ratio = maxLongestSide / longest;
  return {
    width: Math.max(1, Math.round(srcWidth * ratio)),
    height: Math.max(1, Math.round(srcHeight * ratio)),
  };
}

async function decodeToImageSource(blob: Blob): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below if createImageBitmap rejects specific encodings
    }
  }

  return await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        cleanup: () => {
          img.src = '';
        },
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new ImageProcessingError(
          'Format gambar tidak dapat dibaca oleh browser. Gunakan file JPEG, PNG, atau WebP.',
        ),
      );
    };
    img.src = url;
  });
}

async function renderCanvasToBlob(
  source: ImageBitmap | HTMLImageElement,
  targetW: number,
  targetH: number,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(targetW, targetH);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, targetW, targetH);
      const out = await canvas.convertToBlob({ type: mimeType, quality });
      canvas.width = 0;
      canvas.height = 0;
      return out;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new ImageProcessingError('Konteks Canvas 2D tidak tersedia untuk mengolah foto.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetW, targetH);

  const out = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) {
          reject(new ImageProcessingError('Gagal mengekspor gambar hasil optimasi.'));
          return;
        }
        resolve(b);
      },
      mimeType,
      quality,
    );
  });

  canvas.width = 0;
  canvas.height = 0;
  return out;
}

async function encodeWithWebpFallback(
  source: ImageBitmap | HTMLImageElement,
  width: number,
  height: number,
  webpQuality: number,
  jpegQuality: number,
): Promise<{ blob: Blob; mimeType: string; usedFallbackJpeg: boolean }> {
  try {
    const webpBlob = await renderCanvasToBlob(source, width, height, 'image/webp', webpQuality);
    // Verify encoder actually honored image/webp instead of silently outputting image/png
    if (webpBlob.type === 'image/webp' && webpBlob.size > 0) {
      return { blob: webpBlob, mimeType: 'image/webp', usedFallbackJpeg: false };
    }
  } catch {
    // Fall through to JPEG fallback
  }

  const jpegBlob = await renderCanvasToBlob(source, width, height, 'image/jpeg', jpegQuality);
  if (jpegBlob.size <= 0) {
    throw new ImageProcessingError('Hasil kompresi gambar kosong.');
  }
  return {
    blob: jpegBlob,
    mimeType: jpegBlob.type || 'image/jpeg',
    usedFallbackJpeg: true,
  };
}

export async function processCapturedPhoto(
  inputBlob: Blob,
  options?: { mainMaxSide?: number; mainQualityOffset?: number },
): Promise<ProcessedImageResult> {
  if (!inputBlob || inputBlob.size === 0) {
    throw new ImageProcessingError('File foto kosong atau gagal diambil.');
  }

  const maxSide = options?.mainMaxSide ?? MAIN_MAX_SIDE;
  const qualityOffset = options?.mainQualityOffset ?? 0;
  const mainWebpQ = Math.max(0.55, Math.min(0.95, WEBP_MAIN_QUALITY + qualityOffset));
  const mainJpegQ = Math.max(0.60, Math.min(0.95, JPEG_MAIN_QUALITY + qualityOffset));

  const decoded = await decodeToImageSource(inputBlob);
  try {
    const mainDims = computeTargetDimensions(decoded.width, decoded.height, maxSide);
    const thumbDims = computeTargetDimensions(decoded.width, decoded.height, THUMB_MAX_SIDE);

    const mainEncoded = await encodeWithWebpFallback(
      decoded.source,
      mainDims.width,
      mainDims.height,
      mainWebpQ,
      mainJpegQ,
    );

    const thumbEncoded = await encodeWithWebpFallback(
      decoded.source,
      thumbDims.width,
      thumbDims.height,
      WEBP_THUMB_QUALITY,
      JPEG_THUMB_QUALITY,
    );

    return {
      mainBlob: mainEncoded.blob,
      thumbnailBlob: thumbEncoded.blob,
      mimeType: mainEncoded.mimeType,
      width: mainDims.width,
      height: mainDims.height,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      wasFallbackJpeg: mainEncoded.usedFallbackJpeg,
    };
  } finally {
    decoded.cleanup();
  }
}
