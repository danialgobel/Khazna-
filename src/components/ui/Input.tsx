// Adapted from RetroUI Input pattern (MIT License, Copyright (c) 2024 Arif Hossain)
import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export function Input({
  className,
  invalid,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        'w-full min-h-[46px] px-3.5 py-2.5 bg-surface text-ink border-[2.5px] border-ink rounded-[10px] shadow-brutal-xs font-sans text-base placeholder:text-ink-muted/70 transition-shadow focus:shadow-brutal-md focus:outline-none',
        invalid && 'border-danger text-danger',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full px-3.5 py-2.5 bg-surface text-ink border-[2.5px] border-ink rounded-[10px] shadow-brutal-xs font-sans text-base placeholder:text-ink-muted/70 transition-shadow focus:shadow-brutal-md focus:outline-none resize-none',
        className,
      )}
      {...props}
    />
  );
}
