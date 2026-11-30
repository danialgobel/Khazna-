import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Camera, ChartLineUp } from '@phosphor-icons/react';
import { db } from '../db/schema';
import { getThumbnailsMap } from '../db/transactionRepo';
import {
  computeMonthlyRecap,
  computeRolling7DaysRecap,
} from '../services/analytics';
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
}: {
  userName: string;
  onOpenCamera: () => void;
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

  const currentMonthKey = getJakartaMonthKey(new Date());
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
