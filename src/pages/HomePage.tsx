import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BellRinging,
  Camera,
  ChartLineUp,
  DeviceMobile,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { db } from '../db/schema';
import { getThumbnailsMap } from '../db/transactionRepo';
import {
  computeMonthlyRecap,
  computeRolling7DaysRecap,
} from '../services/analytics';
import {
  isInAppBrowser,
  isStandalonePwa,
} from '../services/notifications/oneSignalService';
import {
  dismissInstallBanner,
  dismissWrappedBanner,
  getJakartaWeekKey,
  isInstallBannerDismissed,
  isWrappedBannerDismissed,
} from '../lib/onboardingStorage';
import { formatMonthYearId, formatRupiah, getJakartaMonthKey } from '../utils/format';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DailySpendChart } from '../components/charts/DailySpendChart';
import { TransactionCard } from '../components/transactions/TransactionCard';
import { usePrefersReducedMotion } from '../hooks/useReducedMotion';

function AnimatedRupiah({ value }: { value: number }) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(value);
  const displayRef = useRef(value);

  useEffect(() => {
    if (reduced) {
      displayRef.current = value;
      return;
    }
    const start = displayRef.current;
    const diff = value - start;
    if (diff === 0) return;

    const startTime = performance.now();
    const duration = 320;
    let raf = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(start + diff * eased);
      displayRef.current = next;
      setDisplay(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return <span className="tabular-nums">{formatRupiah(reduced ? value : display)}</span>;
}

export function HomePage({
  userName,
  onOpenCamera,
  onOpenInstallGuide,
}: {
  userName: string;
  onOpenCamera: () => void;
  onOpenInstallGuide?: () => void;
}) {
  const transactions = useLiveQuery(
    () => db.transactions.orderBy('purchasedAt').reverse().toArray(),
    [],
  );

  const [thumbMap, setThumbMap] = useState<Map<string, Blob>>(new Map());
  const latestFour = useMemo(() => (transactions ?? []).slice(0, 4), [transactions]);

  useEffect(() => {
    let active = true;
    const ids = latestFour.map((t) => t.mediaId);
    getThumbnailsMap(ids)
      .then((map) => {
        if (active) setThumbMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [latestFour]);

  const [dismissedTick, setDismissedTick] = useState(0);
  const [installDismissed, setInstallDismissed] = useState(() =>
    isInstallBannerDismissed(),
  );
  const currentMonthKey = getJakartaMonthKey(new Date());
  const currentWeekKey = getJakartaWeekKey(new Date());
  const monthlyRecap = useMemo(
    () => computeMonthlyRecap(transactions ?? [], currentMonthKey),
    [transactions, currentMonthKey],
  );
  const rolling7Recap = useMemo(
    () => computeRolling7DaysRecap(transactions ?? []),
    [transactions],
  );

  if (transactions === undefined) {
    return (
      <div className="space-y-4">
        <div className="brutal-card p-5 bg-surface">
          <p className="text-sm font-bold text-ink-muted">Memuat catatan dari penyimpanan lokal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {isInAppBrowser() && (
        <div className="p-3 bg-warning-bg border-2 border-ink rounded-[10px] flex items-start gap-2 text-xs font-medium text-ink">
          <WarningCircle size={18} weight="bold" className="text-warning shrink-0 mt-0.5" />
          <span>
            Kamu membuka lewat browser dalam aplikasi. Ketuk menu dan pilih <strong>Buka di Safari / Chrome</strong> agar kamera, penyimpanan, dan notifikasi berjalan penuh.
          </span>
        </div>
      )}

      {/* Smart Wrapped Reminder Banner */}
      {(() => {
        const jakartaDay = Number(
          new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Jakarta',
            day: 'numeric',
          }).format(new Date()),
        );
        const jakartaWeekday = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Jakarta',
          weekday: 'short',
        }).format(new Date());

        const isMonthTurn = jakartaDay >= 27 || jakartaDay <= 3;
        const isWeeklyTurn = jakartaWeekday === 'Sun' || rolling7Recap.transactionCount >= 3;
        const monthBannerKey = `month:${currentMonthKey}`;
        const weekBannerKey = `week:${currentWeekKey}`;
        void dismissedTick;

        if (
          monthlyRecap.transactionCount > 0 &&
          isMonthTurn &&
          !isWrappedBannerDismissed(monthBannerKey)
        ) {
          return (
            <Link
              to="/statistik?openWrapped=1"
              onClick={() => {
                dismissWrappedBanner(monthBannerKey);
                setDismissedTick((t) => t + 1);
              }}
              className="block p-3.5 bg-secondary text-secondary-fg border-[2.5px] border-ink rounded-[12px] shadow-brutal-sm hover:opacity-95 transition-opacity"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BellRinging size={20} weight="bold" className="text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="font-head font-black text-xs uppercase tracking-wide text-primary">
                      Wrapped Bulanan Siap
                    </p>
                    <p className="text-xs text-surface truncate">
                      Rekap {formatMonthYearId(currentMonthKey)} sudah siap ditonton &amp; dibagikan.
                    </p>
                  </div>
                </div>
                <ArrowRight size={18} weight="bold" className="shrink-0" />
              </div>
            </Link>
          );
        }

        if (
          rolling7Recap.transactionCount > 0 &&
          isWeeklyTurn &&
          !isWrappedBannerDismissed(weekBannerKey)
        ) {
          return (
            <Link
              to="/statistik?mode=7d&openWrapped=1"
              onClick={() => {
                dismissWrappedBanner(weekBannerKey);
                setDismissedTick((t) => t + 1);
              }}
              className="block p-3.5 bg-surface border-[2.5px] border-ink rounded-[12px] shadow-brutal-xs hover:bg-surface-muted transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BellRinging size={20} weight="bold" className="text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="font-head font-black text-xs uppercase tracking-wide text-ink">
                      Rekap 7 Hari Terakhir Siap
                    </p>
                    <p className="text-xs text-ink-muted truncate">
                      Lihat ringkasan mingguan &amp; bagikan Khazna Wrapped-mu.
                    </p>
                  </div>
                </div>
                <ArrowRight size={18} weight="bold" className="shrink-0 text-ink" />
              </div>
            </Link>
          );
        }

        return null;
      })()}

      {/* Home Screen Install Card for Browser Users */}
      {onOpenInstallGuide && !isStandalonePwa() && !installDismissed && (
        <div className="p-3.5 bg-surface border-[2.5px] border-ink rounded-[12px] shadow-brutal-xs flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-primary/15 border-2 border-ink flex items-center justify-center shrink-0">
              <DeviceMobile size={20} weight="bold" className="text-ink" />
            </div>
            <div className="min-w-0">
              <p className="font-head font-black text-xs text-ink truncate">
                Pasang di Layar Utama HP
              </p>
              <p className="text-[11px] text-ink-muted truncate">
                Buka lebih cepat, offline, dan bisa terima notifikasi.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={onOpenInstallGuide}
            >
              Cara Pasang
            </Button>
            <button
              type="button"
              aria-label="Tutup ajakan pasang aplikasi"
              onClick={() => {
                dismissInstallBanner();
                setInstallDismissed(true);
              }}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[8px] text-ink-muted hover:text-ink cursor-pointer"
            >
              <X size={16} weight="bold" />
            </button>
          </div>
        </div>
      )}

      {/* Greeting + Hero Monthly Summary */}
      <section aria-label="Ringkasan bulan berjalan">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Halo, {userName}
            </p>
            <h1 className="text-lg sm:text-xl font-black">
              Pengeluaran {formatMonthYearId(currentMonthKey)}
            </h1>
          </div>
          <Link
            to="/statistik"
            className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 bg-surface border-2 border-ink rounded-[8px] text-xs font-bold shadow-brutal-xs hover:bg-surface-muted"
          >
            <ChartLineUp size={16} weight="bold" />
            <span>Wrapped</span>
          </Link>
        </div>

        <div data-tour-id="tour-summary-card" className="rounded-[14px]">
          <Card className="p-4 sm:p-5 bg-primary text-primary-fg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider">
                Total Bulan Berjalan
              </span>
              <Badge variant="dark">{monthlyRecap.transactionCount} transaksi</Badge>
            </div>
            <p className="mt-2 font-head font-black text-2xl sm:text-4xl leading-tight break-words">
              <AnimatedRupiah value={monthlyRecap.totalAmount} />
            </p>
            <p className="mt-2 text-xs font-bold">
              Rata-rata per hari bulan ini: {formatRupiah(monthlyRecap.dailyAverage)}
            </p>
          </Card>
        </div>
      </section>

      {/* Rolling 7 days strip */}
      <section aria-label="Ringkasan 7 hari terakhir">
        <Card className="p-4 bg-surface flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              7 Hari Terakhir
            </p>
            <p className="mt-0.5 font-head font-black text-lg sm:text-xl text-ink tabular-nums">
              {formatRupiah(rolling7Recap.totalAmount)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-ink">
              {rolling7Recap.transactionCount} transaksi
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              {formatRupiah(rolling7Recap.dailyAverage)}/hari
            </p>
          </div>
        </Card>
      </section>

      {/* Empty state vs Chart + Recent Grid */}
      {transactions.length === 0 ? (
        <Card className="p-5 sm:p-6 bg-surface text-center space-y-3">
          <h2 className="text-base sm:text-lg font-black">Belum ada catatan pengeluaran</h2>
          <p className="text-sm text-ink-muted max-w-[380px] mx-auto">
            Ketuk tombol kamera di bawah untuk memotret struk atau barang pertamamu. Foto dan nominal langsung tersimpan aman di perangkat ini.
          </p>
          <Button type="button" size="lg" onClick={onOpenCamera} className="w-full sm:w-auto">
            <Camera size={20} weight="bold" />
            <span>Potret Pengeluaran Pertama</span>
          </Button>
        </Card>
      ) : (
        <>
          <DailySpendChart
            title={`Grafik Harian ${formatMonthYearId(currentMonthKey)}`}
            buckets={monthlyRecap.dailyBuckets}
          />

          <section aria-label="Transaksi terbaru" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-black uppercase tracking-tight">
                Terbaru Dicatat
              </h2>
              <Link
                to="/riwayat"
                className="inline-flex items-center gap-1 text-xs font-bold text-ink hover:text-primary min-h-[36px] px-1"
              >
                <span>Lihat semua</span>
                <ArrowRight size={14} weight="bold" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {latestFour.map((tx, idx) => (
                <TransactionCard
                  key={tx.id}
                  transaction={tx}
                  thumbnailBlob={thumbMap.get(tx.mediaId)}
                  index={idx}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
