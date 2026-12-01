import { Suspense, lazy, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Sparkle, FilmStrip } from '@phosphor-icons/react';
import { db } from '../db/schema';
import {
  computeMonthlyRecap,
  computeRolling7DaysRecap,
  getAvailableMonthKeys,
} from '../services/analytics';
import { formatMonthYearId, formatRupiah, getJakartaMonthKey } from '../utils/format';
import { Card, Badge } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DailySpendChart } from '../components/charts/DailySpendChart';
import { trackTelemetry } from '../services/telemetryService';

const WrappedPlayer = lazy(() =>
  import('../components/wrapped/WrappedPlayer').then((m) => ({
    default: m.WrappedPlayer,
  })),
);

export function StatsWrappedPage({ userName }: { userName: string }) {
  const [searchParams] = useSearchParams();
  const transactions = useLiveQuery(
    () => db.transactions.orderBy('purchasedAt').reverse().toArray(),
    [],
  );

  const [mode, setMode] = useState<'7d' | 'month'>(() =>
    searchParams.get('mode') === '7d' ? '7d' : 'month',
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    getJakartaMonthKey(new Date()),
  );
  const [wrappedOpen, setWrappedOpen] = useState(() =>
    searchParams.get('openWrapped') === '1',
  );
  const [hasLoadedWrapped, setHasLoadedWrapped] = useState(() =>
    searchParams.get('openWrapped') === '1',
  );

  const monthOptions = useMemo(
    () => getAvailableMonthKeys(transactions ?? []),
    [transactions],
  );

  const activeRecap = useMemo(() => {
    const list = transactions ?? [];
    if (mode === '7d') return computeRolling7DaysRecap(list);
    return computeMonthlyRecap(list, selectedMonth);
  }, [transactions, mode, selectedMonth]);

  if (transactions === undefined) {
    return (
      <Card className="p-5 bg-surface">
        <p className="text-sm font-bold text-ink-muted">Menghitung statistik lokal...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg sm:text-xl font-black">Statistik & Wrapped</h1>
          <p className="text-xs font-medium text-ink-muted">
            Semua angka dihitung langsung dari transaksi lokal (WIB / Asia/Jakarta).
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setMode('month')}
          className={`min-h-[44px] px-3 py-2 text-xs font-head font-bold uppercase border-[2.5px] border-ink rounded-[10px] cursor-pointer ${
            mode === 'month'
              ? 'bg-primary text-primary-fg shadow-brutal-xs'
              : 'bg-surface text-ink'
          }`}
        >
          Rekap Bulanan
        </button>
        <button
          type="button"
          onClick={() => setMode('7d')}
          className={`min-h-[44px] px-3 py-2 text-xs font-head font-bold uppercase border-[2.5px] border-ink rounded-[10px] cursor-pointer ${
            mode === '7d'
              ? 'bg-primary text-primary-fg shadow-brutal-xs'
              : 'bg-surface text-ink'
          }`}
        >
          7 Hari Terakhir
        </button>
      </div>

      {mode === 'month' && (
        <div>
          <label htmlFor="stats-month" className="block text-xs font-bold uppercase mb-1">
            Pilih Bulan Kalender
          </label>
          <select
            id="stats-month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 bg-surface text-ink border-[2.5px] border-ink rounded-[10px] shadow-brutal-xs text-sm font-bold"
          >
            {monthOptions.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthYearId(mk)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Wrapped CTA Banner */}
      <Card className="p-4 sm:p-5 bg-secondary text-secondary-fg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Badge variant="primary">KHAZNA WRAPPED</Badge>
          <h2 className="mt-2 text-base sm:text-lg font-black">
            Rekap Visual {activeRecap.periodLabel}
          </h2>
          <p className="mt-0.5 text-xs text-surface/80">
            Putar animasi cerita pengeluaranmu dan ekspor sebagai video MP4 atau Story PNG.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={activeRecap.transactionCount === 0}
          onClick={() => {
            setHasLoadedWrapped(true);
            setWrappedOpen(true);
            trackTelemetry('wrapped_opened');
          }}
          className="shrink-0"
        >
          <FilmStrip size={20} weight="bold" />
          <span>Buat Wrapped</span>
        </Button>
      </Card>

      {/* Main Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card className="p-4 bg-surface">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Total {activeRecap.periodLabel}
          </p>
          <p className="mt-1 font-head font-black text-2xl text-primary tabular-nums">
            {formatRupiah(activeRecap.totalAmount)}
          </p>
          <p className="mt-1 text-xs font-bold text-ink">
            {activeRecap.transactionCount} transaksi · rata-rata{' '}
            {formatRupiah(activeRecap.dailyAverage)}/hari
          </p>
        </Card>

        <Card className="p-4 bg-surface">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Rata-Rata Per Transaksi
          </p>
          <p className="mt-1 font-head font-black text-2xl text-ink tabular-nums">
            {activeRecap.transactionCount > 0
              ? formatRupiah(activeRecap.averagePerTransaction)
              : 'Belum cukup data'}
          </p>
          {activeRecap.previousMonthComparison ? (
            <p className="mt-1 text-xs font-medium text-ink-muted">
              Vs {activeRecap.previousMonthComparison.previousMonthLabel}:{' '}
              <strong className="text-ink">
                {activeRecap.previousMonthComparison.deltaPercent >= 0 ? '+' : ''}
                {activeRecap.previousMonthComparison.deltaPercent}%
              </strong>
            </p>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">
              Komparasi bulan sebelumnya: Belum cukup data
            </p>
          )}
        </Card>
      </div>

      {/* Chart */}
      <DailySpendChart
        title={`Pengeluaran Harian (${activeRecap.periodLabel})`}
        buckets={activeRecap.dailyBuckets}
      />

      {/* Data-driven Insights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 bg-surface">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Transaksi Tertinggi
          </p>
          {activeRecap.highestTransaction ? (
            <>
              <p className="mt-1 font-head font-bold text-sm truncate">
                {activeRecap.highestTransaction.name}
              </p>
              <p className="mt-0.5 font-head font-black text-base text-primary tabular-nums">
                {formatRupiah(activeRecap.highestTransaction.amount)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">Belum cukup data</p>
          )}
        </Card>

        <Card className="p-4 bg-surface">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Hari Tertinggi
          </p>
          {activeRecap.peakDay ? (
            <>
              <p className="mt-1 font-head font-bold text-sm">
                {activeRecap.peakDay.label}
              </p>
              <p className="mt-0.5 font-head font-black text-base text-primary tabular-nums">
                {formatRupiah(activeRecap.peakDay.total)}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">Belum cukup data</p>
          )}
        </Card>

        <Card className="p-4 bg-surface">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Barang Paling Sering
          </p>
          {activeRecap.mostFrequentItem ? (
            <>
              <p className="mt-1 font-head font-bold text-sm truncate">
                {activeRecap.mostFrequentItem.displayName}
              </p>
              <p className="mt-0.5 text-xs font-bold text-ink flex items-center gap-1">
                <Sparkle size={14} weight="bold" className="text-primary" />
                <span>{activeRecap.mostFrequentItem.count}x dicatat</span>
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs text-ink-muted">Belum cukup data</p>
          )}
        </Card>
      </div>

      {hasLoadedWrapped && (
        <Suspense fallback={null}>
          <WrappedPlayer
            open={wrappedOpen}
            onClose={() => setWrappedOpen(false)}
            userName={userName}
            recap={activeRecap}
          />
        </Suspense>
      )}
    </div>
  );
}
