import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle } from '@phosphor-icons/react';
import { db, LOCAL_PROFILE_ID } from './db/schema';
import { AppShell } from './components/layout/AppShell';
import { CameraModal } from './components/camera/CameraModal';
import { TransactionFormSheet } from './components/camera/TransactionFormSheet';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import type { ProcessedImageResult } from './services/imageProcessor';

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

  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<{
    processed: ProcessedImageResult;
    rawBlob: Blob;
  } | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  if (profileState === undefined) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
        <div className="brutal-card p-5 bg-surface">
          <p className="font-head font-bold text-sm">Membuka Khazna...</p>
        </div>
      </div>
    );
  }

  const profile = profileState.record;
  if (!profile) {
    return <OnboardingPage onComplete={() => navigate('/')} />;
  }

  const handlePhotoReady = (processed: ProcessedImageResult, rawBlob: Blob) => {
    setCameraOpen(false);
    setCapturedPhoto({ processed, rawBlob });
  };

  const handleSaved = () => {
    setCapturedPhoto(null);
    setSavedToast('Pengeluaran tersimpan lokal.');
    setTimeout(() => setSavedToast(null), 2800);
    navigate('/');
  };

  return (
    <>
      {savedToast && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-success-bg border-[2.5px] border-ink rounded-[10px] shadow-brutal-sm flex items-center gap-2 text-xs font-bold text-ink"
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
                  onDataReset={() => navigate('/')}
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
