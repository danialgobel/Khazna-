import { useState } from 'react';
import { Check, WarningCircle } from '@phosphor-icons/react';
import type { TransactionRecord } from '../../db/schema';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/Input';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import {
  processCapturedPhoto,
  type ProcessedImageResult,
} from '../../services/imageProcessor';
import { createTransactionWithMedia } from '../../db/transactionRepo';
import { AppStorageError } from '../../db/errors';
import { formatBytes, formatRupiah } from '../../utils/format';

interface TransactionFormSheetProps {
  open: boolean;
  initialPhoto: ProcessedImageResult | null;
  rawPhotoBlob: Blob | null;
  onCancel: () => void;
  onSaved: (created: TransactionRecord, mainBlob: Blob) => void;
}

function toJakartaDatetimeLocal(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

function TransactionFormInner({
  initialPhoto,
  rawPhotoBlob,
  onCancel,
  onSaved,
}: Omit<TransactionFormSheetProps, 'open'>) {
  const [photo, setPhoto] = useState<ProcessedImageResult | null>(initialPhoto);
  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [purchasedAtInput, setPurchasedAtInput] = useState(() =>
    toJakartaDatetimeLocal(new Date()),
  );
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quotaRecoveryMode, setQuotaRecoveryMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const previewUrl = useObjectUrl(photo?.thumbnailBlob ?? photo?.mainBlob ?? null);

  const parsedAmount = Number(amountInput.replace(/\D/g, ''));
  const isDirty = Boolean(name.trim() || amountInput.trim() || note.trim());

  const handleRequestClose = () => {
    if (isSubmitting) return;
    if (isDirty && !confirmDiscardOpen) {
      setConfirmDiscardOpen(true);
      return;
    }
    onCancel();
  };

  const handleCompressSmaller = async () => {
    if (!rawPhotoBlob) return;
    setErrorMsg(null);
    try {
      const reduced = await processCapturedPhoto(rawPhotoBlob, {
        mainMaxSide: 1280,
        mainQualityOffset: -0.18,
      });
      setPhoto(reduced);
      setQuotaRecoveryMode(false);
    } catch {
      setErrorMsg('Gagal memperkecil ukuran foto. Kamu bisa menghapus transaksi lama di Setelan terlebih dahulu.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !photo) return;

    if (!name.trim()) {
      setErrorMsg('Nama barang tidak boleh kosong.');
      return;
    }
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Masukkan harga Rupiah yang valid (lebih dari 0).');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const parsedDate = purchasedAtInput
        ? new Date(`${purchasedAtInput}:00+07:00`)
        : new Date();
      const purchasedAtIso = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();

      const created = await createTransactionWithMedia({
        name,
        amount: parsedAmount,
        purchasedAt: purchasedAtIso,
        note: note.trim() || null,
        media: {
          mainBlob: photo.mainBlob,
          thumbnailBlob: photo.thumbnailBlob,
          mimeType: photo.mimeType,
          width: photo.width,
          height: photo.height,
        },
      });
      onSaved(created, photo.mainBlob);
    } catch (err) {
      if (err instanceof AppStorageError && err.code === 'QUOTA_EXCEEDED') {
        setQuotaRecoveryMode(true);
        setErrorMsg(
          'Penyimpanan perangkat penuh. Kamu bisa coba perkecil ukuran foto di bawah agar data tetap tersimpan tanpa hilang.',
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan pengeluaran ke database lokal.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {confirmDiscardOpen ? (
        <div className="space-y-4 py-2">
          <div className="p-4 bg-warning-bg border-[2.5px] border-ink rounded-[12px]">
            <p className="font-head font-bold text-sm text-ink">
              Buang catatan yang belum disimpan?
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Foto dan isian barang yang barusan kamu ketik akan hilang jika ditutup sekarang.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDiscardOpen(false)}
            >
              Lanjut Isi
            </Button>
            <Button type="button" variant="danger" onClick={onCancel}>
              Buang Perubahan
            </Button>
          </div>
        </div>
      ) : (
        <>
          {photo && previewUrl && (
            <div className="flex items-center gap-3 p-2.5 bg-surface-muted border-[2.5px] border-ink rounded-[12px]">
              <img
                src={previewUrl}
                alt="Thumbnail barang"
                className="w-20 h-20 object-cover rounded-[8px] border-2 border-ink shrink-0"
              />
              <div className="min-w-0 text-xs text-ink-muted space-y-0.5">
                <p className="font-bold text-ink">Foto siap disimpan lokal</p>
                <p>
                  Resolusi arsip: {photo.width} x {photo.height} px
                </p>
                <p>
                  Ukuran: {formatBytes(photo.mainBlob.size)} (thumb{' '}
                  {formatBytes(photo.thumbnailBlob.size)})
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-danger-bg border-2 border-danger rounded-[10px] text-sm font-medium text-ink space-y-2"
            >
              <div className="flex items-start gap-2">
                <WarningCircle size={20} weight="bold" className="shrink-0 mt-0.5 text-danger" />
                <span>{errorMsg}</span>
              </div>
              {quotaRecoveryMode && rawPhotoBlob && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCompressSmaller}
                >
                  Perkecil Ukuran Foto (1280 px)
                </Button>
              )}
            </div>
          )}

          <div>
            <label htmlFor="tx-name" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
              Nama barang *
            </label>
            <Input
              id="tx-name"
              type="text"
              placeholder="Contoh: Kopi susu gula aren"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
              Harga (Rupiah) *
            </label>
            <Input
              id="tx-amount"
              type="text"
              inputMode="numeric"
              pattern="[0-9.]*"
              placeholder="25000"
              value={amountInput}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setAmountInput(digits);
              }}
              required
            />
            {parsedAmount > 0 && (
              <p className="mt-1 text-xs font-bold text-primary tabular-nums">
                Terbaca: {formatRupiah(parsedAmount)}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
              Tanggal &amp; Jam Pembelian (WIB)
            </label>
            <Input
              id="tx-date"
              type="datetime-local"
              value={purchasedAtInput}
              onChange={(e) => setPurchasedAtInput(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="tx-note" className="block text-xs font-bold uppercase tracking-wider mb-1.5">
              Catatan (opsional)
            </label>
            <Textarea
              id="tx-note"
              rows={2}
              placeholder="Tambahkan keterangan singkat bila perlu"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
            />
          </div>

          <div className="pt-1 flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleRequestClose}
              disabled={isSubmitting}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting || !photo}
              className="flex-[2]"
            >
              <Check size={18} weight="bold" />
              <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}</span>
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

export function TransactionFormSheet({
  open,
  initialPhoto,
  rawPhotoBlob,
  onCancel,
  onSaved,
}: TransactionFormSheetProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onCancel}
      title="Detail Pengeluaran"
      fullScreenMobile
      maxWidthClass="max-w-[520px]"
    >
      {open && initialPhoto && (
        <TransactionFormInner
          key={`${initialPhoto.width}-${initialPhoto.mainBlob.size}`}
          initialPhoto={initialPhoto}
          rawPhotoBlob={rawPhotoBlob}
          onCancel={onCancel}
          onSaved={onSaved}
        />
      )}
    </ModalDialog>
  );
}
