import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MagnifyingGlass, Funnel } from '@phosphor-icons/react';
import { db } from '../db/schema';
import { getThumbnailsMap, type SortMode } from '../db/transactionRepo';
import { getAvailableMonthKeys } from '../services/analytics';
import { formatMonthYearId, getJakartaMonthKey } from '../utils/format';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { TransactionCard } from '../components/transactions/TransactionCard';

const PAGE_SIZE = 20;

export function HistoryPage() {
  const allTransactions = useLiveQuery(
    () => db.transactions.orderBy('purchasedAt').reverse().toArray(),
    [],
  );

  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [sort, setSort] = useState<SortMode>('newest');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [thumbMap, setThumbMap] = useState<Map<string, Blob>>(new Map());

  const monthOptions = useMemo(
    () => getAvailableMonthKeys(allTransactions ?? []),
    [allTransactions],
  );

  const filtered = useMemo(() => {
    const list = [...(allTransactions ?? [])];
    const q = search.trim().toLowerCase();

    const matched = list.filter((tx) => {
      if (selectedMonth !== 'all' && getJakartaMonthKey(tx.purchasedAt) !== selectedMonth) {
        return false;
      }
      if (!q) return true;
      return (
        tx.name.toLowerCase().includes(q) ||
        (tx.note ? tx.note.toLowerCase().includes(q) : false)
      );
    });

    matched.sort((a, b) => {
      if (sort === 'newest') return b.purchasedAt.localeCompare(a.purchasedAt);
      if (sort === 'oldest') return a.purchasedAt.localeCompare(b.purchasedAt);
      if (sort === 'highest') return b.amount - a.amount || b.purchasedAt.localeCompare(a.purchasedAt);
      return a.amount - b.amount || b.purchasedAt.localeCompare(a.purchasedAt);
    });

    return matched;
  }, [allTransactions, search, selectedMonth, sort]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  );

  useEffect(() => {
    let active = true;
    const ids = visibleItems.map((t) => t.mediaId);
    getThumbnailsMap(ids)
      .then((map) => {
        if (active) setThumbMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visibleItems]);

  if (allTransactions === undefined) {
    return (
      <Card className="p-5 bg-surface">
        <p className="text-sm font-bold text-ink-muted">Memuat riwayat transaksi...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-black">Riwayat Pengeluaran</h1>
        <p className="text-xs font-medium text-ink-muted">
          Total {filtered.length} catatan tersaring dari {allTransactions.length} transaksi lokal.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <MagnifyingGlass
            size={18}
            weight="bold"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
          />
          <Input
            type="search"
            aria-label="Cari nama barang atau catatan"
            placeholder="Cari nama barang atau catatan..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            className="pl-10"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="filter-month" className="sr-only">
              Filter bulan
            </label>
            <div className="relative">
              <select
                id="filter-month"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className="w-full min-h-[44px] px-3 py-2 bg-surface text-ink border-[2.5px] border-ink rounded-[10px] shadow-brutal-xs text-xs font-bold"
              >
                <option value="all">Semua Bulan</option>
                {monthOptions.map((mk) => (
                  <option key={mk} value={mk}>
                    {formatMonthYearId(mk)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="sort-mode" className="sr-only">
              Urutkan transaksi
            </label>
            <div className="relative flex items-center">
              <Funnel
                size={15}
                weight="bold"
                className="absolute left-3 text-ink-muted pointer-events-none"
              />
              <select
                id="sort-mode"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as SortMode);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className="w-full min-h-[44px] pl-8 pr-3 py-2 bg-surface text-ink border-[2.5px] border-ink rounded-[10px] shadow-brutal-xs text-xs font-bold"
              >
                <option value="newest">Terbaru</option>
                <option value="oldest">Terlama</option>
                <option value="highest">Nominal Tertinggi</option>
                <option value="lowest">Nominal Terendah</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <Card className="p-5 bg-surface text-center space-y-2">
          <p className="font-head font-bold text-sm">
            {allTransactions.length === 0
              ? 'Belum ada riwayat transaksi'
              : 'Tidak ada transaksi yang cocok'}
          </p>
          <p className="text-xs text-ink-muted">
            {allTransactions.length === 0
              ? 'Potret barang atau struk pertamamu lewat tombol kamera di tengah bawah.'
              : 'Coba ubah kata kunci pencarian atau pilih filter Semua Bulan.'}
          </p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {visibleItems.map((tx, idx) => (
              <TransactionCard
                key={tx.id}
                transaction={tx}
                thumbnailBlob={thumbMap.get(tx.mediaId)}
                index={idx % PAGE_SIZE}
              />
            ))}
          </div>

          {visibleItems.length < filtered.length && (
            <div className="pt-2 text-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
              >
                Muat Lebih Banyak ({filtered.length - visibleItems.length} tersisa)
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
