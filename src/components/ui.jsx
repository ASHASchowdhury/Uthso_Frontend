import clsx from 'clsx';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react';
import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { initials } from '../lib/format';

/* ---------- Button ---------- */
const variants = {
  primary: 'bg-teal text-white hover:bg-teal-dark shadow-[inset_0_-1px_0_rgba(0,0,0,.15)]',
  secondary: 'bg-card text-ink border border-line-strong hover:border-ink-faint hover:bg-sunk',
  critical: 'bg-brick text-white hover:bg-[#82291c]',
  text: 'text-teal hover:bg-teal-soft',
  quiet: 'text-ink-2 hover:bg-sunk',
};
export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading, icon: Icon, children, className, to, ...rest },
  ref
) {
  const cls = clsx(
    'relative inline-flex select-none items-center justify-center gap-2 rounded font-semibold transition-[background,border,transform,box-shadow] duration-150 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55',
    size === 'lg' ? 'min-h-[52px] px-5 text-lg' : size === 'sm' ? 'min-h-[36px] px-3 text-sm' : 'min-h-[44px] px-4 text-md',
    variants[variant],
    className
  );
  const inner = (
    <>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
      ) : Icon ? (
        <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      ) : null}
      {children}
    </>
  );
  if (to)
    return (
      <Link ref={ref} to={to} className={cls} {...rest}>
        {inner}
      </Link>
    );
  return (
    <button ref={ref} className={cls} disabled={loading || rest.disabled} aria-busy={loading || undefined} {...rest}>
      {inner}
    </button>
  );
});

/* ---------- Tag ---------- */
const tones = {
  teal: 'bg-teal-tint text-teal-dark',
  ochre: 'bg-ochre-tint text-ochre',
  moss: 'bg-moss-tint text-moss-dark',
  gold: 'bg-gold-tint text-gold',
  brick: 'bg-brick-tint text-brick',
  slate: 'bg-slate-tint text-slate',
  neutral: 'bg-sunk text-ink-2 border border-line',
};
export function Tag({ tone = 'neutral', children, className, icon: Icon }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-tag px-2 py-0.5 text-sm font-semibold', tones[tone], className)}>
      {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
      {children}
    </span>
  );
}

const statusMap = {
  BOOKED: ['slate', 'Booked'],
  CHECKED_IN: ['teal', 'Checked in'],
  SEEN: ['moss', 'Seen'],
  DNA: ['gold', 'Did not attend'],
  SCHEDULED: ['slate', 'Booked'],
  RESCHEDULED: ['gold', 'Moved'],
  COMPLETED: ['moss', 'Seen'],
  CANCELLED: ['neutral', 'Cancelled'],
  ACTIVE: ['moss', 'Active'],
  INACTIVE: ['neutral', 'Inactive'],
  CRITICAL: ['brick', 'Critical'],
};
export function StatusTag({ status }) {
  const [tone, label] = statusMap[status] || ['neutral', status || 'Unknown'];
  return <Tag tone={tone}>{label}</Tag>;
}

/** Backend tones (brick, gold, moss, teal, slate) map straight onto Tag tones. */
export const toneOf = (t) => (tones[t] ? t : 'neutral');

/* ---------- Card ---------- */
export function Card({ title, actions, children, className, bodyClass = 'p-5', as: As = 'section', ...rest }) {
  return (
    <As className={clsx('rounded border border-line bg-card shadow-card', className)} {...rest}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-3 sm:px-5 sm:py-3.5">
          {typeof title === 'string' ? <h2 className="text-lg font-semibold">{title}</h2> : title}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </As>
  );
}

/* ---------- Field ---------- */
export function Field({ label, hint, error, required, id, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} id={`${id}-text`} className="label">
          {label}
          {required && (
            <span className="ml-0.5 text-brick" aria-hidden="true">
              *
            </span>
          )}
          {required && <span className="sr-only"> (required)</span>}
        </label>
      )}
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          id={`${id}-error`}
          className="mt-1 flex items-center gap-1 text-sm font-medium text-brick"
          role="alert"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          {error}
        </motion.p>
      )}
    </div>
  );
}

/* ---------- Avatar ---------- */
const avatarTones = ['bg-teal-tint text-teal-dark', 'bg-ochre-tint text-ochre', 'bg-moss-tint text-moss-dark', 'bg-slate-tint text-slate', 'bg-gold-tint text-gold'];
export function Avatar({ name = '', size = 40, className }) {
  const tone = avatarTones[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % avatarTones.length];
  return (
    <span
      className={clsx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', tone, className)}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/* ---------- States ---------- */
export function Skeleton({ className }) {
  return <div className={clsx('skeleton', className)} aria-hidden="true" />;
}
export function SkeletonRows({ rows = 4 }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center px-6 py-10 text-center">
      {Icon && (
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-icon bg-sunk text-ink-faint">
          <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
        </span>
      )}
      <p className="font-semibold text-ink-2">{title}</p>
      {children && <p className="mt-1 max-w-sm text-md text-ink-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export function ErrorState({ error, onRetry, what = 'this' }) {
  return (
    <div className="flex flex-col items-center rounded border border-dashed border-brick/30 bg-brick-tint/40 px-6 py-8 text-center" role="alert">
      <AlertCircle className="mb-2 h-6 w-6 text-brick" strokeWidth={1.75} aria-hidden="true" />
      <p className="font-semibold text-ink">Couldn't load {what}.</p>
      <p className="mt-1 text-md text-ink-muted">{error?.message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
      {error?.requestId && <p className="mt-3 font-mono text-xs text-ink-faint">Request {error.requestId.slice(0, 8)}</p>}
    </div>
  );
}

/** Renders the right state for a TanStack query. */
export function QueryState({ query, what, skeleton, empty, children }) {
  if (query.isPending) return skeleton ?? <SkeletonRows />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} what={what} />;
  const data = query.data;
  if (empty && (!data || (Array.isArray(data) && data.length === 0))) return empty;
  return children(data);
}

/* ---------- Tabs (underline, animated indicator) ---------- */
export function Tabs({ items, value, onChange, id = 'tabs' }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none]">
      {items.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={clsx(
              'relative min-h-[44px] whitespace-nowrap px-3.5 text-md font-semibold transition-colors',
              active ? 'text-teal-dark' : 'text-ink-muted hover:text-ink'
            )}
          >
            <span className="flex items-center gap-2">
              {t.label}
              {t.count != null && (
                <span className={clsx('rounded-full px-1.5 text-xs num', active ? 'bg-teal-tint text-teal-dark' : 'bg-sunk text-ink-muted')}>{t.count}</span>
              )}
            </span>
            {active && <motion.span layoutId={`${id}-ink`} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-teal" />}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ eyebrow, title, sub, actions }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-sm font-semibold uppercase tracking-[.08em] text-ink-faint">{eyebrow}</p>}
        <h1>{title}</h1>
        {sub && <p className="mt-1 text-ink-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
