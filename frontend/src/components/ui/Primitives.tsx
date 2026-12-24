import React from 'react';
import { Loader2, X } from 'lucide-react';
import { cn } from '../../utils/format';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-[#d9ff43] text-[#0a0a0a] font-semibold hover:bg-[#c8f528] shadow-sm focus-visible:ring-[#d9ff43]',
    secondary:
      'bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700',
    outline:
      'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#121214] text-neutral-900 dark:text-neutral-100 hover:border-neutral-900 dark:hover:border-[#d9ff43]',
    ghost:
      'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80',
    danger:
      'bg-[#ff5722] text-white font-semibold hover:bg-[#e64210] focus-visible:ring-[#ff5722] shadow-sm',
  };

  const sizes = {
    sm: 'h-8 px-3.5 text-xs rounded-full gap-1.5',
    md: 'h-9 px-4 text-sm rounded-full gap-2',
    lg: 'h-11 px-6 text-sm rounded-full gap-2',
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98]',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--kos-border)] bg-[var(--kos-surface)] shadow-soft dark:shadow-soft-dark transition-colors duration-150',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    neutral: 'bg-neutral-200/80 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200',
    brand: 'bg-[#d9ff43] text-[#0a0a0a] font-semibold',
    success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    warning: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    danger: 'bg-[#ff5722]/15 text-[#ff5722] dark:text-[#ff784e]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full h-9 rounded-xl border border-[var(--kos-border)] bg-white dark:bg-[#050505] px-3 text-sm text-[var(--kos-text)] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#d9ff43]/60 focus:border-[#d9ff43] transition-colors',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[var(--kos-border)] bg-[var(--kos-surface)]/60">
      <div className="h-12 w-12 rounded-2xl bg-[#d9ff43] text-[#0a0a0a] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-[var(--kos-text)]">{title}</h3>
      <p className="text-xs text-[var(--kos-muted)] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-2xl bg-neutral-200/80 dark:bg-neutral-800/80',
        className
      )}
    />
  );
}

export function PageHeader({
  title,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--kos-text)] uppercase">
        {title}
      </h1>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div
        className={cn(
          'w-full rounded-2xl border border-[var(--kos-border)] bg-[var(--kos-surface)] shadow-2xl overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--kos-border)]">
          <h2 className="text-base font-bold tracking-tight text-[var(--kos-text)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-neutral-400 hover:text-[var(--kos-text)] hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
