import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Compass,
  DeviceMobile,
  DotsThreeVertical,
  DownloadSimple,
  Export,
  PlusSquare,
  WarningCircle,
} from '@phosphor-icons/react';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import {
  isInAppBrowser,
  isIosDevice,
} from '../../services/notifications/oneSignalService';
import {
  hasNativeInstallPrompt,
  subscribeInstallPrompt,
  triggerNativeInstallPrompt,
} from '../../services/pwaInstall';
import { trackTelemetry } from '../../services/telemetryService';

interface InstallGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const IOS_STEPS = [
  {
    title: '1. Pastikan Dibuka di Safari',
    description:
      'Jika kamu membuka link dari WhatsApp atau Instagram, ketuk ikon kompas/Safari di pojok bawah untuk membuka Khazna di Safari.',
    icon: Compass,
    hint: 'Di Safari, bar menu muncul di bagian bawah layar.',
  },
  {
    title: '2. Ketuk Ikon Bagikan (Share)',
    description:
      'Ketuk tombol Bagikan berbentuk kotak dengan panah ke atas di bar tengah bawah (atau menu pojok kanan bawah Safari).',
    icon: Export,
    hint: 'Ikon ini selalu ada di Safari iPhone.',
  },
  {
    title: '3. Pilih "Tambah ke Layar Utama"',
    description:
      'Geser daftar menu ke bawah sedikit, lalu ketuk menu bertuliskan Tambah ke Layar Utama (Add to Home Screen) dengan ikon [+].',
    icon: PlusSquare,
    hint: 'Nama otomatis terisi "Khazna".',
  },
  {
    title: '4. Ketuk "Tambah" di Pojok Kanan Atas',
    description:
      'Ikon Khazna langsung muncul di layar utama iPhone kamu. Buka Khazna dari ikon tersebut agar lebih cepat, offline, dan bisa notifikasi.',
    icon: CheckCircle,
    hint: 'Selesai! Data tetap aman tersimpan di HP.',
  },
] as const;

const ANDROID_STEPS = [
  {
    title: '1. Pastikan Dibuka di Chrome',
    description:
      'Jika kamu membuka link dari chat WhatsApp atau Instagram, ketuk titik tiga di pojok kanan atas lalu pilih Buka di Chrome.',
    icon: Compass,
    hint: 'Chrome atau Samsung Internet mendukung pemasangan aplikasi.',
  },
  {
    title: '2. Ketuk Menu Titik Tiga (Kanan Atas)',
    description:
      'Di Chrome Android, ketuk tombol titik tiga vertikal di pojok kanan atas layar.',
    icon: DotsThreeVertical,
    hint: 'Berada tepat di sebelah kolom alamat web.',
  },
  {
    title: '3. Pilih "Tambahkan ke Layar Utama" / "Instal"',
    description:
      'Ketuk Tambahkan ke Layar Utama atau Instal Aplikasi, lalu konfirmasi Tambah / Instal.',
    icon: DownloadSimple,
    hint: 'Ikon Khazna langsung muncul di layar HP kamu.',
  },
] as const;

export function InstallGuideModal({ open, onClose }: InstallGuideModalProps) {
  const [platformTab, setPlatformTab] = useState<'ios' | 'android'>(() =>
    isIosDevice() ? 'ios' : 'android',
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [canPromptNative, setCanPromptNative] = useState(() => hasNativeInstallPrompt());
  const [installMsg, setInstallMsg] = useState<string | null>(null);

  useEffect(() => {
    return subscribeInstallPrompt(() => {
      setCanPromptNative(hasNativeInstallPrompt());
    });
  }, []);

  const steps = platformTab === 'ios' ? IOS_STEPS : ANDROID_STEPS;
  const safeIdx = Math.min(stepIdx, steps.length - 1);
  const activeStep = steps[safeIdx];
  const StepIcon = activeStep.icon;
  const inApp = isInAppBrowser();

  const handleNativeInstall = async () => {
    setInstallMsg(null);
    const outcome = await triggerNativeInstallPrompt();
    if (outcome === 'accepted') {
      trackTelemetry('pwa_install');
      setInstallMsg('Khazna sedang dipasang ke layar utama HP kamu!');
      window.setTimeout(onClose, 1200);
    } else if (outcome === 'dismissed') {
      setInstallMsg('Pemasangan dibatalkan. Kamu tetap bisa ikuti langkah manual di bawah.');
    } else {
      setInstallMsg('Browser tidak memunculkan dialog otomatis. Ikuti langkah manual di bawah.');
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Pasang ke Layar Utama"
      maxWidthClass="max-w-[460px]"
    >
      <div className="space-y-4">
        {inApp && (
          <div className="p-3 bg-warning-bg border-2 border-ink rounded-[10px] flex items-start gap-2 text-xs font-medium text-ink">
            <WarningCircle size={18} weight="bold" className="text-warning shrink-0 mt-0.5" />
            <span>
              Saat ini kamu membuka dari aplikasi chat/sosmed. Buka dulu di{' '}
              <strong>{platformTab === 'ios' ? 'Safari' : 'Chrome'}</strong> supaya tombol pasang muncul.
            </span>
          </div>
        )}

        {/* Platform Switcher */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setPlatformTab('ios');
              setStepIdx(0);
              setInstallMsg(null);
            }}
            className={`min-h-[44px] px-3 py-2 text-xs font-head font-bold uppercase border-[2.5px] border-ink rounded-[10px] cursor-pointer ${
              platformTab === 'ios'
                ? 'bg-primary text-primary-fg shadow-brutal-xs'
                : 'bg-surface text-ink'
            }`}
          >
            iPhone (Safari)
          </button>
          <button
            type="button"
            onClick={() => {
              setPlatformTab('android');
              setStepIdx(0);
              setInstallMsg(null);
            }}
            className={`min-h-[44px] px-3 py-2 text-xs font-head font-bold uppercase border-[2.5px] border-ink rounded-[10px] cursor-pointer ${
              platformTab === 'android'
                ? 'bg-primary text-primary-fg shadow-brutal-xs'
                : 'bg-surface text-ink'
            }`}
          >
            Android (Chrome)
          </button>
        </div>

        {/* One-Click Native Install for Android Chrome when available */}
        {platformTab === 'android' && canPromptNative && (
          <div className="p-3.5 bg-success-bg border-[2.5px] border-ink rounded-[12px] space-y-2.5">
            <div className="flex items-center gap-2">
              <DeviceMobile size={20} weight="bold" className="text-success shrink-0" />
              <p className="font-head font-black text-xs sm:text-sm text-ink">
                Pemasangan 1-Klik Tersedia
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              onClick={handleNativeInstall}
            >
              <DownloadSimple size={20} weight="bold" />
              <span>Pasang Sekarang (1 Klik)</span>
            </Button>
          </div>
        )}

        {installMsg && (
          <div className="p-2.5 bg-surface-muted border-2 border-ink rounded-[8px] text-xs font-medium text-ink">
            {installMsg}
          </div>
        )}

        {/* Interactive Visual Stepper */}
        <div className="p-4 bg-surface border-[2.5px] border-ink rounded-[14px] shadow-brutal-sm space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 text-[11px] font-black uppercase bg-primary text-primary-fg border-2 border-ink rounded-full">
              Langkah {safeIdx + 1} dari {steps.length}
            </span>
            <div className="flex gap-1">
              {steps.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  aria-label={`Pilih langkah ${idx + 1}`}
                  onClick={() => setStepIdx(idx)}
                  className={`h-2.5 rounded-full border border-ink transition-all cursor-pointer ${
                    idx === safeIdx ? 'w-6 bg-primary' : 'w-2.5 bg-surface-muted'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-14 h-14 rounded-[12px] bg-primary/15 border-[2.5px] border-ink flex items-center justify-center shrink-0">
              <StepIcon size={30} weight="bold" className="text-ink" />
            </div>
            <div className="min-w-0">
              <h3 className="font-head font-black text-sm sm:text-base text-ink leading-snug">
                {activeStep.title}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
                {activeStep.description}
              </p>
            </div>
          </div>

          <div className="px-3 py-2 bg-surface-muted border-2 border-ink rounded-[8px] text-[11px] font-semibold text-ink">
            Info: {activeStep.hint}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={safeIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft size={16} weight="bold" />
              <span>Sebelumnya</span>
            </Button>
            {safeIdx < steps.length - 1 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              >
                <span>Lanjut</span>
                <ArrowRight size={16} weight="bold" />
              </Button>
            ) : (
              <Button type="button" variant="primary" size="sm" onClick={onClose}>
                <CheckCircle size={16} weight="bold" />
                <span>Mengerti</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
