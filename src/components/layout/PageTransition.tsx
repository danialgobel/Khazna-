import type { ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useLocation } from 'react-router';

function getOrder(path: string): number {
  if (path === '/') return 0;
  if (path.startsWith('/riwayat') || path.startsWith('/transaksi/')) return 1;
  if (path.startsWith('/statistik')) return 2;
  if (path.startsWith('/pengaturan')) return 3;
  return 0;
}

export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const state = location.state as { fromOrder?: number } | null;
  const currentOrder = getOrder(location.pathname);
  const fromOrder = state?.fromOrder ?? currentOrder;
  const direction = currentOrder >= fromOrder ? 1 : -1;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={location.pathname}
        initial={{ opacity: 0, x: direction * 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: direction * -16 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}
