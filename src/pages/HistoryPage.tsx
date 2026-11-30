import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle, Funnel, MagnifyingGlass, WarningCircle } from '@phosphor-icons/react';
import { db, type TransactionRecord } from '../db/schema';
import { deleteTransaction, getThumbnailsMap, type SortMode } from '../db/transactionRepo';
import { getAvailableMonthKeys } from '../services/analytics';
import { formatMonthYearId, formatRupiah, getJakartaMonthKey } from '../utils/format';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ModalDialog } from '../components/ui/ModalDialog';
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
  const [deleteTarget, setDeleteTarget] = useState<TransactionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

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
      {deleteStatus && (
        <div
          role={deleteStatus.kind === 'error' ? 'alert' : 'status'}
          className={
            deleteStatus.kind === 'error'
              ? 'p-3 bg-danger-bg border-2 border-danger rounded-[10px] flex items-center gap-2 text-xs font-bold text-ink'
              : 'p-3 bg-success-bg border-2 border-ink rounded-[10px] flex items-center gap-2 text-xs font-bold text-ink'
          }
        >
          {deleteStatus.kind === 'error' ? (
            <WarningCircle size={17} weight="bold" className="text-danger shrink-0" />
          ) : (
            <CheckCircle size={17} weight="bold" className="text-success shrink-0" />
          )}
          <span>{deleteStatus.text}</span>
        </div>
      )}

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
                onDelete={(target) => {
                  setDeleteStatus(null);
                  setDeleteTarget(target);
                }}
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

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus Transaksi"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="p-3 bg-danger-bg border-2 border-danger rounded-[10px] flex items-start gap-2.5 text-xs font-medium text-ink">
              <WarningCircle size={20} weight="bold" className="text-danger shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-sm text-ink">
                  Apakah Anda yakin ingin menghapus transaksi ini?
                </p>
                <p className="text-ink-muted">
                  Catatan dan fotonya akan dihapus permanen dari penyimpanan lokal perangkat ini.
                </p>
              </div>
            </div>

            <div className="p-3 bg-surface border-2 border-ink rounded-[10px] text-xs">
              <p className="font-head font-bold text-sm text-ink break-words">
                {deleteTarget.name}
              </p>
              <p className="mt-0.5 font-head font-black text-primary tabular-nums">
                {formatRupiah(deleteTarget.amount)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={deleting}
                onClick={async () => {
                  if (!deleteTarget || deleting) return;
                  setDeleting(true);
                  try {
                    const name = deleteTarget.name;
                    await deleteTransaction(deleteTarget.id);
                    setDeleteTarget(null);
                    setDeleteStatus({
                      kind: 'success',
                      text: `Transaksi "${name}" berhasil dihapus.`,
                    });
                  } catch (err) {
                    setDeleteStatus({
                      kind: 'error',
                      text:
                        err instanceof Error
                          ? err.message
                          : 'Gagal menghapus transaksi dari database lokal.',
                    });
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                {deleting ? 'Menghapus...' : 'Hapus'}
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
