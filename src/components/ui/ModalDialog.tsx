import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { X } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidthClass?: string;
  fullScreenMobile?: boolean;
}

export function ModalDialog({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-[500px]',
  fullScreenMobile = false,
}: ModalDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/60"
          />

          <m.div
            initial={{ opacity: 0, y: 36 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { type: 'spring', stiffness: 420, damping: 34 },
            }}
            exit={{
              opacity: 0,
              y: 16,
              transition: { duration: 0.12, ease: 'easeIn' },
            }}
            className={cn(
              'relative z-10 w-full bg-background border-[3px] border-ink shadow-brutal-lg flex flex-col overflow-hidden',
              fullScreenMobile
                ? 'h-[100dvh] sm:h-auto sm:max-h-[92dvh] rounded-none sm:rounded-[16px]'
                : 'max-h-[92dvh] rounded-t-[16px] sm:rounded-[16px]',
              maxWidthClass,
            )}
          >
            <div
              className={cn(
                'flex items-center justify-between gap-3 px-4 pb-3.5 bg-surface border-b-[2.5px] border-ink shrink-0',
                fullScreenMobile
                  ? 'pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-3.5'
                  : 'pt-3.5',
              )}
            >
              <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-ink truncate">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[8px] border-2 border-ink bg-surface-muted text-ink hover:bg-primary cursor-pointer"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
