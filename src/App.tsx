import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle, ShareNetwork } from '@phosphor-icons/react';
import { db, LOCAL_PROFILE_ID, type TransactionRecord } from './db/schema';
import { AppShell } from './components/layout/AppShell';
import { CameraModal } from './components/camera/CameraModal';
import { TransactionFormSheet } from './components/camera/TransactionFormSheet';
import { ModalDialog } from './components/ui/ModalDialog';
import { Button } from './components/ui/Button';
import { SplashScreen } from './components/splash/SplashScreen';
import { ProductTour } from './components/tour/ProductTour';
import { NotificationPromptModal } from './components/notifications/NotificationPromptModal';
import { InstallGuideModal } from './components/install/InstallGuideModal';
import {
  getPushPermissionState,
  initOneSignal,
  isStandalonePwa,
  notifyAppUpdatedIfNeeded,
} from './services/notifications/oneSignalService';
import { initRealtimePwaUpdater, type PwaUpdaterController } from './services/pwaUpdater';
import { initInstallPromptCapture } from './services/pwaInstall';
import { trackTelemetry } from './services/telemetryService';
import { APP_VERSION, RELEASE_NOTES_SUMMARY } from './lib/appVersion';
import {
  hasSplashBeenShown,
  isNotificationPromptDismissed,
  isTourCompleted,
  resetTourCompleted,
} from './lib/onboardingStorage';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import { formatRupiah } from './utils/format';
import type { ProcessedImageResult } from './services/imageProcessor';

const ShareCardModal = lazy(() =>
  import('./components/share/ShareCardModal').then((m) => ({
    default: m.ShareCardModal,
  })),
);

const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const TransactionDetailPage = lazy(() =>
  import('./pages/TransactionDetailPage').then((m) => ({
    default: m.TransactionDetailPage,
  })),
);
const StatsWrappedPage = lazy(() =>
  import('./pages/StatsWrappedPage').then((m) => ({ default: m.StatsWrappedPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

function AppContent() {
  const navigate = useNavigate();
  const profileState = useLiveQuery(async () => {
    const record = await db.profiles.get(LOCAL_PROFILE_ID);
    return { record: record ?? null };
  }, []);

  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return !reduced && !hasSplashBeenShown();
  });
  const [tourOpen, setTourOpen] = useState(false);
  const [pendingTourAfterOnboarding, setPendingTourAfterOnboarding] = useState(false);
  const [notifPromptOpen, setNotifPromptOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  const hasProfile = Boolean(profileState?.record);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<{
    processed: ProcessedImageResult;
    rawBlob: Blob;
  } | null>(null);
  const [postSaveEntry, setPostSaveEntry] = useState<{
    transaction: TransactionRecord;
    mainBlob: Blob;
  } | null>(null);
  const [shareEntry, setShareEntry] = useState<{
    transaction: TransactionRecord;
    mainBlob: Blob;
  } | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const pwaBusyRef = useRef(false);
  const pwaUpdaterRef = useRef<PwaUpdaterController | null>(null);

  useEffect(() => {
    pwaBusyRef.current = Boolean(cameraOpen || capturedPhoto || postSaveEntry || shareEntry);
    if (!pwaBusyRef.current) {
      pwaUpdaterRef.current?.flushPendingReload();
    }
  }, [cameraOpen, capturedPhoto, postSaveEntry, shareEntry]);

  useEffect(() => {
    initInstallPromptCapture();
    const updater = initRealtimePwaUpdater({
      isBusy: () => pwaBusyRef.current,
    });
    pwaUpdaterRef.current = updater;

    const onInstalled = () => trackTelemetry('pwa_install');
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('appinstalled', onInstalled);
      updater.cleanup();
      pwaUpdaterRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hasProfile) return;
    trackTelemetry('app_open');
    void initOneSignal();
    void notifyAppUpdatedIfNeeded(APP_VERSION, RELEASE_NOTES_SUMMARY).then((res) => {
      if (res.updated) {
        setSavedToast(`Khazna diperbarui ke v${APP_VERSION}!`);
        window.setTimeout(() => setSavedToast(null), 4000);
      }
    });
    if (
      isStandalonePwa() &&
      isTourCompleted() &&
      !isNotificationPromptDismissed() &&
      getPushPermissionState() === 'default'
    ) {
      Promise.resolve().then(() => setNotifPromptOpen(true));
    }
  }, [hasProfile]);

  if (profileState === undefined) {
    return (
      <>
        <AnimatePresence>
          {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
        </AnimatePresence>
        <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
          <div className="brutal-card p-5 bg-surface">
            <p className="font-head font-bold text-sm">Membuka Khazna...</p>
          </div>
        </div>
      </>
    );
  }

  const profile = profileState.record;
  if (!profile) {
    return (
      <>
        <AnimatePresence>
          {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
        </AnimatePresence>
        <OnboardingPage
          onComplete={() => {
            if (!isTourCompleted()) {
              setPendingTourAfterOnboarding(true);
            }
            navigate('/');
          }}
        />
      </>
    );
  }

  const handlePhotoReady = (processed: ProcessedImageResult, rawBlob: Blob) => {
    setCameraOpen(false);
    setCapturedPhoto({ processed, rawBlob });
  };

  const handleSaved = (created: TransactionRecord, mainBlob: Blob) => {
    setCapturedPhoto(null);
    setPostSaveEntry({ transaction: created, mainBlob });
    trackTelemetry('transaction_saved');
    setSavedToast('Pengeluaran tersimpan lokal.');
    window.setTimeout(() => setSavedToast(null), 2800);
    navigate('/');
  };

  return (
    <>
      <AnimatePresence>
        {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
      </AnimatePresence>

      {savedToast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-success-bg border-[2.5px] border-ink rounded-[10px] shadow-brutal-sm flex items-center gap-2 text-xs font-bold text-ink"
        >
          <CheckCircle size={18} weight="bold" className="text-success shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      <AppShell onOpenCamera={() => setCameraOpen(true)}>
        <Suspense
          fallback={
            <div className="brutal-card p-5 bg-surface text-sm font-bold text-ink-muted">
              Memuat halaman...
            </div>
          }
        >
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  userName={profile.displayName}
                  onOpenCamera={() => setCameraOpen(true)}
                  onOpenInstallGuide={() => setInstallGuideOpen(true)}
                />
              }
            />
            <Route path="/riwayat" element={<HistoryPage />} />
            <Route path="/transaksi/:id" element={<TransactionDetailPage />} />
            <Route
              path="/statistik"
              element={<StatsWrappedPage userName={profile.displayName} />}
            />
            <Route
              path="/pengaturan"
              element={
                <SettingsPage
                  userName={profile.displayName}
                  onProfileUpdated={() => {}}
                  onDataReset={() => {
                    resetTourCompleted();
                    setTourOpen(false);
                    navigate('/');
                  }}
                  onReplayTour={() => {
                    resetTourCompleted();
                    navigate('/');
                    window.setTimeout(() => setTourOpen(true), 120);
                  }}
                  onOpenInstallGuide={() => setInstallGuideOpen(true)}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onPhotoReady={handlePhotoReady}
      />

      <TransactionFormSheet
        open={Boolean(capturedPhoto)}
        initialPhoto={capturedPhoto?.processed ?? null}
        rawPhotoBlob={capturedPhoto?.rawBlob ?? null}
        onCancel={() => setCapturedPhoto(null)}
        onSaved={handleSaved}
      />

      <ModalDialog
        open={Boolean(postSaveEntry)}
        onClose={() => setPostSaveEntry(null)}
        title="Catatan Tersimpan"
        maxWidthClass="max-w-[440px]"
      >
        {postSaveEntry && (
          <div className="space-y-4">
            <div className="p-3.5 bg-success-bg border-[2.5px] border-ink rounded-[12px] flex items-start gap-2.5">
              <CheckCircle size={22} weight="bold" className="text-success shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-head font-black text-sm text-ink">
                  Pengeluaran tersimpan lokal
                </p>
                <p className="mt-1 text-sm font-bold text-ink break-words">
                  {postSaveEntry.transaction.name}
                </p>
                <p className="font-head font-black text-base text-primary tabular-nums">
                  {formatRupiah(postSaveEntry.transaction.amount)}
                </p>
              </div>
            </div>

            <p className="text-xs text-ink-muted">
              Mau langsung bagikan foto pengeluaranmu ke Instagram Story, WhatsApp, atau aplikasi lain?
            </p>

            <div className="space-y-2.5">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => {
                  const target = postSaveEntry;
                  setPostSaveEntry(null);
                  setShareEntry(target);
                }}
              >
                <ShareNetwork size={18} weight="bold" />
                <span>Bagikan Share Card</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setPostSaveEntry(null)}
              >
                Selesai ke Beranda
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>

      {shareEntry && (
        <Suspense fallback={null}>
          <ShareCardModal
            open={Boolean(shareEntry)}
            onClose={() => setShareEntry(null)}
            transaction={shareEntry.transaction}
            mainBlob={shareEntry.mainBlob}
          />
        </Suspense>
      )}

      <ProductTour
        open={tourOpen || (pendingTourAfterOnboarding && !isTourCompleted())}
        onFinish={() => {
          const wasFirstTour = pendingTourAfterOnboarding;
          setTourOpen(false);
          setPendingTourAfterOnboarding(false);
          if (!wasFirstTour) return;

          if (!isStandalonePwa()) {
            // Browser users: emphasize installing to Home Screen first
            setInstallGuideOpen(true);
          } else if (
            !isNotificationPromptDismissed() &&
            getPushPermissionState() === 'default'
          ) {
            // Standalone PWA users: immediately prompt notification permission
            setNotifPromptOpen(true);
          }
        }}
      />

      <NotificationPromptModal
        open={notifPromptOpen}
        onClose={() => setNotifPromptOpen(false)}
        onOpenInstallGuide={() => setInstallGuideOpen(true)}
      />

      <InstallGuideModal
        open={installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
      />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </LazyMotion>
    </MotionConfig>
  );
}

export default App;
