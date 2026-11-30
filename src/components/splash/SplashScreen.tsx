import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import logoUrl from '../../assets/khazna-logo.png';
import { usePrefersReducedMotion } from '../../hooks/useReducedMotion';
import { markSplashShown } from '../../lib/onboardingStorage';

interface SplashScreenProps {
  onDone: () => void;
}

export function SplashScreen({ onDone }: SplashScreenProps) {
  const reduced = usePrefersReducedMotion();
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    markSplashShown();
    if (reduced) {
      onDone();
      return;
    }

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2500);

    const finishTimer = window.setTimeout(() => {
      onDone();
    }, 2900);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [reduced, onDone]);

  const handleSkip = () => {
    markSplashShown();
    if (reduced) {
      onDone();
      return;
    }
    setExiting(true);
    window.setTimeout(onDone, 280);
  };

  if (reduced) return null;

  return (
    <m.div
      role="status"
      aria-label="Membuka Khazna"
      initial={{ opacity: 1 }}
      animate={exiting ? { opacity: 0, scale: 1.04 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 bg-background text-ink overflow-hidden select-none"
    >
      {/* Kinetic geometric diagonal curtains */}
      <m.div
        aria-hidden="true"
        initial={{ x: '-110%', skewX: -12 }}
        animate={{ x: ['-110%', '0%', '115%'] }}
        transition={{ duration: 1.15, times: [0, 0.42, 1], ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-y-0 left-0 w-full bg-primary/20"
      />
      <m.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: 'left center' }}
        className="pointer-events-none absolute top-14 inset-x-8 h-[3px] bg-ink/15"
      />
      <m.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.7, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: 'right center' }}
        className="pointer-events-none absolute bottom-14 inset-x-8 h-[3px] bg-ink/15"
      />

      {/* Corner floating kinetic shapes */}
      <m.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85, rotate: -14 }}
        animate={{ opacity: 1, scale: 1, rotate: 6 }}
        transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full border-[3px] border-ink/20 bg-primary/15"
      />
      <m.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85, rotate: 14 }}
        animate={{ opacity: 1, scale: 1, rotate: -6 }}
        transition={{ duration: 0.9, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute -bottom-16 -left-16 w-56 h-56 rounded-full border-[3px] border-ink/20 bg-secondary/15"
      />

      <div className="relative flex flex-col items-center text-center max-w-[340px]">
        {/* Multi-ring orbiting emblem + Khazna logo */}
        <div className="relative flex items-center justify-center mb-7">
          <m.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.82, rotate: 0 }}
            animate={{ opacity: 1, scale: 1, rotate: 110 }}
            transition={{ duration: 2.3, ease: [0.22, 1, 0.36, 1] }}
            className="absolute w-36 h-36 rounded-full border-[3px] border-dashed border-primary/75"
          />
          <m.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.86, rotate: 0 }}
            animate={{ opacity: 0.8, scale: 1.06, rotate: -70 }}
            transition={{ duration: 2.1, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="absolute w-44 h-44 rounded-full border-2 border-ink/15"
          />

          <m.div
            initial={{ opacity: 0, scale: 0.72, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20, delay: 0.18 }}
            className="relative w-24 h-24 rounded-full border-[3.5px] border-ink bg-surface shadow-brutal-md overflow-hidden"
          >
            <img
              src={logoUrl}
              alt="Logo Khazna"
              className="w-full h-full object-cover"
            />
          </m.div>
        </div>

        {/* Staggered kinetic wordmark */}
        <div className="overflow-hidden">
          <m.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-baseline justify-center gap-2.5"
          >
            <span className="font-head font-black text-3xl sm:text-4xl tracking-tight text-ink">
              KHAZNA
            </span>
            <span className="font-head font-bold text-2xl sm:text-3xl text-primary" aria-hidden="true">
              خزنة
            </span>
          </m.div>
        </div>

        {/* Welcome badge pop */}
        <m.div
          initial={{ opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.7 }}
          className="mt-3.5 px-5 py-1.5 bg-primary text-primary-fg border-[2.5px] border-ink rounded-full shadow-brutal-xs"
        >
          <span className="font-head font-black text-xs sm:text-sm uppercase tracking-wider">
            Selamat Datang
          </span>
        </m.div>

        <m.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.95, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 text-xs font-semibold text-ink-muted"
        >
          Catatan pengeluaran foto · 100% lokal di perangkatmu
        </m.p>

        {/* Smooth GPU progress bar */}
        <div
          aria-hidden="true"
          className="mt-6 w-48 h-2.5 bg-surface border-2 border-ink rounded-full overflow-hidden"
        >
          <m.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 2.2, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="w-full h-full bg-primary"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleSkip}
        className="mt-8 min-h-[44px] min-w-[44px] px-4 py-2 rounded-[10px] text-xs font-bold text-ink-muted hover:text-ink hover:bg-surface border-2 border-transparent hover:border-ink transition-colors cursor-pointer"
      >
        Lewati
      </button>
    </m.div>
  );
}
