// Adapted from RetroUI Button pattern (MIT License, Copyright (c) 2024 Arif Hossain)
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover brutal-btn',
  secondary: 'bg-secondary text-secondary-fg hover:bg-ink/90 brutal-btn',
  outline: 'bg-surface text-ink hover:bg-surface-muted brutal-btn',
  danger: 'bg-danger text-white hover:bg-danger/90 brutal-btn',
  ghost: 'bg-transparent text-ink hover:bg-surface-muted border-2 border-transparent rounded-[10px]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 py-2 text-xs font-bold tracking-wide',
  md: 'min-h-[44px] px-4 py-2.5 text-sm font-bold',
  lg: 'min-h-[52px] px-5 py-3 text-sm font-black tracking-wide',
  icon: 'min-h-[44px] min-w-[44px] p-2.5 inline-flex items-center justify-center',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-head uppercase select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
