import { Link, useLocation } from 'react-router';
import { m } from 'motion/react';
import {
  Camera,
  ChartBar,
  ClockCounterClockwise,
  GearSix,
  House,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

interface BottomNavProps {
  onOpenCamera: () => void;
}

const LEFT_TABS = [
  { to: '/', label: 'Beranda', icon: House, tourId: 'tour-nav-beranda' },
  { to: '/riwayat', label: 'Riwayat', icon: ClockCounterClockwise, tourId: 'tour-nav-riwayat' },
] as const;

const RIGHT_TABS = [
  { to: '/statistik', label: 'Statistik', icon: ChartBar, tourId: 'tour-nav-statistik' },
  { to: '/pengaturan', label: 'Setelan', icon: GearSix, tourId: 'tour-nav-setelan' },
] as const;

export function BottomNav({ onOpenCamera }: BottomNavProps) {
  const { pathname } = useLocation();
  const currentOrder =
    pathname === '/'
      ? 0
      : pathname.startsWith('/riwayat') || pathname.startsWith('/transaksi/')
        ? 1
        : pathname.startsWith('/statistik')
          ? 2
          : 3;

  const renderTab = (tab: { to: string; label: string; icon: typeof House; tourId: string }) => {
    const active =
      tab.to === '/' ? pathname === '/' : pathname.startsWith(tab.to);
    const Icon = tab.icon;

    return (
      <Link
        key={tab.to}
        to={tab.to}
        data-tour-id={tab.tourId}
        state={{ fromOrder: currentOrder }}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative flex flex-col items-center justify-center min-h-[48px] min-w-[48px] px-1.5 py-1 rounded-[10px] text-[11px] font-bold transition-colors select-none',
          active ? 'text-ink' : 'text-ink-muted hover:text-ink',
        )}
      >
        {active && (
          <m.span
            layoutId="khazna-nav-pill"
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            className="absolute inset-0 bg-primary/25 border-2 border-ink rounded-[10px] -z-10"
          />
        )}
        <Icon size={22} weight={active ? 'fill' : 'bold'} aria-hidden="true" />
        <span className="mt-0.5 leading-none truncate max-w-[60px]">{tab.label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 inset-x-0 z-40 bg-surface border-t-[3px] border-ink pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="max-w-[540px] mx-auto grid grid-cols-5 items-center gap-1 px-2 py-1.5">
        {LEFT_TABS.map(renderTab)}

        <div className="flex justify-center -mt-6">
          <m.button
            type="button"
            data-tour-id="tour-camera-btn"
            onClick={onOpenCamera}
            aria-label="Ambil foto pengeluaran baru"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92, y: 3 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            className="w-[62px] h-[62px] rounded-full bg-primary text-primary-fg border-[3px] border-ink shadow-brutal-md flex items-center justify-center cursor-pointer"
          >
            <Camera size={28} weight="bold" aria-hidden="true" />
          </m.button>
        </div>

        {RIGHT_TABS.map(renderTab)}
      </div>
    </nav>
  );
}
