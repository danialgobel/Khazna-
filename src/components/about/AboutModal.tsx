import { ShieldCheck, Sparkle } from '@phosphor-icons/react';
import { ModalDialog } from '../ui/ModalDialog';
import { Button } from '../ui/Button';
import { Badge, Card } from '../ui/Card';
import logoUrl from '../../assets/khazna-logo.png';
import antigravityLogoUrl from '../../assets/antigravity-logo.svg';
import { APP_VERSION } from '../../lib/appVersion';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

const TECH_STACK = [
  'React 19',
  'TypeScript',
  'Vite PWA',
  'Tailwind CSS',
  'Dexie (IndexedDB)',
  'Motion',
  'WebCodecs + Canvas 2D',
] as const;

export function AboutModal({ open, onClose }: AboutModalProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Tentang Khazna"
      maxWidthClass="max-w-[460px]"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 p-3.5 bg-surface border-[2.5px] border-ink rounded-[12px] shadow-brutal-xs">
          <img
            src={logoUrl}
            alt="Logo Khazna"
            className="w-14 h-14 rounded-full border-[2.5px] border-ink shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h3 className="font-head font-black text-lg tracking-tight text-ink">
                KHAZNA
              </h3>
              <span className="font-bold text-base text-primary" aria-hidden="true">
                خزنة
              </span>
            </div>
            <p className="text-xs font-semibold text-ink-muted">
              Catatan pengeluaran harian berbasis foto
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Badge variant="primary">Offline-First PWA</Badge>
              <Badge variant="default">v{APP_VERSION}</Badge>
            </div>
          </div>
        </div>

        <Card className="p-3.5 bg-surface space-y-2">
          <p className="text-xs sm:text-sm text-ink leading-relaxed">
            Khazna membantu kamu mencatat pengeluaran cukup dengan memotret barang atau struk, lalu merangkum kebiasaan belanjamu lewat grafik harian, Share Card, dan video rekap Khazna Wrapped.
          </p>
          <div className="flex items-start gap-2 p-2.5 bg-success-bg border-2 border-ink rounded-[8px]">
            <ShieldCheck size={18} weight="bold" className="text-success shrink-0 mt-0.5" />
            <p className="text-xs font-bold text-ink leading-snug">
              Semua foto dan data transaksi disimpan 100% lokal di perangkatmu (IndexedDB) tanpa server, tanpa akun, dan tanpa pelacakan.
            </p>
          </div>
        </Card>

        <Card className="p-3.5 bg-surface space-y-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Developer
            </p>
            <p className="mt-0.5 font-head font-black text-base text-ink">
              Daniel Gobel
            </p>
          </div>

          <div className="flex items-center gap-3 p-2.5 bg-surface-muted border-2 border-ink rounded-[10px]">
            <img
              src={antigravityLogoUrl}
              alt="Logo Google Antigravity"
              className="w-8 h-8 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-black text-ink">
                Dibangun dengan Google Antigravity
              </p>
              <p className="text-[11px] font-medium text-ink-muted">
                Desain lokal-pertama dengan aksen Neo-Brutalism
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkle size={14} weight="bold" className="text-primary" />
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Teknologi Utama
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="px-2 py-1 text-[11px] font-bold bg-surface border-[1.5px] border-ink rounded-[6px]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </Card>

        <Button type="button" variant="primary" className="w-full" onClick={onClose}>
          Tutup
        </Button>
      </div>
    </ModalDialog>
  );
}
