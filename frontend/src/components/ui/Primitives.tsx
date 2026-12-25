import React from 'react';
import { motion } from 'framer-motion';
import { Loader2, X } from 'lucide-react';
import { cn } from '../../utils/format';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'highlight';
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
      'bg-[#315fe8] text-white font-semibold hover:bg-[#254cd1] shadow-sm focus-visible:ring-[#ffd84d]',
    highlight:
      'bg-[#ffd84d] text-[#10182b] font-semibold hover:bg-[#f5c524] shadow-sm focus-visible:ring-[#315fe8]',
    secondary:
      'bg-[#10182b] text-white hover:bg-[#172b59] dark:bg-[#ffd84d] dark:text-[#10182b] dark:hover:bg-[#f5c524] font-semibold',
    outline:
      'border border-[var(--kos-border)] bg-[var(--kos-surface)] text-[var(--kos-text)] hover:border-[#315fe8] hover:bg-[#eef3ff]/60 dark:hover:bg-[#172b59]/40',
    ghost:
      'text-[var(--kos-muted)] hover:text-[#315fe8] dark:hover:text-[#ffd84d] hover:bg-[#eef3ff]/60 dark:hover:bg-[#222838]',
    danger:
      'bg-[#e11d48] text-white font-semibold hover:bg-[#be123c] focus-visible:ring-[#e11d48]/50 shadow-sm',
  };

  const sizes = {
    sm: 'h-8 px-3.5 text-xs rounded-full gap-1.5',
    md: 'h-10 px-5 text-sm rounded-full gap-2',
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
        'rounded-2xl border border-[var(--kos-border)] border-t-2 border-t-[#315fe8] bg-[var(--kos-surface)] shadow-soft dark:shadow-soft-dark hover:border-[#315fe8]/45 transition-all duration-200',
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
  variant?: 'neutral' | 'brand' | 'yellow' | 'success' | 'warning' | 'danger';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    neutral:
      'bg-[var(--kos-surface-muted)] text-[var(--kos-muted)] border border-[var(--kos-border)]',
    brand:
      'bg-[#eef3ff] text-[#172b59] border border-[#315fe8]/25 dark:bg-[#172b59]/80 dark:text-[#dce6ff] dark:border-[#4f7cff]/40 font-semibold',
    yellow: 'bg-[#ffd84d] text-[#10182b] font-semibold',
    success:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20',
    warning: 'bg-[#fff2b8] text-[#10182b] border border-[#ffd84d] font-semibold',
    danger: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/20',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-tight',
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
      'w-full h-10 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface)] px-3.5 text-sm text-[var(--kos-text)] placeholder:text-[var(--kos-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[#315fe8]/30 focus:border-[#315fe8] transition-colors',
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
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 rounded-3xl border border-dashed border-[#315fe8]/30 bg-[#eef3ff]/40 dark:bg-[#172b59]/20">
      <div className="h-12 w-12 rounded-2xl bg-[#315fe8] text-white flex items-center justify-center mb-3.5 shadow-sm ring-4 ring-[#ffd84d]/50">
        {icon}
      </div>
      <h3 className="font-display text-lg font-bold text-[var(--kos-text)]">{title}</h3>
      <p className="text-xs text-[var(--kos-muted)] mt-1.5 max-w-sm leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-2xl bg-[#dce2f0]/75 dark:bg-[#222838]',
        className
      )}
    />
  );
}

export interface PageHeaderStat {
  label: string;
  value: string | number;
  highlight?: boolean;
}

export function PageHeader({
  title,
  stats,
  actions,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  stats?: PageHeaderStat[];
  actions?: React.ReactNode;
}) {
  const words = title.trim().split(/\s+/);
  const lastWord = words.pop() || title;
  const leading = words.join(' ');

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10182b] via-[#172b59] to-[#2647ab] text-white p-6 sm:p-8 mb-6 shadow-soft border border-[#315fe8]/30">
      <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#ffd84d]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-[#315fe8]/35 blur-3xl" />

      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.22]">
          {leading ? `${leading} ` : ''}
          <span className="kos-highlight">{lastWord}</span>
        </h1>

        {(stats?.length || actions) && (
          <div className="flex flex-wrap items-center gap-3">
            {stats && stats.length > 0 && (
              <div className="flex flex-wrap gap-2.5 text-center">
                {stats.map((s) => (
                  <div
                    key={s.label}
                    className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-4 py-2.5 min-w-[74px]"
                  >
                    <div
                      className={`font-mono text-lg font-bold tabular-nums ${
                        s.highlight ? 'text-[#ffd84d]' : 'text-white'
                      }`}
                    >
                      {s.value}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#cbd5e1]">
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
          </div>
        )}
      </div>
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#10182b]/65 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className={cn(
          'w-full rounded-3xl border border-[var(--kos-border)] bg-[var(--kos-surface)] shadow-2xl overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--kos-border)] bg-[#eef3ff]/50 dark:bg-[#172b59]/35">
          <h2 className="font-display text-lg font-bold tracking-tight text-[var(--kos-text)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-[var(--kos-muted)] hover:text-[#10182b] hover:bg-[#ffd84d] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </motion.div>
    </motion.div>
  );
}
