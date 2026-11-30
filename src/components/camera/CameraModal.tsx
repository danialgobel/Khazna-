import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowsClockwise,
  Camera,
  CameraRotate,
  Check,
  UploadSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { cn } from '../../lib/utils';
import {
  ImageProcessingError,
  processCapturedPhoto,
  type ProcessedImageResult,
} from '../../services/imageProcessor';

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onPhotoReady: (processed: ProcessedImageResult, rawBlob: Blob) => void;
}

type CameraStatus =
  | 'native-ready'
  | 'initializing'
  | 'streaming'
  | 'preview'
  | 'processing'
  | 'fallback-only';

type CameraFacing = 'environment' | 'user';

function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function CameraModal({ open, onClose, onPhotoReady }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const fileGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const sessionIdRef = useRef(0);
  const facingModeRef = useRef<CameraFacing>('environment');

  const [facingMode, setFacingMode] = useState<CameraFacing>('environment');
  const [status, setStatus] = useState<CameraStatus>('initializing');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capturedRawBlob, setCapturedRawBlob] = useState<Blob | null>(null);
  const previewUrl = useObjectUrl(capturedRawBlob);

  const stopStream = useCallback(() => {
    sessionIdRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (requestedMode?: CameraFacing) => {
      const targetMode = requestedMode ?? facingModeRef.current;
      facingModeRef.current = targetMode;
      stopStream();

      const mySession = ++sessionIdRef.current;
      setErrorMsg(null);
      setCapturedRawBlob(null);

      const isSecure =
        typeof window !== 'undefined' &&
        (window.isSecureContext ||
          window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1');

      if (!isSecure) {
        if (sessionIdRef.current === mySession) {
          setStatus('fallback-only');
          setErrorMsg(
            'Kamera langsung membutuhkan koneksi aman (HTTPS atau localhost). Gunakan tombol unggah foto di bawah.',
          );
        }
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        if (sessionIdRef.current === mySession) {
          setStatus('fallback-only');
          setErrorMsg(
            'Browser ini tidak mendukung akses kamera langsung. Gunakan tombol ambil foto lewat aplikasi kamera perangkat.',
          );
        }
        return;
      }

      setStatus('initializing');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetMode },
            width: { ideal: 3840 },
            height: { ideal: 2160 },
          },
          audio: false,
        });
        if (sessionIdRef.current !== mySession) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (sessionIdRef.current === mySession) {
          setStatus('streaming');
        }
      } catch (err) {
        if (sessionIdRef.current !== mySession) return;
        stopStream();
        setStatus('fallback-only');
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setErrorMsg(
            'Izin kamera ditolak. Kamu tetap bisa memotret lewat aplikasi kamera sistem atau memilih foto dari galeri.',
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setErrorMsg(
            'Kamera yang dipilih tidak ditemukan pada perangkat ini. Pilih foto lewat unggah file.',
          );
        } else {
          setErrorMsg(
            'Kamera tidak dapat dibuka saat ini. Silakan pakai tombol ambil/pilih foto di bawah.',
          );
        }
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      return;
    }

    let cancelled = false;
    const boot = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setFacingMode('environment');
      setErrorMsg(null);
      setCapturedRawBlob(null);
      if (isTouchDevice()) {
        // Prefer native OS camera on mobile for crisp HDR sensor quality and zero repeated browser prompts
        setStatus('native-ready');
      } else {
        await startCamera('environment');
      }
    };
    boot();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, startCamera, stopStream]);

  const handleFlipCamera = () => {
    const nextMode: CameraFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    void startCamera(nextMode);
  };

  const handleSnap = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setErrorMsg('Kamera belum siap menampilkan gambar. Tunggu sebentar lalu coba lagi.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorMsg('Gagal menangkap frame kamera.');
      return;
    }
    if (facingModeRef.current === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94),
    );
    canvas.width = 0;
    canvas.height = 0;

    if (!blob) {
      setErrorMsg('Gagal menyimpan hasil bidikan kamera.');
      return;
    }

    stopStream();
    setCapturedRawBlob(blob);
    setStatus('preview');
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && file.size === 0) {
      setErrorMsg('File yang dipilih bukan gambar yang valid.');
      return;
    }
    stopStream();
    setErrorMsg(null);
    setCapturedRawBlob(file);
    setStatus('preview');
  };

  const handleRetake = () => {
    setCapturedRawBlob(null);
    setErrorMsg(null);
    if (isTouchDevice()) {
      setStatus('native-ready');
    } else {
      void startCamera(facingModeRef.current);
    }
  };

  const handleContinue = async () => {
    if (!capturedRawBlob) return;
    setStatus('processing');
    setErrorMsg(null);
    try {
      const processed = await processCapturedPhoto(capturedRawBlob);
      onPhotoReady(processed, capturedRawBlob);
    } catch (err) {
      setStatus('preview');
      if (err instanceof ImageProcessingError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Foto tidak dapat diproses. Coba ambil ulang atau pilih file JPEG/PNG/WebP.');
      }
    }
  };

  const handleClose = () => {
    stopStream();
    setCapturedRawBlob(null);
    setErrorMsg(null);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title="Potret Pengeluaran"
      fullScreenMobile
      maxWidthClass="max-w-[520px]"
    >
      <input
        ref={fileCaptureInputRef}
        type="file"
        accept="image/*"
        capture={facingMode}
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Ambil foto menggunakan kamera sistem"
      />
      <input
        ref={fileGalleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Pilih foto dari galeri perangkat"
      />

      {errorMsg && (
        <div
          role="alert"
          className="mb-3 p-3 bg-warning-bg border-2 border-ink rounded-[10px] flex items-start gap-2.5 text-sm font-medium text-ink"
        >
          <WarningCircle size={20} weight="bold" className="shrink-0 mt-0.5 text-warning" />
          <span>{errorMsg}</span>
        </div>
      )}

      {status === 'native-ready' && (
        <div className="space-y-3 py-1">
          <div className="p-4 bg-surface border-[2.5px] border-ink rounded-[12px] shadow-brutal-xs space-y-1.5">
            <p className="font-head font-black text-sm text-ink">
              Siap Memotret dengan Kamera HP
            </p>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              Menggunakan kamera asli perangkatmu agar hasil foto jernih penuh (HDR) tanpa meminta izin browser berulang kali.
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => fileCaptureInputRef.current?.click()}
            className="w-full"
          >
            <Camera size={22} weight="bold" />
            <span>Buka Kamera HP</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => fileGalleryInputRef.current?.click()}
            className="w-full"
          >
            <UploadSimple size={18} weight="bold" />
            <span>Pilih dari Galeri</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void startCamera('environment')}
            className="w-full"
          >
            <ArrowsClockwise size={16} weight="bold" />
            <span>Atau Gunakan Kamera Browser</span>
          </Button>
        </div>
      )}

      {(status === 'initializing' || status === 'streaming') && (
        <div className="space-y-4">
          <div className="relative aspect-[3/4] w-full bg-ink rounded-[12px] border-[2.5px] border-ink overflow-hidden shadow-brutal-md">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={cn(
                'w-full h-full object-cover',
                facingMode === 'user' && 'scale-x-[-1]',
              )}
            />
            {status === 'streaming' && (
              <button
                type="button"
                onClick={handleFlipCamera}
                aria-label={
                  facingMode === 'environment'
                    ? 'Ganti ke kamera depan'
                    : 'Ganti ke kamera belakang'
                }
                className="absolute top-3 right-3 z-10 min-h-[44px] px-3 py-1.5 inline-flex items-center gap-1.5 bg-surface/95 text-ink border-2 border-ink rounded-[10px] shadow-brutal-xs text-xs font-bold hover:bg-surface cursor-pointer"
              >
                <CameraRotate size={18} weight="bold" />
                <span>{facingMode === 'environment' ? 'Kamera Depan' : 'Kamera Belakang'}</span>
              </button>
            )}
            {status === 'initializing' && (
              <div className="absolute inset-0 flex items-center justify-center bg-ink/85 text-surface text-sm font-bold px-4 text-center">
                Meminta izin dan menyiapkan{' '}
                {facingMode === 'user' ? 'kamera depan' : 'kamera belakang'}...
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <Button
              type="button"
              size="lg"
              onClick={handleSnap}
              disabled={status !== 'streaming'}
              className="w-full"
            >
              <Camera size={22} weight="bold" />
              <span>Ambil Foto</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => fileGalleryInputRef.current?.click()}
              className="w-full"
            >
              <UploadSimple size={18} weight="bold" />
              <span>Pilih dari Galeri</span>
            </Button>

            <p className="text-[11px] font-medium text-ink-muted text-center px-2">
              Safari iOS kadang meminta izin kamera ulang tiap sesi dibuka. Untuk permanen, atur Safari &gt; Kamera menjadi Izinkan di Pengaturan iPhone.
            </p>
          </div>
        </div>
      )}

      {status === 'fallback-only' && (
        <div className="space-y-3 py-2">
          <div className="p-4 bg-surface-muted border-[2.5px] border-ink rounded-[12px]">
            <p className="font-head font-bold text-sm text-ink">
              Gunakan Kamera Sistem atau Galeri
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Foto akan tetap diolah otomatis menjadi arsip hemat ruang (maksimal 2048 px) sebelum disimpan ke penyimpanan lokal.
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => fileCaptureInputRef.current?.click()}
            className="w-full"
          >
            <Camera size={20} weight="bold" />
            <span>Buka Kamera Sistem</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => fileGalleryInputRef.current?.click()}
            className="w-full"
          >
            <UploadSimple size={18} weight="bold" />
            <span>Pilih Foto dari File / Galeri</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void startCamera(facingModeRef.current)}
            className="w-full"
          >
            <ArrowsClockwise size={16} weight="bold" />
            <span>Coba Buka Kamera Browser Lagi</span>
          </Button>
        </div>
      )}

      {(status === 'preview' || status === 'processing') && (
        <div className="space-y-4">
          <div className="aspect-[3/4] w-full bg-surface-muted rounded-[12px] border-[2.5px] border-ink overflow-hidden shadow-brutal-md flex items-center justify-center">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview foto barang"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-xs font-bold text-ink-muted">Memuat pratinjau...</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleRetake}
              disabled={status === 'processing'}
            >
              <ArrowsClockwise size={18} weight="bold" />
              <span>Ulangi</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={handleContinue}
              disabled={status === 'processing'}
            >
              <Check size={18} weight="bold" />
              <span>{status === 'processing' ? 'Mengolah...' : 'Lanjut'}</span>
            </Button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
