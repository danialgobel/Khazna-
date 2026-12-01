import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  DownloadSimple,
  Image,
  ShareNetwork,
} from '@phosphor-icons/react';
import type { TransactionRecord } from '../../db/schema';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import {
  renderShareCardPng,
  type ShareCardTemplate,
} from '../../services/shareCardRenderer';
import {
  canShareFiles,
  copyTextToClipboard,
  downloadBlob,
  shareFileWithNativeSheet,
} from '../../services/webShare';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { formatDateTimeId, formatRupiah } from '../../utils/format';
import { trackTelemetry } from '../../services/telemetryService';
import logoUrl from '../../assets/khazna-logo.png';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  transaction: TransactionRecord;
  mainBlob?: Blob;
}

export function ShareCardModal({
  open,
  onClose,
  transaction,
  mainBlob,
}: ShareCardModalProps) {
  const [template, setTemplate] = useState<ShareCardTemplate>('poster');
  const [showPrice, setShowPrice] = useState(true);
  const [showNote, setShowNote] = useState(true);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const previewUrl = useObjectUrl(pngBlob);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (cancelled) return null;
        setRendering(true);
        setStatusMsg(null);
        return renderShareCardPng({
          transaction,
          photoBlob: mainBlob,
          logoUrl,
          template,
          showPrice,
          showNote,
        });
      })
      .then((blob) => {
        if (!cancelled && blob) setPngBlob(blob);
      })
      .catch((err) => {
        if (!cancelled) {
          setStatusMsg(
            err instanceof Error ? err.message : 'Gagal membuat pratinjau Share Card.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, transaction, mainBlob, template, showPrice, showNote]);

  const shareSummaryText = [
    transaction.name,
    showPrice ? formatRupiah(transaction.amount) : null,
    showNote && transaction.note ? transaction.note : null,
    formatDateTimeId(transaction.purchasedAt),
    'Dicatat lewat Khazna (خزنة)',
  ]
    .filter(Boolean)
    .join(' · ');

  const cardFile = pngBlob
    ? new File([pngBlob], `khazna-${transaction.id.slice(0, 8)}.png`, {
        type: 'image/png',
      })
    : null;

  const canNativeShare = cardFile ? canShareFiles([cardFile]) : false;

  const handleShareCard = async () => {
    if (!cardFile) return;
    trackTelemetry('share_card_used');
    const result = await shareFileWithNativeSheet({
      file: cardFile,
      title: transaction.name,
      text: shareSummaryText,
    });
    if (result === 'unsupported') {
      setStatusMsg(
        'Browser ini tidak mendukung berbagi file langsung. Gunakan tombol Unduh PNG atau Salin Teks.',
      );
    }
  };

  const handleShareOriginalPhoto = async () => {
    if (!mainBlob) return;
    const ext = mainBlob.type === 'image/webp' ? 'webp' : 'jpg';
    const rawFile = new File([mainBlob], `foto-${transaction.id.slice(0, 8)}.${ext}`, {
      type: mainBlob.type || 'image/jpeg',
    });
    const res = await shareFileWithNativeSheet({
      file: rawFile,
      title: transaction.name,
      text: shareSummaryText,
    });
    if (res === 'unsupported') {
      downloadBlob(mainBlob, `khazna-foto-${transaction.id.slice(0, 8)}.${ext}`);
      setStatusMsg('Share sheet tidak tersedia untuk file ini, foto asli langsung diunduh.');
    }
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(shareSummaryText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setStatusMsg('Gagal menyalin teks ke clipboard browser.');
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Kartu Bagikan (1080x1920)"
      maxWidthClass="max-w-[540px]"
    >
      <div className="space-y-4">
        {/* Template Picker */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setTemplate('receipt')}
            className={`min-h-[44px] px-3 py-2 text-xs font-head font-bold uppercase border-[2.5px] border-ink rounded-[10px] cursor-pointer ${
              template === 'receipt'
                ? 'bg-primary text-primary-fg shadow-brutal-xs'
                : 'bg-surface text-ink'
            }`}
          >
            Arsip Struk
          </button>
          <button
            type="button"
            onClick={() => setTemplate('poster')}
            className={`min-h-[44px] px-3 py-2 text-xs font-head font-bold uppercase border-[2.5px] border-ink rounded-[10px] cursor-pointer ${
              template === 'poster'
                ? 'bg-primary text-primary-fg shadow-brutal-xs'
                : 'bg-surface text-ink'
            }`}
          >
            Poster Editorial
          </button>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 bg-surface border-2 border-ink rounded-[8px] text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={showPrice}
              onChange={(e) => setShowPrice(e.target.checked)}
              className="w-4 h-4 accent-[#FC5501]"
            />
            <span>Tampilkan Harga</span>
          </label>
          {transaction.note && (
            <label className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 bg-surface border-2 border-ink rounded-[8px] text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={showNote}
                onChange={(e) => setShowNote(e.target.checked)}
                className="w-4 h-4 accent-[#FC5501]"
              />
              <span>Tampilkan Catatan</span>
            </label>
          )}
        </div>

        {/* Preview Frame */}
        <div className="mx-auto w-full max-w-[260px] aspect-[9/16] bg-surface-muted border-[3px] border-ink rounded-[12px] shadow-brutal-md overflow-hidden flex items-center justify-center">
          {rendering ? (
            <span className="text-xs font-bold text-ink-muted px-3 text-center">
              Menyusun kartu 1080x1920...
            </span>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt="Pratinjau Share Card Khazna"
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-xs text-ink-muted">Pratinjau tidak tersedia</span>
          )}
        </div>

        {statusMsg && (
          <p className="p-2.5 bg-warning-bg border-2 border-ink rounded-[8px] text-xs font-medium text-ink">
            {statusMsg}
          </p>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {canNativeShare && (
            <Button
              type="button"
              variant="primary"
              onClick={handleShareCard}
              disabled={!pngBlob || rendering}
              className="sm:col-span-2"
            >
              <ShareNetwork size={18} weight="bold" />
              <span>Bagikan Kartu PNG</span>
            </Button>
          )}

          <Button
            type="button"
            variant={canNativeShare ? 'outline' : 'primary'}
            onClick={() =>
              pngBlob &&
              downloadBlob(pngBlob, `khazna-card-${transaction.id.slice(0, 8)}.png`)
            }
            disabled={!pngBlob || rendering}
          >
            <DownloadSimple size={18} weight="bold" />
            <span>Unduh PNG</span>
          </Button>

          <Button type="button" variant="outline" onClick={handleCopy}>
            {copied ? <Check size={18} weight="bold" /> : <Copy size={18} weight="bold" />}
            <span>{copied ? 'Teks Tersalin' : 'Salin Teks'}</span>
          </Button>

          {mainBlob && (
            <Button
              type="button"
              variant="secondary"
              onClick={handleShareOriginalPhoto}
              className="sm:col-span-2"
            >
              <Image size={18} weight="bold" />
              <span>Bagikan / Unduh Foto Asli</span>
            </Button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
