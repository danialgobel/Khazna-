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
    }, 1850);

    const finishTimer = window.setTimeout(() => {
      onDone();
    }, 2230);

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
      animate={exiting ? { opacity: 0, scale: 1.03 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 bg-background text-ink overflow-hidden select-none"
    >
      {/* Subtle geometric Neo-Brutalism corner blocks */}
      <m.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full border-[3px] border-ink/15 bg-primary/15"
      />
      <m.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.9, rotate: 6 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute -bottom-14 -left-14 w-52 h-52 rounded-full border-[3px] border-ink/15 bg-secondary/20"
      />

      <div className="relative flex flex-col items-center text-center max-w-[320px]">
        {/* Animated geometric halo + Khazna logo */}
        <div className="relative flex items-center justify-center mb-6">
          <m.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.84, rotate: -18 }}
            animate={{ opacity: 1, scale: 1, rotate: 12 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="absolute w-32 h-32 rounded-full border-[3px] border-dashed border-primary/70"
          />

          <m.div
            initial={{ opacity: 0, scale: 0.78, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            className="relative w-24 h-24 rounded-full border-[3.5px] border-ink bg-surface shadow-brutal-md overflow-hidden"
          >
            <img
              src={logoUrl}
              alt="Logo Khazna"
              className="w-full h-full object-cover"
            />
          </m.div>
        </div>

        {/* Wordmark + Arabic script */}
        <m.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-baseline gap-2.5"
        >
          <span className="font-head font-black text-3xl tracking-tight text-ink">
            KHAZNA
          </span>
          <span className="font-head font-bold text-2xl text-primary" aria-hidden="true">
            خزنة
          </span>
        </m.div>

        {/* Welcome badge */}
        <m.div
          initial={{ opacity: 0, y: 12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 px-4 py-1.5 bg-primary text-primary-fg border-[2.5px] border-ink rounded-full shadow-brutal-xs"
        >
          <span className="font-head font-black text-xs sm:text-sm uppercase tracking-wider">
            Selamat Datang
          </span>
        </m.div>

        <m.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.52 }}
          className="mt-3 text-xs font-semibold text-ink-muted"
        >
          Catatan pengeluaran foto · 100% lokal di perangkatmu
        </m.p>

        {/* Smooth GPU progress bar using scaleX only */}
        <div
          aria-hidden="true"
          className="mt-6 w-44 h-2 bg-surface border-2 border-ink rounded-full overflow-hidden"
        >
          <m.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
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
