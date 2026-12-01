import { useState } from 'react';
import { BellRinging, DeviceMobile, WarningCircle } from '@phosphor-icons/react';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import {
  getPushPermissionState,
  isInAppBrowser,
  requestPushPermission,
} from '../../services/notifications/oneSignalService';
import { markNotificationPromptDismissed } from '../../lib/onboardingStorage';

interface NotificationPromptModalProps {
  open: boolean;
  onClose: () => void;
  onOpenInstallGuide?: () => void;
}

export function NotificationPromptModal({
  open,
  onClose,
  onOpenInstallGuide,
}: NotificationPromptModalProps) {
  const [requesting, setRequesting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const permState = getPushPermissionState();
  const inApp = isInAppBrowser();

  const handleDismiss = () => {
    markNotificationPromptDismissed();
    onClose();
  };

  const handleEnable = async () => {
    if (requesting) return;
    setRequesting(true);
    setFeedback(null);
    try {
      const next = await requestPushPermission();
      markNotificationPromptDismissed();
      if (next === 'granted') {
        onClose();
      } else if (next === 'denied') {
        setFeedback(
          'Izin notifikasi ditolak di browser. Kamu bisa mengaktifkannya kapan saja lewat Pengaturan HP atau menu Setelan.',
        );
      } else {
        setFeedback(
          'Notifikasi belum aktif. Pastikan dibuka dari browser penuh atau ikon Home Screen lalu coba lagi di Setelan.',
        );
      }
    } finally {
      setRequesting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleDismiss}
      title="Aktifkan Notifikasi"
      maxWidthClass="max-w-[440px]"
    >
      <div className="space-y-4">
        <div className="p-3.5 bg-primary/15 border-[2.5px] border-ink rounded-[12px] flex items-start gap-3">
          <div className="w-11 h-11 rounded-[10px] bg-primary text-primary-fg border-2 border-ink flex items-center justify-center shrink-0">
            <BellRinging size={22} weight="bold" />
          </div>
          <div>
            <p className="font-head font-black text-sm text-ink">
              Pengingat Catat &amp; Rekap Wrapped
            </p>
            <p className="mt-1 text-xs text-ink-muted leading-relaxed">
              Dapatkan pengingat harian untuk mencatat belanja, notifikasi saat Wrapped mingguan/bulanan siap, dan info pembaruan Khazna.
            </p>
          </div>
        </div>

        {inApp && (
          <div className="p-3 bg-warning-bg border-2 border-ink rounded-[10px] flex items-start gap-2 text-xs font-medium text-ink">
            <WarningCircle size={18} weight="bold" className="text-warning shrink-0 mt-0.5" />
            <span>
              Kamu membuka Khazna dari browser dalam aplikasi (WA/IG). Buka di <strong>Safari</strong> atau <strong>Chrome</strong> agar notifikasi dan penyimpanan lokal berjalan penuh.
            </span>
          </div>
        )}

        {permState === 'needs-ios-install' ? (
          <div className="p-3.5 bg-surface-muted border-2 border-ink rounded-[10px] space-y-2 text-xs text-ink">
            <div className="flex items-center gap-2 font-bold">
              <DeviceMobile size={18} weight="bold" className="text-primary shrink-0" />
              <span>Khusus iPhone (iOS)</span>
            </div>
            <p className="text-ink-muted leading-relaxed">
              Untuk menerima notifikasi di lock screen iPhone: ketuk tombol <strong>Bagikan (Share)</strong> di Safari lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>, kemudian buka Khazna dari ikon tersebut.
            </p>
            {onOpenInstallGuide && (
              <Button
                type="button"
                variant="primary"
                className="w-full"
                onClick={() => {
                  markNotificationPromptDismissed();
                  onClose();
                  onOpenInstallGuide();
                }}
              >
                Lihat Panduan Pasang di iPhone
              </Button>
            )}
            <Button
              type="button"
              variant={onOpenInstallGuide ? 'outline' : 'primary'}
              className="w-full"
              onClick={handleDismiss}
            >
              Nanti Saja
            </Button>
          </div>
        ) : (
          <>
            {feedback && (
              <div className="p-3 bg-warning-bg border-2 border-ink rounded-[10px] text-xs font-medium text-ink">
                {feedback}
              </div>
            )}
            <div className="space-y-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleEnable}
                disabled={requesting}
              >
                <BellRinging size={18} weight="bold" />
                <span>{requesting ? 'Meminta Izin...' : 'Izinkan Notifikasi'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleDismiss}
                disabled={requesting}
              >
                Nanti Saja
              </Button>
            </div>
          </>
        )}
      </div>
    </ModalDialog>
  );
}
