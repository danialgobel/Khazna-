import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CaretLeft,
  CaretRight,
  DownloadSimple,
  FilmStrip,
  Images,
  Pause,
  Play,
  ShareNetwork,
  StopCircle,
  WarningCircle,
} from '@phosphor-icons/react';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Card';
import type { PeriodRecap } from '../../services/analytics';
import { getMainMediaMap } from '../../db/transactionRepo';
import {
  detectVideoCapabilities,
  type VideoCapabilityReport,
} from '../../services/video/capabilities';
import { buildWrappedPayload } from '../../services/video/wrappedScenes';
import {
  drawWrappedFrame,
  WRAPPED_HEIGHT,
  WRAPPED_WIDTH,
  type WrappedRenderAssets,
} from '../../services/video/wrappedRenderer';
import {
  exportWrappedPngPackZip,
  exportWrappedVideo,
  loadRenderAssetsForMainThread,
  type VideoExportResult,
} from '../../services/video/exporter';
import { canShareFiles, downloadBlob, shareFileWithNativeSheet } from '../../services/webShare';
import logoUrl from '../../assets/khazna-logo.png';

interface WrappedPlayerProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  recap: PeriodRecap;
}

export function WrappedPlayer({
  open,
  onClose,
  userName,
  recap,
}: WrappedPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const assetsCleanupRef = useRef<(() => void) | null>(null);
  const assetsRef = useRef<WrappedRenderAssets | null>(null);
  const mediaBlobsRef = useRef<Map<string, Blob>>(new Map());
  const currentTimeRef = useRef(0);

  const payload = useMemo(() => buildWrappedPayload(userName, recap), [userName, recap]);

  const [capability, setCapability] = useState<VideoCapabilityReport | null>(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [fpsChoice, setFpsChoice] = useState<30 | 60>(30);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResult, setExportResult] = useState<VideoExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [pngPacking, setPngPacking] = useState(false);
  const [slideExporting, setSlideExporting] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  // Load capability & required images when opened
  useEffect(() => {
    if (!open) {
      abortControllerRef.current?.abort();
      assetsCleanupRef.current?.();
      assetsCleanupRef.current = null;
      assetsRef.current = null;
      return;
    }

    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      currentTimeRef.current = 0;
      setActiveSceneIdx(0);
      setPlaying(true);
      setExportResult(null);
      setExportError(null);
      setIsExporting(false);
      setAssetsReady(false);

      const [cap, blobs] = await Promise.all([
        detectVideoCapabilities(),
        getMainMediaMap(payload.requiredMediaIds),
      ]);
      if (cancelled) return;
      setCapability(cap);
      mediaBlobsRef.current = blobs;

      const loaded = await loadRenderAssetsForMainThread(logoUrl, blobs);
      if (cancelled) {
        loaded.cleanup();
        return;
      }
      assetsRef.current = loaded.assets;
      assetsCleanupRef.current = loaded.cleanup;
      setAssetsReady(true);
    })();

    return () => {
      cancelled = true;
      abortControllerRef.current?.abort();
      assetsCleanupRef.current?.();
      assetsCleanupRef.current = null;
      assetsRef.current = null;
    };
  }, [open, payload]);

  // Preview animation loop: draws directly to canvas via ref (zero 60fps React re-renders so mobile UI never freezes)
  useEffect(() => {
    if (!open || !assetsReady || !assetsRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const assets = assetsRef.current;
    if (!canvas || !ctx) return;

    drawWrappedFrame(
      ctx,
      payload,
      assets,
      currentTimeRef.current,
      canvas.width,
      canvas.height,
    );

    if (!playing || isExporting) return;

    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = lastTs;
    let lastReportedIdx = -1;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      let nextTime = currentTimeRef.current + dt;
      if (nextTime >= payload.totalDurationSec) {
        nextTime = 0;
      }
      currentTimeRef.current = nextTime;

      // Cap preview canvas redraw to ~30fps on mobile to keep UI touch events silky smooth
      if (now - lastDrawTs >= 30) {
        lastDrawTs = now;
        drawWrappedFrame(
          ctx,
          payload,
          assets,
          nextTime,
          canvas.width,
          canvas.height,
        );
      }

      const idx = Math.max(
        0,
        payload.scenes.findIndex((s) => nextTime >= s.startSec && nextTime < s.endSec),
      );
      if (idx !== lastReportedIdx) {
        lastReportedIdx = idx;
        setActiveSceneIdx(idx);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, assetsReady, playing, isExporting, payload]);

  const jumpScene = (delta: number) => {
    const nextIdx = Math.max(
      0,
      Math.min(payload.scenes.length - 1, activeSceneIdx + delta),
    );
    const targetTime = payload.scenes[nextIdx].startSec + 0.08;
    currentTimeRef.current = targetTime;
    setActiveSceneIdx(nextIdx);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && assetsRef.current) {
      drawWrappedFrame(ctx, payload, assetsRef.current, targetTime, canvas.width, canvas.height);
    }
  };

  const handleStartVideoExport = async () => {
    if (!capability || isExporting) return;
    setIsExporting(true);
    setExportProgress(0);
    setExportError(null);
    setExportResult(null);

    const ac = new AbortController();
    abortControllerRef.current = ac;

    try {
      const result = await exportWrappedVideo({
        payload,
        logoUrl,
        mediaBlobs: mediaBlobsRef.current,
        fps: fpsChoice,
        capability,
        onProgress: (p) => setExportProgress(p),
        signal: ac.signal,
      });
      setExportResult(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportError('Ekspor video dibatalkan.');
      } else {
        setExportError(
          err instanceof Error
            ? err.message
            : 'Gagal mengekspor video pada perangkat ini.',
        );
      }
    } finally {
      setIsExporting(false);
      abortControllerRef.current = null;
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleDownloadPngPack = async () => {
    setPngPacking(true);
    setExportError(null);
    try {
      const pack = await exportWrappedPngPackZip({
        payload,
        logoUrl,
        mediaBlobs: mediaBlobsRef.current,
      });
      downloadBlob(pack.blob, pack.filename);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat paket gambar Story PNG.',
      );
    } finally {
      setPngPacking(false);
    }
  };

  const captureCurrentSlidePng = async (): Promise<{ blob: Blob; filename: string }> => {
    if (!assetsRef.current) {
      throw new Error('Aset visual Wrapped belum siap.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = WRAPPED_WIDTH;
    canvas.height = WRAPPED_HEIGHT;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
      const scene = payload.scenes[activeSceneIdx];
      const settledTime = scene
        ? Math.max(currentTimeRef.current, scene.startSec + scene.durationSec * 0.72)
        : currentTimeRef.current;

      drawWrappedFrame(
        ctx,
        payload,
        assetsRef.current,
        settledTime,
        WRAPPED_WIDTH,
        WRAPPED_HEIGHT,
      );

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!pngBlob) throw new Error('Gagal merender gambar slide Story.');

      return {
        blob: pngBlob,
        filename: `khazna-wrapped-slide-${activeSceneIdx + 1}.png`,
      };
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  };

  const handleDownloadCurrentSlidePng = async () => {
    if (!assetsRef.current || slideExporting) return;
    setSlideExporting(true);
    setExportError(null);
    setShareNote(null);
    try {
      const { blob, filename } = await captureCurrentSlidePng();
      downloadBlob(blob, filename);
      setShareNote('Slide Story PNG (1080x1920) siap. Unggah langsung ke IG Story atau WhatsApp.');
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membuat gambar slide Wrapped.',
      );
    } finally {
      setSlideExporting(false);
    }
  };

  const handleShareCurrentSlidePng = async () => {
    if (!assetsRef.current || slideExporting) return;
    setSlideExporting(true);
    setExportError(null);
    setShareNote(null);
    try {
      const { blob, filename } = await captureCurrentSlidePng();
      const file = new File([blob], filename, { type: 'image/png' });

      if (canShareFiles([file])) {
        const shareStatus = await shareFileWithNativeSheet({
          file,
          title: `Khazna Wrapped - ${payload.periodTitle}`,
          text: `Rekap pengeluaran ${payload.periodTitle} di Khazna (خزنة).`,
        });
        if (shareStatus === 'shared') {
          setShareNote('Slide berhasil dikirim lewat panel bagikan.');
        } else if (shareStatus === 'unsupported') {
          downloadBlob(blob, filename);
          setShareNote('Slide Story PNG diunduh. Kamu bisa unggah ke Instagram Story.');
        }
      } else {
        downloadBlob(blob, filename);
        setShareNote('Slide Story PNG (1080x1920) siap. Diunggah ke Story atau WhatsApp kapan saja.');
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Gagal membagikan gambar slide Wrapped.',
      );
    } finally {
      setSlideExporting(false);
    }
  };

  const exportedFile = exportResult
    ? new File([exportResult.blob], exportResult.filename, {
        type: exportResult.mimeType,
      })
    : null;
  const canShareVideo = exportedFile ? canShareFiles([exportedFile]) : false;

  const canExportVideo =
    capability && capability.recommendedStrategy !== 'png-pack-only';

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Khazna Wrapped"
      fullScreenMobile
      maxWidthClass="max-w-[560px]"
    >
      <div className="space-y-4">
        {/* Preview Canvas (scaled display, logical 1080x1920 engine) */}
        <div className="mx-auto w-full max-w-[270px] aspect-[9/16] bg-ink border-[3px] border-ink rounded-[14px] shadow-brutal-lg overflow-hidden relative">
          <canvas
            ref={canvasRef}
            width={540}
            height={960}
            className="w-full h-full block"
          />
          {!assetsReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink text-surface text-xs font-bold">
              Menyiapkan Wrapped...
            </div>
          )}
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between gap-2 bg-surface border-[2.5px] border-ink rounded-[12px] p-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Scene sebelumnya"
            onClick={() => jumpScene(-1)}
          >
            <CaretLeft size={20} weight="bold" />
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={16} weight="bold" /> : <Play size={16} weight="bold" />}
            <span>{playing ? 'Jeda' : 'Putar'}</span>
          </Button>

          <span className="text-xs font-bold text-ink-muted tabular-nums">
            {activeSceneIdx + 1}/{payload.scenes.length}
          </span>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Scene berikutnya"
            onClick={() => jumpScene(1)}
          >
            <CaretRight size={20} weight="bold" />
          </Button>
        </div>

        {/* Capability Notice & FPS Selector */}
        {capability && (
          <div className="p-3 bg-surface-muted border-2 border-ink rounded-[10px] text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge
                variant={
                  capability.recommendedStrategy === 'webcodecs-mp4' ||
                  capability.recommendedStrategy === 'mediarecorder-mp4'
                    ? 'success'
                    : 'warning'
                }
              >
                {capability.recommendedStrategy === 'webcodecs-mp4'
                  ? 'MP4 H.264 Native Ready'
                  : capability.recommendedStrategy === 'mediarecorder-mp4'
                    ? 'MP4 via MediaRecorder'
                    : capability.recommendedStrategy === 'webm-fallback'
                      ? 'Fallback WebM'
                      : 'Story PNG Only'}
              </Badge>

              {capability.supports60Fps && (
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-ink-muted">FPS:</span>
                  <button
                    type="button"
                    onClick={() => setFpsChoice(30)}
                    className={`px-2 py-1 border-2 border-ink rounded-[6px] font-bold cursor-pointer ${
                      fpsChoice === 30 ? 'bg-primary text-primary-fg' : 'bg-surface'
                    }`}
                  >
                    30
                  </button>
                  <button
                    type="button"
                    onClick={() => setFpsChoice(60)}
                    className={`px-2 py-1 border-2 border-ink rounded-[6px] font-bold cursor-pointer ${
                      fpsChoice === 60 ? 'bg-primary text-primary-fg' : 'bg-surface'
                    }`}
                  >
                    60
                  </button>
                </div>
              )}
            </div>
            <p className="text-ink-muted leading-relaxed">{capability.explanation}</p>
          </div>
        )}

        {/* Export Progress */}
        {isExporting && (
          <div className="p-3 bg-surface border-[2.5px] border-ink rounded-[12px] space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Merender Video 1080x1920...</span>
              <span className="tabular-nums">{Math.round(exportProgress * 100)}%</span>
            </div>
            <div className="w-full h-3 bg-surface-muted border-2 border-ink rounded-[6px] overflow-hidden">
              <div
                className="h-full bg-primary transition-[width] duration-150"
                style={{ width: `${Math.round(exportProgress * 100)}%` }}
              />
            </div>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleCancelExport}
              className="w-full"
            >
              <StopCircle size={18} weight="bold" />
              <span>Batalkan Render</span>
            </Button>
          </div>
        )}

        {exportError && (
          <div
            role="alert"
            className="p-3 bg-danger-bg border-2 border-danger rounded-[10px] flex items-start gap-2 text-xs font-medium text-ink"
          >
            <WarningCircle size={18} weight="bold" className="shrink-0 text-danger mt-0.5" />
            <span>{exportError}</span>
          </div>
        )}

        {/* Completed Export Actions */}
        {exportResult && (
          <div className="p-3 bg-success-bg border-[2.5px] border-ink rounded-[12px] space-y-2.5">
            <p className="text-xs font-bold text-ink">
              Video {exportResult.formatLabel} ({exportResult.fps} FPS) selesai dibuat. Video disimpan sementara di memori agar tidak memenuhi storage HP.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {canShareVideo && exportedFile && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() =>
                    shareFileWithNativeSheet({
                      file: exportedFile,
                      title: `Khazna Wrapped - ${payload.periodTitle}`,
                      text: `Rekap pengeluaran ${payload.periodTitle} di Khazna.`,
                    })
                  }
                >
                  <ShareNetwork size={18} weight="bold" />
                  <span>Bagikan {exportResult.formatLabel}</span>
                </Button>
              )}
              <Button
                type="button"
                variant={canShareVideo ? 'outline' : 'primary'}
                onClick={() => downloadBlob(exportResult.blob, exportResult.filename)}
                className={canShareVideo ? '' : 'sm:col-span-2'}
              >
                <DownloadSimple size={18} weight="bold" />
                <span>Unduh {exportResult.formatLabel}</span>
              </Button>
            </div>
          </div>
        )}

        {shareNote && (
          <div
            role="status"
            className="p-3 bg-success-bg border-2 border-ink rounded-[10px] text-xs font-bold text-ink"
          >
            {shareNote}
          </div>
        )}

        {/* Primary Export Actions */}
        {!isExporting && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {canExportVideo && (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={handleStartVideoExport}
                  disabled={!assetsReady}
                >
                  <FilmStrip size={20} weight="bold" />
                  <span>
                    {capability?.recommendedStrategy === 'webm-fallback'
                      ? 'Ekspor Video WebM'
                      : 'Ekspor Video MP4'}
                  </span>
                </Button>
              )}

              <Button
                type="button"
                variant={canExportVideo ? 'outline' : 'primary'}
                size="lg"
                onClick={handleShareCurrentSlidePng}
                disabled={!assetsReady || slideExporting}
                className={canExportVideo ? '' : 'sm:col-span-2'}
              >
                <ShareNetwork size={20} weight="bold" />
                <span>{slideExporting ? 'Menyiapkan...' : 'Bagikan Slide (Story)'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleDownloadCurrentSlidePng}
                disabled={!assetsReady || slideExporting}
              >
                <DownloadSimple size={18} weight="bold" />
                <span>Unduh Slide PNG</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleDownloadPngPack}
                disabled={!assetsReady || pngPacking}
              >
                <Images size={18} weight="bold" />
                <span>{pngPacking ? 'Menyiapkan ZIP...' : 'Unduh Semua Slide (ZIP PNG)'}</span>
              </Button>
            </div>

            <p className="text-[11px] font-medium text-ink-muted text-center px-1">
              Di iPhone, tekan <strong>Bagikan</strong> lalu pilih <strong>Simpan Video</strong> atau <strong>Simpan Gambar</strong> untuk langsung masuk ke Galeri / Photos.
            </p>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
