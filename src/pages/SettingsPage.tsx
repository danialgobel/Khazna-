import { useEffect, useRef, useState } from 'react';
import {
  BellRinging,
  Check,
  Database,
  DownloadSimple,
  HardDrives,
  Info,
  Trash,
  UploadSimple,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  getOneSignalSubscriptionStatus,
  getPushPermissionState,
  requestPushPermission,
  sendLocalTestNotification,
  type PushPermissionState,
} from '../services/notifications/oneSignalService';
import { saveProfile } from '../db/profileRepo';
import {
  getStorageUsageSummary,
  requestPersistentStorage,
  type StorageUsageSummary,
} from '../db/storageMonitor';
import { clearAllLocalData } from '../db/transactionRepo';
import {
  applyBackupRestore,
  createBackupZip,
  estimateBackupBytes,
  parseAndValidateBackupZip,
  type ParsedBackupPreview,
  type RestoreMode,
} from '../services/backupService';
import {
  detectVideoCapabilities,
  type VideoCapabilityReport,
} from '../services/video/capabilities';
import { downloadBlob } from '../services/webShare';
import { formatBytes } from '../utils/format';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { ModalDialog } from '../components/ui/ModalDialog';

export function SettingsPage({
  userName,
  onProfileUpdated,
  onDataReset,
  onReplayTour,
  onOpenInstallGuide,
}: {
  userName: string;
  onProfileUpdated: () => void;
  onDataReset: () => void;
  onReplayTour?: () => void;
  onOpenInstallGuide?: () => void;
}) {
  const fileRestoreRef = useRef<HTMLInputElement | null>(null);

  const [nameInput, setNameInput] = useState(userName);
  const [nameSavedMsg, setNameSavedMsg] = useState<string | null>(null);

  const [storage, setStorage] = useState<StorageUsageSummary | null>(null);
  const [estZipBytes, setEstZipBytes] = useState<number | null>(null);
  const [persistMsg, setPersistMsg] = useState<string | null>(null);

  const [exportingZip, setExportingZip] = useState(false);
  const [restorePreview, setRestorePreview] = useState<ParsedBackupPreview | null>(null);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('merge');
  const [restoring, setRestoring] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const [capReport, setCapReport] = useState<VideoCapabilityReport | null>(null);
  const [pushState, setPushState] = useState<PushPermissionState>(() => getPushPermissionState());
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [subInfo, setSubInfo] = useState<{
    sdkLoaded: boolean;
    optedIn: boolean;
    subscriptionId: string | null;
  } | null>(null);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetting, setResetting] = useState(false);

  const refreshDiagnostics = async () => {
    const [summary, estBytes, cap] = await Promise.all([
      getStorageUsageSummary(),
      estimateBackupBytes(),
      detectVideoCapabilities(),
    ]);
    setStorage(summary);
    setEstZipBytes(estBytes);
    setCapReport(cap);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      getStorageUsageSummary(),
      estimateBackupBytes(),
      detectVideoCapabilities(),
    ])
      .then(([summary, estBytes, cap]) => {
        if (!active) return;
        setStorage(summary);
        setEstZipBytes(estBytes);
        setCapReport(cap);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    await saveProfile(nameInput);
    onProfileUpdated();
    setNameSavedMsg('Nama profil diperbarui.');
    setTimeout(() => setNameSavedMsg(null), 2500);
  };

  const handleRequestPersist = async () => {
    const res = await requestPersistentStorage();
    setPersistMsg(res.message);
    await refreshDiagnostics();
  };

  const handleExportZip = async () => {
    setExportingZip(true);
    setStatusBanner(null);
    try {
      const zip = await createBackupZip();
      downloadBlob(zip.blob, zip.filename);
      setStatusBanner({
        kind: 'success',
        text: `Backup selesai: ${zip.transactionCount} transaksi dan ${zip.mediaCount} media diekspor ke ${zip.filename}.`,
      });
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat file backup ZIP.',
      });
    } finally {
      setExportingZip(false);
    }
  };

  const handlePickRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    setStatusBanner(null);
    try {
      const preview = await parseAndValidateBackupZip(file);
      setRestorePreview(preview);
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'File backup tidak valid.',
      });
    } finally {
      inputEl.value = '';
    }
  };

  const handleApplyRestore = async () => {
    if (!restorePreview || restoring) return;
    setRestoring(true);
    setStatusBanner(null);
    try {
      const result = await applyBackupRestore(restorePreview, restoreMode);
      if (restoreMode === 'replace' && restorePreview.manifest.profile?.displayName) {
        setNameInput(restorePreview.manifest.profile.displayName);
      }
      setRestorePreview(null);
      onProfileUpdated();
      await refreshDiagnostics();
      setStatusBanner({
        kind: 'success',
        text: `Restore berhasil: ${result.importedTransactions} transaksi masuk${
          result.skippedDuplicates > 0
            ? `, ${result.skippedDuplicates} duplikat dilewati`
            : ''
        }.`,
      });
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimpor data backup.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleFinalReset = async () => {
    setResetting(true);
    try {
      await clearAllLocalData();
      setResetStep(0);
      onDataReset();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-black">Setelan & Data Lokal</h1>
        <p className="text-xs font-medium text-ink-muted">
          Kelola profil lokal, kuota penyimpanan browser, backup ZIP, dan kompatibilitas ekspor.
        </p>
      </div>

      {statusBanner && (
        <div
          role="alert"
          className={`p-3 border-2 rounded-[10px] text-xs font-bold flex items-start gap-2 ${
            statusBanner.kind === 'success'
              ? 'bg-success-bg border-success text-ink'
              : 'bg-danger-bg border-danger text-ink'
          }`}
        >
          <Info size={18} weight="bold" className="shrink-0 mt-0.5" />
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Profile Name */}
      <Card className="p-4 bg-surface space-y-3">
        <h2 className="text-sm font-black uppercase">Profil Lokal</h2>
        <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1">
            <label htmlFor="settings-name" className="sr-only">
              Nama panggilan
            </label>
            <Input
              id="settings-name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={40}
              required
            />
          </div>
          <Button type="submit" variant="secondary">
            <Check size={16} weight="bold" />
            <span>Simpan Nama</span>
          </Button>
        </form>
        {nameSavedMsg && <p className="text-xs font-bold text-success">{nameSavedMsg}</p>}
        <p className="text-xs text-ink-muted leading-relaxed">
          Nama ini hanya identitas lokal di browser ini, bukan sistem akun atau keamanan. Data terikat pada perangkat dan browser yang sedang dipakai.
        </p>
      </Card>

      {/* Storage Usage & Persistent Storage */}
      <Card className="p-4 bg-surface space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase flex items-center gap-1.5">
            <HardDrives size={18} weight="bold" />
            <span>Pemakaian Penyimpanan</span>
          </h2>
          {storage?.isPersisted !== null && storage?.isPersisted !== undefined && (
            <Badge variant={storage.isPersisted ? 'success' : 'default'}>
              {storage.isPersisted ? 'Persistent Aktif' : 'Standar Browser'}
            </Badge>
          )}
        </div>

        {storage ? (
          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 p-3 bg-surface-muted border-2 border-ink rounded-[10px]">
              <div>
                <p className="text-ink-muted">Total Transaksi</p>
                <p className="font-head font-bold text-sm">{storage.transactionCount} item</p>
              </div>
              <div>
                <p className="text-ink-muted">Total Media Foto</p>
                <p className="font-head font-bold text-sm">
                  {formatBytes(storage.totalMediaBytes)}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Foto Utama (maks 2048px)</p>
                <p className="font-bold">{formatBytes(storage.mainBytes)}</p>
              </div>
              <div>
                <p className="text-ink-muted">Thumbnail (maks 480px)</p>
                <p className="font-bold">{formatBytes(storage.thumbnailBytes)}</p>
              </div>
            </div>

            {storage.estimateSupported && storage.browserUsageBytes !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-ink-muted">
                  <span>Estimasi Kuota Browser</span>
                  <span className="tabular-nums font-bold text-ink">
                    {formatBytes(storage.browserUsageBytes)} /{' '}
                    {storage.browserQuotaBytes
                      ? formatBytes(storage.browserQuotaBytes)
                      : 'Tidak diketahui'}
                  </span>
                </div>
                {storage.usageRatio !== null && (
                  <div className="w-full h-2.5 bg-surface-muted border-2 border-ink rounded-[4px] overflow-hidden">
                    <div
                      className={`h-full ${
                        storage.isNearQuota ? 'bg-danger' : 'bg-primary'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(2, Math.round(storage.usageRatio * 100)))}%`,
                      }}
                    />
                  </div>
                )}
                {storage.isNearQuota && (
                  <p className="text-danger font-bold">
                    Ruang browser mendekati penuh. Lakukan Backup ZIP lalu hapus transaksi lama yang tidak diperlukan.
                  </p>
                )}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRequestPersist}
            >
              <Database size={16} weight="bold" />
              <span>Minta Persistent Storage</span>
            </Button>

            {persistMsg && (
              <p className="p-2.5 bg-surface-muted border-2 border-ink rounded-[8px] text-ink">
                {persistMsg}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">Menghitung pemakaian storage...</p>
        )}
      </Card>

      {/* Backup & Restore */}
      <Card className="p-4 bg-surface space-y-3">
        <h2 className="text-sm font-black uppercase">Backup & Restore (ZIP Lokal)</h2>
        <p className="text-xs text-ink-muted leading-relaxed">
          Semua proses ZIP berjalan langsung di HP tanpa mengirim data ke server.
          {estZipBytes !== null && (
            <> Perkiraan ukuran arsip saat ini: <strong>{formatBytes(estZipBytes)}</strong>.</>
          )}
        </p>

        <input
          ref={fileRestoreRef}
          type="file"
          accept=".zip,application/zip"
          onChange={handlePickRestoreFile}
          className="sr-only"
          aria-label="Pilih file backup ZIP Khazna"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="primary"
            onClick={handleExportZip}
            disabled={exportingZip}
          >
            <DownloadSimple size={18} weight="bold" />
            <span>{exportingZip ? 'Membuat ZIP...' : 'Ekspor Backup ZIP'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => fileRestoreRef.current?.click()}
          >
            <UploadSimple size={18} weight="bold" />
            <span>Restore dari ZIP</span>
          </Button>
        </div>

        <div className="p-3 bg-surface-muted border-2 border-ink rounded-[10px] text-xs space-y-1">
          <p className="font-bold text-ink">Panduan Pindah ke HP Baru</p>
          <ol className="list-decimal list-inside space-y-0.5 text-ink-muted">
            <li>Di HP lama, tekan Ekspor Backup ZIP lalu simpan file ke perangkat.</li>
            <li>Kirim file ZIP tersebut ke HP baru (kabel data, Nearby Share, atau chat pribadi).</li>
            <li>Buka Khazna di HP baru, masuk ke Setelan, lalu pilih Restore dari ZIP.</li>
          </ol>
        </div>
      </Card>

      {/* Interactive Product Tour Replay */}
      {onReplayTour && (
        <Card className="p-4 bg-surface space-y-2.5">
          <div className="flex items-center gap-2">
            <Info size={18} weight="bold" className="text-primary" />
            <h2 className="text-sm font-black uppercase">Panduan Aplikasi</h2>
          </div>
          <p className="text-xs text-ink-muted">
            Putar ulang tur interaktif di Beranda untuk melihat sorotan fungsi tombol kamera, riwayat, Wrapped, dan backup lokal.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onReplayTour}>
              Ulangi Panduan Interaktif
            </Button>
            {onOpenInstallGuide && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenInstallGuide}
              >
                Cara Pasang ke Layar Utama
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Push Notification Settings (OneSignal) */}
      <Card className="p-4 bg-surface space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRinging size={18} weight="bold" className="text-primary" />
            <h2 className="text-sm font-black uppercase">Notifikasi &amp; Pengingat</h2>
          </div>
          <Badge
            variant={
              pushState === 'granted'
                ? 'success'
                : pushState === 'denied' || pushState === 'needs-ios-install'
                  ? 'warning'
                  : 'default'
            }
          >
            {pushState === 'granted'
              ? 'Aktif'
              : pushState === 'denied'
                ? 'Ditolak'
                : pushState === 'needs-ios-install'
                  ? 'Pasang PWA iOS'
                  : pushState === 'unsupported'
                    ? 'Tidak Didukung'
                    : 'Belum Aktif'}
          </Badge>
        </div>

        <p className="text-xs text-ink-muted leading-relaxed">
          Aktifkan notifikasi untuk pengingat catat harian, pemberitahuan Wrapped mingguan/bulanan, dan info update aplikasi.
        </p>

        {pushMsg && (
          <div className="p-2.5 bg-surface-muted border-2 border-ink rounded-[8px] text-xs font-medium text-ink">
            {pushMsg}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {pushState !== 'granted' && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={async () => {
                const next = await requestPushPermission();
                setPushState(next);
                if (next === 'granted') {
                  setPushMsg('Notifikasi aktif. Perangkatmu siap menerima pengingat Khazna.');
                } else if (next === 'needs-ios-install') {
                  setPushMsg(
                    'Di iPhone, tekan Share -> Tambah ke Layar Utama (Add to Home Screen) dulu, lalu buka dari ikon tersebut.',
                  );
                } else if (next === 'denied') {
                  setPushMsg(
                    'Izin notifikasi ditolak browser. Ubah di Pengaturan Safari / Chrome untuk mengaktifkannya.',
                  );
                } else {
                  setPushMsg('Permintaan izin notifikasi belum disetujui.');
                }
              }}
            >
              <BellRinging size={16} weight="bold" />
              <span>Aktifkan Notifikasi</span>
            </Button>
          )}

          {pushState === 'granted' && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  const sent = await sendLocalTestNotification();
                  setPushMsg(
                    sent
                      ? 'Notifikasi tes dikirim ke sistem HP-mu.'
                      : 'Gagal memicu notifikasi lokal di browser ini.',
                  );
                }}
              >
                <span>Tes Notifikasi Lokal</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  await requestPushPermission();
                  const info = await getOneSignalSubscriptionStatus();
                  setSubInfo(info);
                  setPushMsg(
                    info.optedIn
                      ? `Terhubung ke OneSignal (ID: ${info.subscriptionId?.slice(0, 8) ?? 'aktif'}).`
                      : info.sdkLoaded
                        ? 'SDK termuat, tetapi perangkat belum opt-in. Coba reload dari Home Screen.'
                        : 'SDK OneSignal gagal dimuat (cek koneksi atau adblocker).',
                  );
                }}
              >
                <span>Sinkronkan OneSignal</span>
              </Button>
            </>
          )}
        </div>

        {subInfo && (
          <p className="text-[11px] font-medium text-ink-muted">
            Status SDK: {subInfo.sdkLoaded ? 'Siap' : 'Gagal'} · Opt-in:{' '}
            {subInfo.optedIn ? 'Ya' : 'Belum'}
          </p>
        )}
      </Card>

      {/* Video Capability Diagnostic */}
      <Card className="p-4 bg-surface space-y-2.5">
        <h2 className="text-sm font-black uppercase">Laporan Kapabilitas Video Wrapped</h2>
        {capReport ? (
          <div className="text-xs space-y-1.5 text-ink-muted">
            <p>
              <strong className="text-ink">Jalur ekspor aktif:</strong>{' '}
              {capReport.recommendedStrategy}
            </p>
            <p>
              <strong className="text-ink">WebCodecs VideoEncoder:</strong>{' '}
              {capReport.hasWebCodecs ? 'Tersedia' : 'Tidak tersedia'} |{' '}
              <strong className="text-ink">OffscreenCanvas 2D:</strong>{' '}
              {capReport.hasOffscreenCanvas2d ? 'Tersedia' : 'Tidak tersedia'}
            </p>
            <p>
              <strong className="text-ink">Codec H.264 terdeteksi:</strong>{' '}
              {capReport.supportedH264Codecs.length > 0
                ? capReport.supportedH264Codecs.join(', ')
                : 'Tidak ada'}
            </p>
            <p>
              <strong className="text-ink">MediaRecorder MP4:</strong>{' '}
              {capReport.mediaRecorderMp4Types.length > 0
                ? capReport.mediaRecorderMp4Types.join(', ')
                : 'Tidak didukung'}
            </p>
            <p>
              <strong className="text-ink">MediaRecorder WebM:</strong>{' '}
              {capReport.mediaRecorderWebmTypes.length > 0
                ? capReport.mediaRecorderWebmTypes.join(', ')
                : 'Tidak didukung'}
            </p>
          </div>
        ) : (
          <p className="text-xs text-ink-muted">Memeriksa encoder browser...</p>
        )}
      </Card>

      {/* Danger Zone: Reset */}
      <Card className="p-4 bg-danger-bg/40 border-danger space-y-2.5">
        <h2 className="text-sm font-black uppercase text-danger">Hapus Semua Data Lokal</h2>
        <p className="text-xs text-ink-muted">
          Menghapus profil, seluruh transaksi, dan semua foto dari IndexedDB perangkat ini secara permanen.
        </p>
        <Button type="button" variant="danger" size="sm" onClick={() => setResetStep(1)}>
          <Trash size={16} weight="bold" />
          <span>Hapus Semua Data</span>
        </Button>
      </Card>

      {/* Restore Modal */}
      <ModalDialog
        open={Boolean(restorePreview)}
        onClose={() => !restoring && setRestorePreview(null)}
        title="Konfirmasi Restore ZIP"
      >
        {restorePreview && (
          <div className="space-y-4 text-sm">
            <div className="p-3 bg-surface-muted border-2 border-ink rounded-[10px] text-xs space-y-1">
              <p>
                <strong>Transaksi dalam arsip:</strong>{' '}
                {restorePreview.manifest.transactionCount}
              </p>
              <p>
                <strong>File media foto:</strong> {restorePreview.resolvedMedia.length}
              </p>
              <p>
                <strong>Tanggal backup:</strong> {restorePreview.manifest.exportedAt}
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 p-3 border-2 border-ink rounded-[10px] bg-surface cursor-pointer">
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="mt-1 accent-[#FC5501]"
                />
                <div className="text-xs">
                  <p className="font-bold">Gabungkan dengan data saat ini (Aman)</p>
                  <p className="text-ink-muted">
                    Transaksi baru ditambahkan, ID yang sudah ada otomatis dilewati agar tidak ganda.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 border-2 border-ink rounded-[10px] bg-surface cursor-pointer">
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="mt-1 accent-[#FC5501]"
                />
                <div className="text-xs">
                  <p className="font-bold text-danger">Ganti seluruh data lokal</p>
                  <p className="text-ink-muted">
                    Menghapus data di perangkat ini dan menggantinya persis dengan isi arsip backup.
                  </p>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRestorePreview(null)}
                disabled={restoring}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleApplyRestore}
                disabled={restoring}
              >
                {restoring ? 'Mengimpor...' : 'Jalankan Restore'}
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Two-step Reset Confirmation */}
      <ModalDialog
        open={resetStep > 0}
        onClose={() => !resetting && setResetStep(0)}
        title={resetStep === 1 ? 'Langkah 1/2: Yakin Hapus?' : 'Langkah 2/2: Konfirmasi Akhir'}
      >
        {resetStep === 1 ? (
          <div className="space-y-4">
            <div className="p-3 bg-warning-bg border-2 border-ink rounded-[10px] flex items-start gap-2 text-xs font-medium">
              <WarningCircle size={20} weight="bold" className="shrink-0 text-warning" />
              <span>
                Semua foto dan catatan transaksi akan hilang permanen kecuali kamu sudah melakukan Ekspor Backup ZIP.
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button type="button" variant="outline" onClick={() => setResetStep(0)}>
                Batal
              </Button>
              <Button type="button" variant="danger" onClick={() => setResetStep(2)}>
                Lanjut Konfirmasi
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm font-bold text-danger">
              Tindakan ini tidak dapat dibatalkan. Tekan tombol merah di bawah untuk mengosongkan database Khazna.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetStep(0)}
                disabled={resetting}
              >
                Batalkan
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={handleFinalReset}
                disabled={resetting}
              >
                {resetting ? 'Menghapus...' : 'Hapus Permanen'}
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
