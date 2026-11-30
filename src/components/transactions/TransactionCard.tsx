import { Link } from 'react-router';
import { m } from 'motion/react';
import { ImageSquare, Trash } from '@phosphor-icons/react';
import type { TransactionRecord } from '../../db/schema';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { formatRupiah, formatShortDateId, formatTimeId } from '../../utils/format';

interface TransactionCardProps {
  transaction: TransactionRecord;
  thumbnailBlob?: Blob;
  index?: number;
  compact?: boolean;
  onDelete?: (transaction: TransactionRecord) => void;
}

export function TransactionCard({
  transaction,
  thumbnailBlob,
  index = 0,
  compact = false,
  onDelete,
}: TransactionCardProps) {
  const thumbUrl = useObjectUrl(thumbnailBlob);

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.2,
        delay: Math.min(index * 0.03, 0.18),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="relative"
    >
      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(transaction)}
          aria-label={`Hapus transaksi ${transaction.name}`}
          className="absolute top-1.5 right-1.5 z-10 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border-2 border-ink bg-surface/95 text-danger hover:bg-danger hover:text-surface shadow-brutal-xs transition-colors cursor-pointer"
        >
          <Trash size={17} weight="bold" aria-hidden="true" />
        </button>
      )}

      <Link
        to={`/transaksi/${transaction.id}`}
        className="group block brutal-card overflow-hidden hover:translate-x-[-1px] hover:translate-y-[-1px] active:translate-x-[2px] active:translate-y-[2px] transition-transform"
      >
        <div
          className={
            compact
              ? 'aspect-[4/3] w-full bg-surface-muted border-b-[2.5px] border-ink overflow-hidden'
              : 'aspect-[4/3] w-full bg-surface-muted border-b-[2.5px] border-ink overflow-hidden'
          }
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={transaction.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-ink-muted">
              <ImageSquare size={32} weight="bold" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="p-2.5 sm:p-3">
          <p className="font-head font-bold text-xs sm:text-sm text-ink line-clamp-2 leading-snug break-words">
            {transaction.name}
          </p>
          <p className="mt-1 font-head font-black text-sm sm:text-base text-primary tabular-nums break-words">
            {formatRupiah(transaction.amount)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-ink-muted">
            {formatShortDateId(transaction.purchasedAt)} · {formatTimeId(transaction.purchasedAt)} WIB
          </p>
        </div>
      </Link>
    </m.div>
  );
}
