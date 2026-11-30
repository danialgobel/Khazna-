import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { m } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, X } from '@phosphor-icons/react';
import { Button } from '../ui/Button';
import { usePrefersReducedMotion } from '../../hooks/useReducedMotion';
import { markTourCompleted } from '../../lib/onboardingStorage';

interface TourStep {
  id: string;
  selector: string;
  title: string;
  description: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'summary',
    selector: '[data-tour-id="tour-summary-card"]',
    title: 'Ringkasan Pengeluaran Bulanan',
    description:
      'Pantau total pengeluaran bulan berjalan, jumlah transaksi, dan rata-rata harian secara langsung dari halaman utama.',
  },
  {
    id: 'camera',
    selector: '[data-tour-id="tour-camera-btn"]',
    title: 'Potret & Catat Cepat',
    description:
      'Ketuk tombol kamera ini untuk memotret struk atau barang. Bisa pakai kamera belakang, kamera depan, atau pilih foto dari galeri.',
  },
  {
    id: 'history',
    selector: '[data-tour-id="tour-nav-riwayat"]',
    title: 'Riwayat & Kelola Transaksi',
    description:
      'Cari pengeluaran lama, filter per bulan, bagikan kartu belanja, atau hapus transaksi langsung dari daftar riwayat.',
  },
  {
    id: 'stats',
    selector: '[data-tour-id="tour-nav-statistik"]',
    title: 'Statistik & Khazna Wrapped',
    description:
      'Lihat grafik tren pengeluaran dan buat video rekap Khazna Wrapped siap bagikan ke Instagram Story atau WhatsApp.',
  },
  {
    id: 'settings',
    selector: '[data-tour-id="tour-nav-setelan"]',
    title: 'Setelan & Backup Lokal',
    description:
      'Semua datamu tersimpan lokal di browser. Di Setelan kamu bisa ekspor cadangan data, ganti nama, atau mengulang panduan ini.',
  },
];

interface TargetBox {
  left: number;
  top: number;
  width: number;
  height: number;
  vw: number;
  vh: number;
}

function findVisibleElement(selector: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(selector);
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

interface ProductTourProps {
  open: boolean;
  onFinish: () => void;
}

export function ProductTour({ open, onFinish }: ProductTourProps) {
  const reduced = usePrefersReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const [box, setBox] = useState<TargetBox | null>(null);

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  const completeTour = useCallback(() => {
    markTourCompleted();
    setStepIndex(0);
    onFinish();
  }, [onFinish]);

  const measureTarget = useCallback(() => {
    if (!open) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const el = findVisibleElement(currentStep.selector);

    if (!el) {
      setBox({
        left: Math.round(vw / 2 - 120),
        top: Math.round(vh / 2 - 40),
        width: 240,
        height: 80,
        vw,
        vh,
      });
      return;
    }

    const rect = el.getBoundingClientRect();
    const pad = 6;
    const left = Math.max(4, rect.left - pad);
    const top = Math.max(4, rect.top - pad);
    const right = Math.min(vw - 4, rect.right + pad);
    const bottom = Math.min(vh - 4, rect.bottom + pad);

    setBox({
      left,
      top,
      width: Math.max(32, right - left),
      height: Math.max(32, bottom - top),
      vw,
      vh,
    });
  }, [open, currentStep]);

  useLayoutEffect(() => {
    if (!open) return;
    const el = findVisibleElement(currentStep.selector);
    if (el) {
      const style = window.getComputedStyle(el);
      const isFixedNav = style.position === 'fixed' || Boolean(el.closest('nav, header'));
      if (!isFixedNav) {
        el.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    }

    const raf = requestAnimationFrame(measureTarget);
    const t1 = window.setTimeout(measureTarget, 140);
    const t2 = window.setTimeout(measureTarget, 340);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, currentStep, measureTarget, reduced]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        completeTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex >= TOUR_STEPS.length - 1) {
          completeTour();
        } else {
          setStepIndex((i) => i + 1);
        }
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stepIndex, completeTour]);

  if (!open || !box) return null;

  const right = box.left + box.width;
  const bottom = box.top + box.height;
  const clipPolygon = `polygon(0px 0px, 0px ${box.vh}px, ${box.left}px ${box.vh}px, ${box.left}px ${box.top}px, ${right}px ${box.top}px, ${right}px ${bottom}px, ${box.left}px ${bottom}px, ${box.left}px ${box.vh}px, ${box.vw}px ${box.vh}px, ${box.vw}px 0px)`;

  const tooltipWidth = Math.min(340, box.vw - 24);
  const estimatedTooltipHeight = 235;
  const spaceBelow = box.vh - bottom;
  const spaceAbove = box.top;

  let tooltipTop: number;
  if (spaceBelow >= estimatedTooltipHeight + 16) {
    tooltipTop = bottom + 14;
  } else if (spaceAbove >= estimatedTooltipHeight + 16) {
    tooltipTop = Math.max(12, box.top - estimatedTooltipHeight - 14);
  } else {
    tooltipTop = Math.max(12, Math.round((box.vh - estimatedTooltipHeight) / 2));
  }

  const targetCenterX = box.left + box.width / 2;
  const tooltipLeft = Math.max(
    12,
    Math.min(box.vw - tooltipWidth - 12, targetCenterX - tooltipWidth / 2),
  );

  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[65]"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan interaktif aplikasi Khazna"
    >
      {/* Dimmed + blurred backdrop excluding spotlight cutout */}
      <div
        aria-hidden="true"
        style={{
          clipPath: clipPolygon,
          WebkitClipPath: clipPolygon,
          transition: reduced
            ? 'none'
            : 'clip-path 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="fixed inset-0 bg-ink/60 backdrop-blur-[3px]"
      />

      {/* Animated spotlight ring around focused UI element */}
      <m.div
        aria-hidden="true"
        initial={false}
        animate={{
          x: box.left,
          y: box.top,
          width: box.width,
          height: box.height,
        }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: 'spring', stiffness: 360, damping: 32 }
        }
        style={{ left: 0, top: 0 }}
        className="fixed rounded-[14px] border-[3px] border-primary pointer-events-none"
      />

      {/* Floating explanation card */}
      <m.div
        key={currentStep.id}
        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{
          width: tooltipWidth,
          left: tooltipLeft,
          top: tooltipTop,
        }}
        className="fixed z-10 brutal-card bg-surface p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 text-[11px] font-black uppercase tracking-wider bg-primary text-primary-fg border-2 border-ink rounded-full">
            {stepIndex + 1} dari {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={completeTour}
            aria-label="Lewati panduan aplikasi"
            className="min-h-[44px] px-2.5 inline-flex items-center gap-1 text-xs font-bold text-ink-muted hover:text-ink rounded-[8px] cursor-pointer"
          >
            <span>Lewati</span>
            <X size={15} weight="bold" />
          </button>
        </div>

        <div>
          <h3 className="font-head font-black text-base text-ink leading-snug">
            {currentStep.title}
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            disabled={stepIndex === 0}
          >
            <ArrowLeft size={15} weight="bold" />
            <span>Kembali</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              if (isLast) {
                completeTour();
              } else {
                setStepIndex((i) => i + 1);
              }
            }}
          >
            <span>{isLast ? 'Selesai' : 'Lanjut'}</span>
            {isLast ? (
              <Check size={15} weight="bold" />
            ) : (
              <ArrowRight size={15} weight="bold" />
            )}
          </Button>
        </div>
      </m.div>
    </div>
  );
}
