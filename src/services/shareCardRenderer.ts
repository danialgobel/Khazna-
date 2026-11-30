import type { TransactionRecord } from '../db/schema';
import { formatDateTimeId, formatRupiah } from '../utils/format';

export type ShareCardTemplate = 'receipt' | 'poster';

export interface ShareCardOptions {
  transaction: TransactionRecord;
  photoBlob?: Blob | null;
  logoUrl: string;
  template: ShareCardTemplate;
  showPrice: boolean;
  showNote: boolean;
}

const CARD_W = 1080;
const CARD_H = 1920;

async function loadImage(src: string | Blob): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (src instanceof Blob && typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(src, { imageOrientation: 'from-image' });
    return { source: bmp, width: bmp.width, height: bmp.height, cleanup: () => bmp.close() };
  }

  const url = src instanceof Blob ? URL.createObjectURL(src) : src;
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (src instanceof Blob) URL.revokeObjectURL(url);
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
      if (src instanceof Blob) URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat gambar untuk Share Card.'));
    };
    img.src = url;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  imgW: number,
  imgH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const targetRatio = dw / dh;
  const srcRatio = imgW / imgH;
  let sx = 0;
  let sy = 0;
  let sw = imgW;
  let sh = imgH;

  if (srcRatio > targetRatio) {
    sw = imgH * targetRatio;
    sx = (imgW - sw) / 2;
  } else {
    sh = imgW / targetRatio;
    sy = (imgH - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === '')) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Hard-break single oversized token safely
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
            if (lines.length >= maxLines) break;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    const consumedWordCount = lines.join(' ').split(/\s+/).length;
    if (consumedWordCount < words.length) {
      let last = lines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}...`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = `${last}...`;
    }
  }

  return lines;
}

function drawHardBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  borderWidth: number,
  shadowOffset: number,
  radius = 20,
) {
  ctx.save();
  ctx.fillStyle = '#121013';
  ctx.beginPath();
  ctx.roundRect(x + shadowOffset, y + shadowOffset, w, h, radius);
  ctx.fill();

  ctx.fillStyle = fill;
  ctx.strokeStyle = '#121013';
  ctx.lineWidth = borderWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export async function renderShareCardPng(options: ShareCardOptions): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D tidak tersedia untuk membuat Share Card.');
  }

  const loadedLogo = await loadImage(options.logoUrl);
  const loadedPhoto = options.photoBlob ? await loadImage(options.photoBlob) : null;

  try {
    const { transaction, template, showPrice, showNote } = options;
    const dateText = formatDateTimeId(transaction.purchasedAt);
    const priceText = formatRupiah(transaction.amount);

    if (template === 'receipt') {
      // Background
      ctx.fillStyle = '#FFF8F0';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Top brand strip inside Story safe zone (y >= 170)
      drawHardBox(ctx, 72, 175, 936, 112, '#FFFFFF', 5, 10, 20);
      ctx.drawImage(loadedLogo.source, 96, 193, 76, 76);

      ctx.fillStyle = '#121013';
      ctx.font = '900 34px "Unbounded", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('KHAZNA', 194, 224);

      ctx.fillStyle = '#524C48';
      ctx.font = '700 22px "Space Grotesk", sans-serif';
      ctx.fillText('CATATAN PENGELUARAN', 194, 258);

      // Right badge
      ctx.fillStyle = '#FC5501';
      ctx.strokeStyle = '#121013';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(808, 203, 172, 56, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#121013';
      ctx.font = '700 24px "Unbounded", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('خزنة', 894, 232);
      ctx.textAlign = 'left';

      // Framed Photo Card
      drawHardBox(ctx, 72, 326, 936, 740, '#FFFFFF', 6, 14, 24);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(96, 350, 888, 692, 14);
      ctx.clip();
      if (loadedPhoto) {
        drawCoverImage(
          ctx,
          loadedPhoto.source,
          loadedPhoto.width,
          loadedPhoto.height,
          96,
          350,
          888,
          692,
        );
      } else {
        ctx.fillStyle = '#F3ECE1';
        ctx.fillRect(96, 350, 888, 692);
        ctx.fillStyle = '#524C48';
        ctx.font = '700 32px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Tanpa Foto', 540, 696);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      ctx.strokeStyle = '#121013';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(96, 350, 888, 692, 14);
      ctx.stroke();

      // Receipt Details Box
      drawHardBox(ctx, 72, 1104, 936, 540, '#FFFFFF', 6, 14, 24);

      // Date chip
      ctx.fillStyle = '#F3ECE1';
      ctx.strokeStyle = '#121013';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(108, 1140, 440, 52, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#121013';
      ctx.font = '700 24px "Space Grotesk", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(dateText, 128, 1167);

      // Item title auto-fit
      ctx.fillStyle = '#121013';
      let titleSize = 54;
      let titleLines: string[] = [];
      while (titleSize >= 36) {
        ctx.font = `900 ${titleSize}px "Unbounded", sans-serif`;
        titleLines = wrapTextLines(ctx, transaction.name, 860, 2);
        if (titleLines.length <= 2) break;
        titleSize -= 4;
      }
      ctx.textBaseline = 'top';
      titleLines.forEach((line, i) => {
        ctx.fillText(line, 108, 1222 + i * (titleSize + 12));
      });

      // Price badge
      const priceY = 1222 + Math.max(1, titleLines.length) * (titleSize + 12) + 22;
      if (showPrice) {
        let priceFontSize = 60;
        ctx.font = `900 ${priceFontSize}px "Unbounded", sans-serif`;
        while (priceFontSize > 36 && ctx.measureText(priceText).width > 800) {
          priceFontSize -= 4;
          ctx.font = `900 ${priceFontSize}px "Unbounded", sans-serif`;
        }
        drawHardBox(ctx, 108, priceY, 864, 116, '#FC5501', 5, 8, 16);
        ctx.fillStyle = '#121013';
        ctx.textBaseline = 'middle';
        ctx.fillText(priceText, 138, priceY + 58);
      } else {
        drawHardBox(ctx, 108, priceY, 440, 76, '#F3ECE1', 4, 6, 12);
        ctx.fillStyle = '#524C48';
        ctx.font = '700 26px "Space Grotesk", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText('Nominal disembunyikan', 132, priceY + 38);
      }

      // Optional Note
      const noteText = transaction.note?.trim();
      if (showNote && noteText) {
        const noteY = priceY + (showPrice ? 142 : 102);
        ctx.fillStyle = '#524C48';
        ctx.font = '600 28px "Space Grotesk", sans-serif';
        ctx.textBaseline = 'top';
        const noteLines = wrapTextLines(ctx, `Catatan: ${noteText}`, 860, 2);
        noteLines.forEach((line, i) => {
          ctx.fillText(line, 108, noteY + i * 38);
        });
      }

      // Safe bottom watermark
      ctx.fillStyle = '#524C48';
      ctx.font = '700 24px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Disimpan lokal di perangkat dengan Khazna', 540, 1692);
      ctx.textAlign = 'left';
    } else {
      // TEMPLATE B: Poster Editorial (Split Orange + Ink Black + Tilted Frame)
      ctx.fillStyle = '#FC5501';
      ctx.fillRect(0, 0, CARD_W, 1060);

      ctx.fillStyle = '#121013';
      ctx.fillRect(0, 1060, CARD_W, CARD_H - 1060);

      // Thick horizontal divider band
      ctx.fillStyle = '#FFF8F0';
      ctx.fillRect(0, 1044, CARD_W, 24);
      ctx.fillStyle = '#121013';
      ctx.fillRect(0, 1044, CARD_W, 6);
      ctx.fillRect(0, 1062, CARD_W, 6);

      // Top editorial label inside safe zone
      ctx.fillStyle = '#121013';
      ctx.font = '900 32px "Unbounded", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('CATATAN BELANJA', 72, 204);

      ctx.font = '700 26px "Space Grotesk", sans-serif';
      ctx.fillText(dateText, 72, 250);

      // Tilted Photo Poster Frame
      ctx.save();
      ctx.translate(540, 665);
      ctx.rotate((-2.2 * Math.PI) / 180);
      drawHardBox(ctx, -410, -340, 820, 680, '#FFF8F0', 7, 18, 20);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-388, -318, 776, 636, 12);
      ctx.clip();
      if (loadedPhoto) {
        drawCoverImage(
          ctx,
          loadedPhoto.source,
          loadedPhoto.width,
          loadedPhoto.height,
          -388,
          -318,
          776,
          636,
        );
      } else {
        ctx.fillStyle = '#F3ECE1';
        ctx.fillRect(-388, -318, 776, 636);
      }
      ctx.restore();
      ctx.strokeStyle = '#121013';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-388, -318, 776, 636, 12);
      ctx.stroke();
      ctx.restore();

      // Bottom ink editorial typography
      ctx.fillStyle = '#FFF8F0';
      let posterTitleSize = 58;
      let posterLines: string[] = [];
      while (posterTitleSize >= 36) {
        ctx.font = `900 ${posterTitleSize}px "Unbounded", sans-serif`;
        posterLines = wrapTextLines(ctx, transaction.name, 936, 2);
        if (posterLines.length <= 2) break;
        posterTitleSize -= 4;
      }
      ctx.textBaseline = 'top';
      posterLines.forEach((line, i) => {
        ctx.fillText(line, 72, 1126 + i * (posterTitleSize + 14));
      });

      const afterTitleY = 1126 + Math.max(1, posterLines.length) * (posterTitleSize + 14) + 28;
      if (showPrice) {
        let pSize = 72;
        ctx.font = `900 ${pSize}px "Unbounded", sans-serif`;
        while (pSize > 40 && ctx.measureText(priceText).width > 936) {
          pSize -= 4;
          ctx.font = `900 ${pSize}px "Unbounded", sans-serif`;
        }
        ctx.fillStyle = '#FC5501';
        ctx.fillText(priceText, 72, afterTitleY);
      } else {
        ctx.fillStyle = '#F3ECE1';
        ctx.font = '700 32px "Space Grotesk", sans-serif';
        ctx.fillText('Nominal disembunyikan', 72, afterTitleY);
      }

      const noteText = transaction.note?.trim();
      if (showNote && noteText) {
        const nY = afterTitleY + (showPrice ? 104 : 64);
        ctx.fillStyle = '#FFF8F0';
        ctx.font = '500 30px "Space Grotesk", sans-serif';
        const noteLines = wrapTextLines(ctx, noteText, 936, 2);
        noteLines.forEach((line, i) => {
          ctx.fillText(line, 72, nY + i * 42);
        });
      }

      // Bottom brand strip above safe zone (1620-1700)
      ctx.drawImage(loadedLogo.source, 72, 1608, 72, 72);
      ctx.fillStyle = '#FFF8F0';
      ctx.font = '900 30px "Unbounded", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('KHAZNA (خزنة)', 166, 1644);
    }

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Gagal menghasilkan PNG Share Card.'));
          return;
        }
        resolve(blob);
      }, 'image/png');
    });
  } finally {
    loadedLogo.cleanup();
    loadedPhoto?.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}
