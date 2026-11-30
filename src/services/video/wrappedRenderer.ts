import type { WrappedPayload, WrappedScene } from './wrappedScenes';
import { formatCompactRupiah, formatDateId, formatRupiah } from '../../utils/format';

export type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface WrappedRenderAssets {
  logo: CanvasImageSource | null;
  mediaById: Record<string, { source: CanvasImageSource; width: number; height: number }>;
}

export const WRAPPED_WIDTH = 1080;
export const WRAPPED_HEIGHT = 1920;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function drawBrutalPanel(
  ctx: Canvas2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  borderWidth = 6,
  shadowOffset = 14,
  radius = 24,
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

function drawImageCover(
  ctx: Canvas2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  if (srcW <= 0 || srcH <= 0) return;
  const targetRatio = dw / dh;
  const srcRatio = srcW / srcH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapLines(
  ctx: Canvas2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  if (!words[0]) return [];
  const lines: string[] = [];
  let line = '';

  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) {
        lines.push(line);
        line = w;
      } else {
        lines.push(w.slice(0, 18));
        line = '';
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);

  if (lines.length === maxLines && words.length > lines.join(' ').split(/\s+/).length) {
    let last = lines[maxLines - 1];
    while (last.length > 3 && ctx.measureText(`${last}...`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}...`;
  }
  return lines;
}

function drawTopBar(ctx: Canvas2D, assets: WrappedRenderAssets, label: string, darkBg = false) {
  ctx.save();
  if (assets.logo) {
    ctx.drawImage(assets.logo, 72, 138, 72, 72);
  }
  ctx.fillStyle = darkBg ? '#FFF8F0' : '#121013';
  ctx.font = '900 28px "Unbounded", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('KHAZNA', 162, 162);

  ctx.fillStyle = darkBg ? '#FC5501' : '#524C48';
  ctx.font = '700 22px "Space Grotesk", sans-serif';
  ctx.fillText(label.toUpperCase(), 162, 198);
  ctx.restore();
}

function drawProgressStrip(
  ctx: Canvas2D,
  scenes: WrappedScene[],
  activeIdx: number,
  sceneProgress: number,
  darkBg = false,
) {
  const total = scenes.length;
  const startX = 72;
  const fullW = 936;
  const gap = 10;
  const segW = (fullW - gap * (total - 1)) / total;
  const y = 92;

  for (let i = 0; i < total; i++) {
    const sx = startX + i * (segW + gap);
    ctx.fillStyle = darkBg ? 'rgba(255,248,240,0.25)' : 'rgba(18,16,19,0.18)';
    ctx.beginPath();
    ctx.roundRect(sx, y, segW, 10, 5);
    ctx.fill();

    const fillRatio = i < activeIdx ? 1 : i === activeIdx ? clamp01(sceneProgress) : 0;
    if (fillRatio > 0) {
      ctx.fillStyle = darkBg ? '#FC5501' : '#121013';
      ctx.beginPath();
      ctx.roundRect(sx, y, Math.max(8, segW * fillRatio), 10, 5);
      ctx.fill();
    }
  }
}

function drawGeometricBackdrop(
  ctx: Canvas2D,
  sceneKind: WrappedScene['kind'],
  p: number,
  darkBg: boolean,
) {
  ctx.save();
  const driftX = p * 54;
  const strokeColor = darkBg
    ? 'rgba(252, 85, 1, 0.14)'
    : sceneKind === 'total'
      ? 'rgba(18, 16, 19, 0.08)'
      : 'rgba(252, 85, 1, 0.08)';

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;

  // Architectural diagonal accent stripes
  for (let i = -2; i < 8; i++) {
    const x = i * 220 + driftX;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 320, WRAPPED_HEIGHT);
    ctx.stroke();
  }

  // Animated corner brackets snapping in on scene entry
  const bracketEnter = easeOutCubic(p / 0.24);
  const bracketExit = p > 0.88 ? 1 - easeOutCubic((p - 0.88) / 0.12) : 1;
  const bracketScale = clamp01(bracketEnter * bracketExit);
  if (bracketScale > 0.05) {
    ctx.strokeStyle = darkBg ? '#FC5501' : '#121013';
    ctx.lineWidth = 5;
    const len = 46 * bracketScale;
    const padX = 48;
    const topY = 248;
    const botY = WRAPPED_HEIGHT - 88;

    ctx.beginPath();
    // Top-left bracket
    ctx.moveTo(padX, topY + len);
    ctx.lineTo(padX, topY);
    ctx.lineTo(padX + len, topY);
    // Bottom-right bracket
    ctx.moveTo(WRAPPED_WIDTH - padX - len, botY);
    ctx.lineTo(WRAPPED_WIDTH - padX, botY);
    ctx.lineTo(WRAPPED_WIDTH - padX, botY - len);
    ctx.stroke();
  }

  ctx.restore();
}

function drawAnimatedLogoBadge(
  ctx: Canvas2D,
  logo: CanvasImageSource | null,
  cx: number,
  cy: number,
  radius: number,
  p: number,
  ringColor: string,
) {
  if (!logo) return;
  ctx.save();
  const logoPop = clamp01(easeOutBack(p / 0.34));
  const scale = 0.82 + 0.18 * logoPop;
  const spin = p * Math.PI * 0.65;

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dashed orbiting Neo-Brutalist ring
  ctx.save();
  ctx.rotate(spin);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 6;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, radius + 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Solid ink border plate
  ctx.fillStyle = '#121013';
  ctx.beginPath();
  ctx.arc(6, 8, radius + 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF8F0';
  ctx.strokeStyle = '#121013';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(logo, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();

  ctx.restore();
}

function drawKineticTicker(ctx: Canvas2D, timeSec: number, darkBg: boolean) {
  ctx.save();
  const y = WRAPPED_HEIGHT - 54;
  ctx.fillStyle = darkBg ? 'rgba(255, 248, 240, 0.16)' : 'rgba(18, 16, 19, 0.12)';
  ctx.font = '900 20px "Space Grotesk", sans-serif';
  ctx.textBaseline = 'middle';
  const phrase = 'KHAZNA WRAPPED  ·  خزنة  ·  100% LOKAL  ·  ';
  const phraseWidth = Math.max(420, ctx.measureText(phrase).width);
  const offset = -((timeSec * 90) % phraseWidth);
  for (let x = offset; x < WRAPPED_WIDTH + phraseWidth; x += phraseWidth) {
    ctx.fillText(phrase, x, y);
  }
  ctx.restore();
}

function drawKineticTransitionWipe(
  ctx: Canvas2D,
  p: number,
  activeIdx: number,
  totalScenes: number,
) {
  // Continuous diagonal kinetic wipe between scenes so frames morph smoothly instead of hard cuts
  const entering = activeIdx > 0 && p < 0.16;
  const exiting = activeIdx < totalScenes - 1 && p > 0.86;
  if (!entering && !exiting) return;

  ctx.save();
  if (entering) {
    const t = easeOutCubic(p / 0.16);
    const shiftX = t * (WRAPPED_WIDTH + 340);
    ctx.fillStyle = activeIdx % 2 === 0 ? '#FC5501' : '#121013';
    ctx.beginPath();
    ctx.moveTo(shiftX, 0);
    ctx.lineTo(WRAPPED_WIDTH + 320, 0);
    ctx.lineTo(WRAPPED_WIDTH + 320, WRAPPED_HEIGHT);
    ctx.lineTo(shiftX - 280, WRAPPED_HEIGHT);
    ctx.closePath();
    ctx.fill();
  } else if (exiting) {
    const t = easeOutCubic((p - 0.86) / 0.14);
    const frontX = -320 + t * (WRAPPED_WIDTH + 640);
    ctx.fillStyle = (activeIdx + 1) % 2 === 0 ? '#FC5501' : '#121013';
    ctx.beginPath();
    ctx.moveTo(-320, 0);
    ctx.lineTo(frontX, 0);
    ctx.lineTo(frontX - 280, WRAPPED_HEIGHT);
    ctx.lineTo(-320, WRAPPED_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawWrappedFrame(
  ctx: Canvas2D,
  payload: WrappedPayload,
  assets: WrappedRenderAssets,
  timeSec: number,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const scenes = payload.scenes;
  if (scenes.length === 0) return;

  let activeIdx = scenes.findIndex((s) => timeSec >= s.startSec && timeSec < s.endSec);
  if (activeIdx === -1) {
    activeIdx = timeSec >= payload.totalDurationSec ? scenes.length - 1 : 0;
  }

  const scene = scenes[activeIdx];
  const localT = Math.max(0, timeSec - scene.startSec);
  const p = clamp01(localT / scene.durationSec);
  const enter = easeOutCubic(p / 0.28);
  const pop = easeOutBack(p / 0.34);

  ctx.save();
  ctx.scale(canvasWidth / WRAPPED_WIDTH, canvasHeight / WRAPPED_HEIGHT);

  const isDark = scene.kind === 'cover' || scene.kind === 'closing';
  ctx.fillStyle = isDark ? '#121013' : scene.kind === 'total' ? '#FC5501' : '#FFF8F0';
  ctx.fillRect(0, 0, WRAPPED_WIDTH, WRAPPED_HEIGHT);

  drawGeometricBackdrop(ctx, scene.kind, p, isDark);
  drawKineticTicker(ctx, timeSec, isDark);
  drawProgressStrip(ctx, scenes, activeIdx, p, isDark);
  drawTopBar(ctx, assets, payload.periodTitle, isDark);

  if (scene.kind === 'cover') {
    const slideY = (1 - enter) * 80;
    ctx.save();
    ctx.translate(0, slideY);

    drawBrutalPanel(ctx, 72, 390, 936, 980, '#FC5501', 8, 20, 32);

    ctx.fillStyle = '#121013';
    ctx.font = '700 32px "Space Grotesk", sans-serif';
    ctx.fillText(`HALO, ${payload.userName.toUpperCase()}`, 124, 480);

    ctx.font = '900 84px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    const titleLines = ['REKAP', 'PENGELUARAN', 'KAMU'];
    titleLines.forEach((line, idx) => {
      const lineEnter = easeOutCubic((p - idx * 0.06) / 0.28);
      ctx.save();
      ctx.globalAlpha = clamp01(lineEnter);
      ctx.translate((1 - lineEnter) * -32, 0);
      ctx.fillText(line, 124, 545 + idx * 102);
      ctx.restore();
    });

    drawBrutalPanel(ctx, 124, 920, 832, 160, '#FFF8F0', 6, 10, 20);
    ctx.fillStyle = '#121013';
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.fillText('PERIODE REKAP', 160, 956);
    ctx.font = '900 44px "Unbounded", sans-serif';
    ctx.fillText(payload.periodTitle, 160, 1004);

    drawAnimatedLogoBadge(ctx, assets.logo, 850, 1228, 84, p, '#121013');

    ctx.fillStyle = '#121013';
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.fillText('Khazna (خزنة) Local Vault', 124, 1220);
    ctx.restore();
  } else if (scene.kind === 'total') {
    const animatedTotal = Math.round(payload.totalAmount * easeOutCubic(p / 0.55));
    const formatted = formatRupiah(animatedTotal);
    const scaleY = (1 - enter) * 70;

    ctx.save();
    ctx.translate(0, scaleY);
    ctx.fillStyle = '#121013';
    ctx.font = '900 48px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('TOTAL KELUAR', 72, 410);
    ctx.fillText('DI PERIODE INI', 72, 474);

    drawBrutalPanel(ctx, 72, 600, 936, 440, '#FFF8F0', 8, 20, 28);

    let fontSize = 86;
    ctx.font = `900 ${fontSize}px "Unbounded", sans-serif`;
    while (fontSize > 42 && ctx.measureText(formatted).width > 820) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px "Unbounded", sans-serif`;
    }
    ctx.fillStyle = '#121013';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatted, 120, 790);

    ctx.fillStyle = '#524C48';
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.fillText(`Dari ${payload.transactionCount} catatan transaksi tersimpan`, 120, 930);

    drawBrutalPanel(ctx, 72, 1120, 936, 220, '#121013', 6, 12, 24);
    ctx.fillStyle = '#FFF8F0';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText('RATA-RATA HARIAN', 120, 1190);
    ctx.fillStyle = '#FC5501';
    ctx.font = '900 52px "Unbounded", sans-serif';
    ctx.fillText(formatRupiah(payload.dailyAverage), 120, 1265);
    ctx.restore();
  } else if (scene.kind === 'count') {
    const animatedCount = Math.round(payload.transactionCount * easeOutCubic(p / 0.45));

    drawBrutalPanel(ctx, 72, 360, 936, 560, '#FFFFFF', 7, 16, 28);
    ctx.fillStyle = '#524C48';
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('SEBERAPA SERING KAMU BELANJA?', 120, 420);

    ctx.fillStyle = '#FC5501';
    ctx.font = '900 180px "Unbounded", sans-serif';
    ctx.fillText(String(animatedCount), 114, 490);

    ctx.fillStyle = '#121013';
    ctx.font = '900 44px "Unbounded", sans-serif';
    ctx.fillText('TRANSAKSI TERCATAT', 120, 730);

    const cardOffset = (1 - enter) * 60;
    ctx.save();
    ctx.translate(0, cardOffset);
    drawBrutalPanel(ctx, 72, 980, 936, 360, '#FC5501', 7, 16, 28);
    ctx.fillStyle = '#121013';
    ctx.font = '700 30px "Space Grotesk", sans-serif';
    ctx.fillText('RATA-RATA PER TRANSAKSI', 120, 1045);

    let avgFont = 66;
    const avgTxt = formatRupiah(payload.averagePerTransaction);
    ctx.font = `900 ${avgFont}px "Unbounded", sans-serif`;
    while (avgFont > 40 && ctx.measureText(avgTxt).width > 820) {
      avgFont -= 4;
      ctx.font = `900 ${avgFont}px "Unbounded", sans-serif`;
    }
    ctx.fillText(avgTxt, 120, 1135);
    ctx.restore();
  } else if (scene.kind === 'highest' && payload.highestTransaction) {
    const tx = payload.highestTransaction;
    const media = assets.mediaById[tx.mediaId];

    ctx.fillStyle = '#121013';
    ctx.font = '900 44px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('PENGELUARAN', 72, 310);
    ctx.fillStyle = '#FC5501';
    ctx.fillText('PALING BESAR', 72, 368);

    const scale = 0.92 + 0.08 * clamp01(pop);
    ctx.save();
    ctx.translate(540, 810);
    ctx.scale(scale, scale);
    drawBrutalPanel(ctx, -448, -360, 896, 720, '#FFFFFF', 7, 18, 24);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-424, -336, 848, 672, 14);
    ctx.clip();
    if (media) {
      drawImageCover(ctx, media.source, media.width, media.height, -424, -336, 848, 672);
    } else {
      ctx.fillStyle = '#F3ECE1';
      ctx.fillRect(-424, -336, 848, 672);
    }
    ctx.restore();
    ctx.strokeStyle = '#121013';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-424, -336, 848, 672, 14);
    ctx.stroke();
    ctx.restore();

    drawBrutalPanel(ctx, 72, 1230, 936, 360, '#FFFFFF', 7, 16, 24);
    ctx.fillStyle = '#524C48';
    ctx.font = '700 26px "Space Grotesk", sans-serif';
    ctx.fillText(formatDateId(tx.purchasedAt), 114, 1272);

    ctx.fillStyle = '#121013';
    ctx.font = '900 44px "Unbounded", sans-serif';
    const lines = wrapLines(ctx, tx.name, 840, 2);
    lines.forEach((l, i) => ctx.fillText(l, 114, 1326 + i * 56));

    const pText = formatRupiah(tx.amount);
    let pSize = 58;
    ctx.font = `900 ${pSize}px "Unbounded", sans-serif`;
    while (pSize > 36 && ctx.measureText(pText).width > 840) {
      pSize -= 4;
      ctx.font = `900 ${pSize}px "Unbounded", sans-serif`;
    }
    ctx.fillStyle = '#FC5501';
    ctx.fillText(pText, 114, 1466);
  } else if (scene.kind === 'frequent' && payload.mostFrequentItem) {
    const item = payload.mostFrequentItem;
    ctx.fillStyle = '#121013';
    ctx.font = '900 44px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('PALING SERING', 72, 360);
    ctx.fillStyle = '#FC5501';
    ctx.fillText('DIBELI', 72, 418);

    drawBrutalPanel(ctx, 72, 530, 936, 620, '#FFFFFF', 7, 18, 28);
    ctx.fillStyle = '#121013';
    ctx.font = '900 54px "Unbounded", sans-serif';
    const lines = wrapLines(ctx, item.displayName, 830, 3);
    lines.forEach((l, i) => ctx.fillText(l, 120, 600 + i * 72));

    drawBrutalPanel(ctx, 120, 880, 380, 180, '#FC5501', 5, 10, 20);
    ctx.fillStyle = '#121013';
    ctx.font = '900 72px "Unbounded", sans-serif';
    ctx.fillText(`${item.count}x`, 156, 916);
    ctx.font = '700 24px "Space Grotesk", sans-serif';
    ctx.fillText('DICATAT', 156, 1008);

    ctx.fillStyle = '#524C48';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(`Total: ${formatRupiah(item.totalAmount)}`, 540, 960);
  } else if (scene.kind === 'peakDay' && payload.peakDay) {
    const peak = payload.peakDay;
    ctx.fillStyle = '#121013';
    ctx.font = '900 46px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('HARI PALING', 72, 380);
    ctx.fillStyle = '#FC5501';
    ctx.fillText('BOROS', 72, 440);

    drawBrutalPanel(ctx, 72, 570, 936, 560, '#121013', 7, 18, 28);
    ctx.fillStyle = '#FFF8F0';
    ctx.font = '700 32px "Space Grotesk", sans-serif';
    ctx.fillText('PUNCAK PENGELUARAN', 124, 640);

    ctx.fillStyle = '#FC5501';
    ctx.font = '900 84px "Unbounded", sans-serif';
    ctx.fillText(peak.label, 124, 720);

    let peakFont = 64;
    const peakAmt = formatRupiah(peak.total);
    ctx.font = `900 ${peakFont}px "Unbounded", sans-serif`;
    while (peakFont > 38 && ctx.measureText(peakAmt).width > 820) {
      peakFont -= 4;
      ctx.font = `900 ${peakFont}px "Unbounded", sans-serif`;
    }
    ctx.fillStyle = '#FFF8F0';
    ctx.fillText(peakAmt, 124, 880);
  } else if (scene.kind === 'chart') {
    ctx.fillStyle = '#121013';
    ctx.font = '900 44px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('PERJALANAN', 72, 310);
    ctx.fillStyle = '#FC5501';
    ctx.fillText('PENGELUARANMU', 72, 368);

    drawBrutalPanel(ctx, 72, 490, 936, 1020, '#FFFFFF', 7, 16, 28);

    const buckets = payload.dailyBuckets;
    const maxVal = Math.max(1, ...buckets.map((b) => b.total));
    const chartLeft = 128;
    const chartBottom = 1360;
    const chartW = 824;
    const chartH = 720;
    const n = Math.max(1, buckets.length);
    const barSlot = chartW / n;
    const barW = Math.max(10, Math.min(72, barSlot * 0.68));
    const barAnim = easeOutCubic(p / 0.65);

    // Axis line
    ctx.strokeStyle = '#121013';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(chartLeft, chartBottom);
    ctx.lineTo(chartLeft + chartW, chartBottom);
    ctx.stroke();

    buckets.forEach((b, idx) => {
      const ratio = (b.total / maxVal) * barAnim;
      const bh = Math.max(b.total > 0 ? 12 : 0, Math.round(chartH * ratio));
      const bx = chartLeft + idx * barSlot + (barSlot - barW) / 2;
      const by = chartBottom - bh;

      if (bh > 0) {
        ctx.fillStyle = b.total === maxVal ? '#FC5501' : '#121013';
        ctx.strokeStyle = '#121013';
        ctx.lineWidth = 3;
        ctx.fillRect(bx, by, barW, bh);
        ctx.strokeRect(bx, by, barW, bh);

        if (b.total === maxVal && p > 0.45) {
          const badgePop = clamp01(easeOutBack((p - 0.45) / 0.25));
          ctx.save();
          ctx.translate(bx + barW / 2, by - 26);
          ctx.scale(badgePop, badgePop);
          ctx.fillStyle = '#FC5501';
          ctx.strokeStyle = '#121013';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-72, -20, 144, 34, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#121013';
          ctx.font = '900 18px "Space Grotesk", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('PUNCAK', 0, -2);
          ctx.restore();
        }
      }

      if (n <= 10 || idx % Math.ceil(n / 7) === 0 || idx === n - 1) {
        ctx.fillStyle = '#524C48';
        ctx.font = '700 20px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, bx + barW / 2, chartBottom + 24);
      }
    });
    ctx.textAlign = 'left';

    ctx.fillStyle = '#524C48';
    ctx.font = '700 24px "Space Grotesk", sans-serif';
    ctx.fillText(`Puncak harian: ${formatCompactRupiah(maxVal)}`, 128, 535);
  } else if (scene.kind === 'gallery') {
    ctx.fillStyle = '#121013';
    ctx.font = '900 44px "Unbounded", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('ARSIP FOTO', 72, 300);
    ctx.fillStyle = '#FC5501';
    ctx.fillText('TERBARU', 72, 358);

    const items = payload.galleryItems.slice(0, 4);
    const positions = [
      { x: 72, y: 470, w: 444, h: 520 },
      { x: 564, y: 520, w: 444, h: 520 },
      { x: 72, y: 1030, w: 444, h: 520 },
      { x: 564, y: 1080, w: 444, h: 520 },
    ];

    items.forEach((item, idx) => {
      const box = positions[idx];
      const itemDelay = idx * 0.1;
      const itemEnter = easeOutCubic((p - itemDelay) / 0.3);
      if (itemEnter <= 0.02) return;

      ctx.save();
      ctx.globalAlpha = itemEnter;
      ctx.translate(0, (1 - itemEnter) * 35);
      drawBrutalPanel(ctx, box.x, box.y, box.w, box.h, '#FFFFFF', 6, 12, 20);

      const img = assets.mediaById[item.mediaId];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(box.x + 16, box.y + 16, box.w - 32, box.h - 140, 12);
      ctx.clip();
      if (img) {
        drawImageCover(
          ctx,
          img.source,
          img.width,
          img.height,
          box.x + 16,
          box.y + 16,
          box.w - 32,
          box.h - 140,
        );
      } else {
        ctx.fillStyle = '#F3ECE1';
        ctx.fillRect(box.x + 16, box.y + 16, box.w - 32, box.h - 140);
      }
      ctx.restore();

      ctx.fillStyle = '#121013';
      ctx.font = '700 24px "Unbounded", sans-serif';
      const line = wrapLines(ctx, item.name, box.w - 40, 1)[0] ?? item.name;
      ctx.fillText(line, box.x + 20, box.y + box.h - 104);

      ctx.fillStyle = '#FC5501';
      ctx.font = '900 26px "Unbounded", sans-serif';
      ctx.fillText(formatRupiah(item.amount), box.x + 20, box.y + box.h - 60);
      ctx.restore();
    });
  } else if (scene.kind === 'closing') {
    const slideY = (1 - enter) * 60;
    ctx.save();
    ctx.translate(0, slideY);
    drawBrutalPanel(ctx, 72, 340, 936, 1100, '#FFF8F0', 8, 20, 32);

    // Grand finale animated Khazna logo showcase
    drawAnimatedLogoBadge(ctx, assets.logo, 540, 520, 94, p, '#FC5501');

    ctx.fillStyle = '#121013';
    ctx.font = '900 56px "Unbounded", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('KHAZNA (خزنة)', 540, 668);

    ctx.fillStyle = '#524C48';
    ctx.font = '700 32px "Space Grotesk", sans-serif';
    ctx.fillText(`Ringkasan ${payload.periodTitle}`, 540, 742);
    ctx.textAlign = 'left';

    drawBrutalPanel(ctx, 124, 830, 832, 230, '#FC5501', 6, 12, 22);
    ctx.fillStyle = '#121013';
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(`${payload.transactionCount} TRANSAKSI TERCATAT`, 160, 876);

    let closeFont = 60;
    const totTxt = formatRupiah(payload.totalAmount);
    ctx.font = `900 ${closeFont}px "Unbounded", sans-serif`;
    while (closeFont > 38 && ctx.measureText(totTxt).width > 760) {
      closeFont -= 4;
      ctx.font = `900 ${closeFont}px "Unbounded", sans-serif`;
    }
    ctx.fillText(totTxt, 160, 936);

    drawBrutalPanel(ctx, 124, 1118, 832, 168, '#121013', 6, 10, 20);
    ctx.fillStyle = '#FC5501';
    ctx.font = '900 28px "Unbounded", sans-serif';
    ctx.fillText('TERSIMPAN 100% LOKAL', 164, 1152);
    ctx.fillStyle = '#FFF8F0';
    ctx.font = '700 24px "Space Grotesk", sans-serif';
    ctx.fillText('Rekap ini dibuat langsung dari perangkatmu.', 164, 1204);
    ctx.restore();
  }

  drawKineticTransitionWipe(ctx, p, activeIdx, scenes.length);
  ctx.restore();
}
