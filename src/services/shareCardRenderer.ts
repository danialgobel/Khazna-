import type { TransactionRecord } from '../db/schema';
import { formatCompactRupiah, formatDateTimeId, formatRupiah } from '../utils/format';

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

function extractDominantPalette(
  img: CanvasImageSource | null,
): { topHex: string; bottomHex: string; badgeHex: string; pillHex: string } {
  const fallback = {
    topHex: '#FC5501',
    bottomHex: '#18141A',
    badgeHex: '#FFF8F0',
    pillHex: '#121013',
  };
  if (!img || typeof document === 'undefined') return fallback;

  const sample = document.createElement('canvas');
  sample.width = 24;
  sample.height = 24;
  const sctx = sample.getContext('2d');
  if (!sctx) return fallback;

  try {
    sctx.drawImage(img, 0, 0, 24, 24);
    const { data } = sctx.getImageData(0, 0, 24, 24);
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let weightSum = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const weight = 0.3 + sat * 2.2;
      rSum += r * weight;
      gSum += g * weight;
      bSum += b * weight;
      weightSum += weight;
    }

    if (weightSum <= 0) return fallback;
    const rAvg = Math.round(rSum / weightSum);
    const gAvg = Math.round(gSum / weightSum);
    const bAvg = Math.round(bSum / weightSum);

    const topR = Math.max(28, Math.min(220, rAvg));
    const topG = Math.max(28, Math.min(200, gAvg));
    const topB = Math.max(32, Math.min(220, bAvg));

    const botR = Math.max(16, Math.round(topR * 0.28));
    const botG = Math.max(14, Math.round(topG * 0.28));
    const botB = Math.max(20, Math.round(topB * 0.34));

    return {
      topHex: `rgb(${topR}, ${topG}, ${topB})`,
      bottomHex: `rgb(${botR}, ${botG}, ${botB})`,
      badgeHex: '#FC5501',
      pillHex: '#FFF8F0',
    };
  } catch {
    return fallback;
  } finally {
    sample.width = 0;
    sample.height = 0;
  }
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
      // TEMPLATE B: Poster Editorial (Inspired by modern product poster: dominant gradient, oversized backdrop type, hero photo, tilted polaroid, pill tag & round price stamp)
      const palette = extractDominantPalette(loadedPhoto?.source ?? null);
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CARD_H);
      bgGrad.addColorStop(0, palette.topHex);
      bgGrad.addColorStop(0.62, palette.bottomHex);
      bgGrad.addColorStop(1, '#121013');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Soft studio spotlight behind hero photo
      const glow = ctx.createRadialGradient(540, 740, 80, 540, 740, 620);
      glow.addColorStop(0, 'rgba(255, 248, 240, 0.28)');
      glow.addColorStop(1, 'rgba(255, 248, 240, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 120, CARD_W, 1300);

      // Oversized layered backdrop display text behind photo
      ctx.save();
      ctx.fillStyle = 'rgba(255, 248, 240, 0.16)';
      ctx.font = '900 148px "Unbounded", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const heroWord = transaction.name.trim().toUpperCase() || 'KHAZNA';
      const bgLines = wrapTextLines(ctx, heroWord, 980, 2);
      const displayRows = bgLines.length > 0 ? [bgLines[0], bgLines[1] ?? bgLines[0], bgLines[0]] : ['KHAZNA', 'KHAZNA', 'KHAZNA'];
      displayRows.forEach((line, idx) => {
        ctx.fillText(line, 540, 340 + idx * 165);
      });
      ctx.restore();

      // Top brand bar inside Story safe zone (y >= 165)
      ctx.save();
      ctx.drawImage(loadedLogo.source, 72, 168, 60, 60);
      ctx.fillStyle = '#FFF8F0';
      ctx.font = '900 30px "Unbounded", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('KHAZNA', 148, 198);

      // Subtle translucent date pill on top-right
      ctx.font = '700 22px "Space Grotesk", sans-serif';
      const dateW = Math.min(460, ctx.measureText(dateText).width + 44);
      ctx.fillStyle = 'rgba(18, 16, 19, 0.42)';
      ctx.beginPath();
      ctx.roundRect(1008 - dateW, 173, dateW, 50, 25);
      ctx.fill();
      ctx.fillStyle = '#FFF8F0';
      ctx.textAlign = 'right';
      ctx.fillText(dateText, 986, 198);
      ctx.restore();

      // Hero photo card with soft depth shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 44;
      ctx.shadowOffsetY = 22;
      ctx.fillStyle = '#FFF8F0';
      ctx.beginPath();
      ctx.roundRect(110, 330, 860, 880, 34);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(126, 346, 828, 848, 24);
      ctx.clip();
      if (loadedPhoto) {
        drawCoverImage(
          ctx,
          loadedPhoto.source,
          loadedPhoto.width,
          loadedPhoto.height,
          126,
          346,
          828,
          848,
        );
      } else {
        ctx.fillStyle = '#F3ECE1';
        ctx.fillRect(126, 346, 828, 848);
      }
      ctx.restore();

      // Mini tilted polaroid inset at bottom-left corner of hero photo
      if (loadedPhoto) {
        ctx.save();
        ctx.translate(215, 1140);
        ctx.rotate((-8 * Math.PI) / 180);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 12;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(-124, -142, 248, 294, 12);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-108, -126, 216, 216, 6);
        ctx.clip();
        drawCoverImage(
          ctx,
          loadedPhoto.source,
          loadedPhoto.width,
          loadedPhoto.height,
          -108,
          -126,
          216,
          216,
        );
        ctx.restore();

        ctx.fillStyle = '#121013';
        ctx.font = '700 18px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KHAZNA · خزنة', 0, 120);
        ctx.restore();
      }

      // Tilted modern ribbon pill with item name
      ctx.save();
      ctx.translate(460, 1345);
      ctx.rotate((-2.2 * Math.PI) / 180);
      ctx.font = '900 38px "Unbounded", sans-serif';
      const tagLines = wrapTextLines(ctx, transaction.name, 700, 1);
      const tagLabel = tagLines[0] ?? transaction.name;
      const pillW = Math.min(760, Math.max(360, ctx.measureText(tagLabel).width + 72));
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = palette.pillHex;
      ctx.beginPath();
      ctx.roundRect(-pillW / 2, -46, pillW, 92, 18);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = '#121013';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagLabel, 0, 2);
      ctx.restore();

      // Optional note below tilted tag
      const noteText = transaction.note?.trim();
      if (showNote && noteText) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 248, 240, 0.88)';
        ctx.font = '600 28px "Space Grotesk", sans-serif';
        ctx.textBaseline = 'top';
        const noteLines = wrapTextLines(ctx, noteText, 560, 2);
        noteLines.forEach((line, i) => {
          ctx.fillText(line, 96, 1445 + i * 40);
        });
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 248, 240, 0.78)';
        ctx.font = '700 26px "Space Grotesk", sans-serif';
        ctx.fillText('Catatan pengeluaran harian · 100% lokal', 96, 1460);
        ctx.restore();
      }

      // Round standout price stamp (inspired by "ONLY 7K!" circular badge)
      ctx.save();
      const stampX = 860;
      const stampY = 1525;
      const stampR = 136;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = showPrice ? palette.badgeHex : '#2A262B';
      ctx.beginPath();
      ctx.arc(stampX, stampY, stampR, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Dashed inner stamp ring
      ctx.strokeStyle = showPrice ? '#121013' : '#FFF8F0';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(stampX, stampY, stampR - 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (showPrice) {
        const compactPrice = formatCompactRupiah(transaction.amount);
        ctx.fillStyle = '#121013';
        ctx.font = '700 20px "Space Grotesk", sans-serif';
        ctx.fillText('TERCATAT', stampX, stampY - 42);

        let badgeFont = 52;
        ctx.font = `900 ${badgeFont}px "Unbounded", sans-serif`;
        while (badgeFont > 30 && ctx.measureText(compactPrice).width > 210) {
          badgeFont -= 4;
          ctx.font = `900 ${badgeFont}px "Unbounded", sans-serif`;
        }
        ctx.fillText(compactPrice, stampX, stampY + 4);

        ctx.font = '700 18px "Space Grotesk", sans-serif';
        ctx.fillText(priceText, stampX, stampY + 48);
      } else {
        ctx.fillStyle = '#FFF8F0';
        ctx.font = '700 22px "Space Grotesk", sans-serif';
        ctx.fillText('NOMINAL', stampX, stampY - 16);
        ctx.fillText('PRIVAT', stampX, stampY + 18);
      }
      ctx.restore();

      // Clean footer above bottom safe zone
      ctx.save();
      ctx.fillStyle = 'rgba(255, 248, 240, 0.72)';
      ctx.font = '700 22px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('khazna · catatan belanja lokal', 540, 1715);
      ctx.restore();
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
