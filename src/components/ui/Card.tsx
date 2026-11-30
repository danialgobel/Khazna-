// Adapted from RetroUI Card & Badge patterns (MIT License, Copyright (c) 2024 Arif Hossain)
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

export function Card({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={cn('brutal-card', className)} {...props}>
      {children}
    </div>
  );
}

export function Badge({
  variant = 'default',
  className,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  variant?: 'default' | 'primary' | 'dark' | 'success' | 'danger' | 'warning';
  children: ReactNode;
}) {
  const styles = {
    default: 'bg-surface-muted text-ink border-ink',
    primary: 'bg-primary text-primary-fg border-ink',
    dark: 'bg-secondary text-secondary-fg border-ink',
    success: 'bg-success-bg text-success border-success',
    danger: 'bg-danger-bg text-danger border-danger',
    warning: 'bg-warning-bg text-warning border-warning',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold border-2 rounded-[6px]',
        styles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
