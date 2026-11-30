import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import {
  Camera,
  ChartBar,
  ClockCounterClockwise,
  GearSix,
  House,
  Info,
} from '@phosphor-icons/react';
import logoUrl from '../../assets/khazna-logo.png';
import { BottomNav } from './BottomNav';
import { PageTransition } from './PageTransition';
import { AboutModal } from '../about/AboutModal';
import { cn } from '../../lib/utils';

interface AppShellProps {
  children: ReactNode;
  onOpenCamera: () => void;
}

const DESKTOP_LINKS = [
  { to: '/', label: 'Beranda', icon: House, tourId: 'tour-nav-beranda' },
  { to: '/riwayat', label: 'Riwayat', icon: ClockCounterClockwise, tourId: 'tour-nav-riwayat' },
  { to: '/statistik', label: 'Statistik', icon: ChartBar, tourId: 'tour-nav-statistik' },
  { to: '/pengaturan', label: 'Setelan', icon: GearSix, tourId: 'tour-nav-setelan' },
] as const;

export function AppShell({ children, onOpenCamera }: AppShellProps) {
  const { pathname } = useLocation();
  const [aboutOpen, setAboutOpen] = useState(false);
  const currentOrder =
    pathname === '/'
      ? 0
      : pathname.startsWith('/riwayat') || pathname.startsWith('/transaksi/')
        ? 1
        : pathname.startsWith('/statistik')
          ? 2
          : 3;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-ink">
      {/* Compact top bar on mobile, full horizontal nav on tablet/desktop */}
      <header className="sticky top-0 z-30 bg-surface border-b-[2.5px] border-ink pt-[env(safe-area-inset-top)]">
        <div className="max-w-[900px] mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" state={{ fromOrder: currentOrder }} className="flex items-center gap-2.5 min-w-0">
            <img
              src={logoUrl}
              alt="Logo Khazna"
              className="w-11 h-11 rounded-full border-2 border-ink shrink-0"
            />
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-head font-black text-base sm:text-lg tracking-tight truncate">
                KHAZNA
              </span>
              <span className="text-sm sm:text-base font-bold text-primary shrink-0" aria-hidden="true">
                خزنة
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-1.5">
            {DESKTOP_LINKS.map((item) => {
              const active =
                item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  data-tour-id={item.tourId}
                  state={{ fromOrder: currentOrder }}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-[8px] border-2 text-xs font-bold transition-colors',
                    active
                      ? 'bg-primary text-primary-fg border-ink shadow-brutal-xs'
                      : 'bg-transparent text-ink border-transparent hover:bg-surface-muted',
                  )}
                >
                  <Icon size={17} weight={active ? 'fill' : 'bold'} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              aria-label="Tentang Khazna"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-[8px] border-2 border-transparent text-xs font-bold text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <Info size={17} weight="bold" />
              <span>About</span>
            </button>
            <button
              type="button"
              data-tour-id="tour-camera-btn"
              onClick={onOpenCamera}
              className="ml-1 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 bg-secondary text-secondary-fg font-head text-xs font-bold uppercase brutal-btn cursor-pointer"
            >
              <Camera size={17} weight="bold" />
              <span>Catat Foto</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            aria-label="Tentang aplikasi Khazna"
            className="md:hidden inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] px-3 py-1.5 text-xs font-bold bg-surface-muted text-ink border-2 border-ink rounded-[10px] shadow-brutal-xs cursor-pointer"
          >
            <Info size={17} weight="bold" />
            <span>About</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[900px] mx-auto px-3.5 sm:px-6 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10">
        <PageTransition>{children}</PageTransition>
      </main>

      <BottomNav onOpenCamera={onOpenCamera} />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
