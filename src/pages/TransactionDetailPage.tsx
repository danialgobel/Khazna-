import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  Camera,
  Check,
  PencilSimple,
  ShareNetwork,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import type { MediaRecord, TransactionRecord } from '../db/schema';
import {
  deleteTransaction,
  getTransactionDetail,
  updateTransaction,
} from '../db/transactionRepo';
import type { ProcessedImageResult } from '../services/imageProcessor';
import { CameraModal } from '../components/camera/CameraModal';
import { useObjectUrl } from '../hooks/useObjectUrl';
import {
  formatBytes,
  formatDateTimeId,
  formatRupiah,
  fromJakartaInputDateTime,
  toJakartaInputDateTime,
} from '../utils/format';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { ModalDialog } from '../components/ui/ModalDialog';
import { ShareCardModal } from '../components/share/ShareCardModal';

export function TransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(Boolean(id));
  const [transaction, setTransaction] = useState<TransactionRecord | null>(null);
  const [media, setMedia] = useState<MediaRecord | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDateTime, setEditDateTime] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<ProcessedImageResult | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const displayedPhotoBlob =
    isEditing && pendingPhoto ? pendingPhoto.mainBlob : media?.mainBlob;
  const mainPhotoUrl = useObjectUrl(displayedPhotoBlob);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getTransactionDetail(id)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setTransaction(null);
          setMedia(undefined);
        } else {
          setTransaction(res.transaction);
          setMedia(res.media);
          setEditName(res.transaction.name);
          setEditAmount(String(res.transaction.amount));
          setEditNote(res.transaction.note ?? '');
          setEditDateTime(toJakartaInputDateTime(res.transaction.purchasedAt));
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Gagal memuat detail transaksi.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction || savingEdit) return;

    const numeric = Number(editAmount.replace(/\D/g, ''));
    if (!editName.trim()) {
      setErrorMsg('Nama barang wajib diisi.');
      return;
    }
    if (!Number.isInteger(numeric) || numeric <= 0) {
      setErrorMsg('Harga harus bilangan bulat positif.');
      return;
    }

    setSavingEdit(true);
    setErrorMsg(null);
    try {
      const updated = await updateTransaction(transaction.id, {
        name: editName,
        amount: numeric,
        note: editNote.trim() || null,
        purchasedAt: editDateTime
          ? fromJakartaInputDateTime(editDateTime)
          : transaction.purchasedAt,
        media: pendingPhoto
          ? {
              mainBlob: pendingPhoto.mainBlob,
              thumbnailBlob: pendingPhoto.thumbnailBlob,
              mimeType: pendingPhoto.mimeType,
              width: pendingPhoto.width,
              height: pendingPhoto.height,
            }
          : undefined,
      });
      setTransaction(updated);
      if (pendingPhoto) {
        setMedia((prev) => ({
          id: updated.mediaId,
          transactionId: updated.id,
          mainBlob: pendingPhoto.mainBlob,
          thumbnailBlob: pendingPhoto.thumbnailBlob,
          mimeType: pendingPhoto.mimeType,
          width: pendingPhoto.width,
          height: pendingPhoto.height,
          mainBytes: pendingPhoto.mainBlob.size,
          thumbnailBytes: pendingPhoto.thumbnailBlob.size,
          createdAt: prev?.createdAt ?? updated.updatedAt,
        }));
        setPendingPhoto(null);
      }
      setIsEditing(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memperbarui transaksi.',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!transaction || deleting) return;
    setDeleting(true);
    try {
      await deleteTransaction(transaction.id);
      navigate('/riwayat', { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus transaksi.',
      );
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-5 bg-surface">
        <p className="text-sm font-bold text-ink-muted">Memuat detail transaksi...</p>
      </Card>
    );
  }

  if (!transaction) {
    return (
      <Card className="p-5 bg-surface space-y-3">
        <h1 className="text-base font-black">Transaksi tidak ditemukan</h1>
        <p className="text-sm text-ink-muted">
          Catatan ini mungkin sudah dihapus dari perangkat ini.
        </p>
        <Button type="button" variant="outline" onClick={() => navigate('/riwayat')}>
          Kembali ke Riwayat
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} weight="bold" />
          <span>Kembali</span>
        </Button>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setShareOpen(true)}
        >
          <ShareNetwork size={16} weight="bold" />
          <span>Bagikan</span>
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 bg-danger-bg border-2 border-danger rounded-[10px] flex items-start gap-2 text-xs font-bold text-ink"
        >
          <WarningCircle size={18} weight="bold" className="text-danger shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Full Saved Photo */}
      <Card className="overflow-hidden bg-surface">
        <div className="w-full max-h-[65dvh] bg-surface-muted flex items-center justify-center border-b-[2.5px] border-ink">
          {mainPhotoUrl ? (
            <img
              src={mainPhotoUrl}
              alt={transaction.name}
              className="max-h-[65dvh] w-auto max-w-full object-contain"
            />
          ) : (
            <div className="py-16 text-xs font-bold text-ink-muted">
              Foto tidak tersedia di storage lokal
            </div>
          )}
        </div>

        {media && (
          <div className="px-4 py-2 bg-surface-muted border-b-2 border-ink flex flex-wrap justify-between gap-2 text-[11px] font-medium text-ink-muted">
            <span>
              Arsip: {media.width} x {media.height} px ({media.mimeType})
            </span>
            <span>Ukuran: {formatBytes(media.mainBytes)}</span>
          </div>
        )}

        <div className="p-4 sm:p-5">
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div className="p-3 bg-surface-muted border-2 border-ink rounded-[10px] flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <p className="font-bold text-ink">
                    {pendingPhoto ? 'Foto baru siap disimpan' : 'Foto barang saat ini'}
                  </p>
                  {pendingPhoto && (
                    <p className="text-ink-muted">
                      {pendingPhoto.width} x {pendingPhoto.height} px ·{' '}
                      {formatBytes(pendingPhoto.mainBlob.size)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {pendingPhoto && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPendingPhoto(null)}
                    >
                      Batal Foto
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCameraOpen(true)}
                  >
                    <Camera size={16} weight="bold" />
                    <span>Ganti Foto</span>
                  </Button>
                </div>
              </div>

              <div>
                <label htmlFor="edit-name" className="block text-xs font-bold uppercase mb-1">
                  Nama Barang *
                </label>
                <Input
                  id="edit-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-amount" className="block text-xs font-bold uppercase mb-1">
                  Harga (Rp) *
                </label>
                <Input
                  id="edit-amount"
                  inputMode="numeric"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-datetime" className="block text-xs font-bold uppercase mb-1">
                  Tanggal & Waktu (WIB)
                </label>
                <Input
                  id="edit-datetime"
                  type="datetime-local"
                  value={editDateTime}
                  onChange={(e) => setEditDateTime(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="edit-note" className="block text-xs font-bold uppercase mb-1">
                  Catatan
                </label>
                <Textarea
                  id="edit-note"
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false);
                    setPendingPhoto(null);
                    setEditName(transaction.name);
                    setEditAmount(String(transaction.amount));
                    setEditNote(transaction.note ?? '');
                    setEditDateTime(toJakartaInputDateTime(transaction.purchasedAt));
                    setErrorMsg(null);
                  }}
                >
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={savingEdit}>
                  <Check size={16} weight="bold" />
                  <span>{savingEdit ? 'Menyimpan...' : 'Simpan Edit'}</span>
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-ink-muted">
                  {formatDateTimeId(transaction.purchasedAt)}
                </p>
                <h1 className="mt-1 text-xl sm:text-2xl font-black break-words">
                  {transaction.name}
                </h1>
                <p className="mt-1 font-head font-black text-2xl sm:text-3xl text-primary tabular-nums">
                  {formatRupiah(transaction.amount)}
                </p>
              </div>

              {transaction.note && (
                <div className="p-3 bg-surface-muted border-2 border-ink rounded-[10px]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Catatan
                  </p>
                  <p className="mt-0.5 text-sm text-ink break-words">{transaction.note}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditing(true)}
                >
                  <PencilSimple size={17} weight="bold" />
                  <span>Edit</span>
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash size={17} weight="bold" />
                  <span>Hapus</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      <ModalDialog
        open={confirmDeleteOpen}
        onClose={() => !deleting && setConfirmDeleteOpen(false)}
        title="Hapus Transaksi?"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            Catatan <strong className="text-ink">{transaction.name}</strong> beserta file foto utamanya akan dihapus permanen dari penyimpanan browser ini.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDeleteOpen(false)}
              disabled={deleting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? 'Menghapus...' : 'Ya, Hapus'}
            </Button>
          </div>
        </div>
      </ModalDialog>

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        transaction={transaction}
        mainBlob={media?.mainBlob}
      />

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onPhotoReady={(processed) => {
          setPendingPhoto(processed);
          setCameraOpen(false);
        }}
      />
    </div>
  );
}
