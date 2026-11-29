import type { ButtonHTMLAttributes, ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  type LucideIcon,
} from 'lucide-react'
import { cx } from '../../lib/cx'

/* ------------------------------------------------------------------ Button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
type ButtonSize = 'sm' | 'md'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-500 text-white border border-brand-500 hover:bg-brand-600 hover:border-brand-600 active:bg-brand-700',
  secondary:
    'bg-surface text-ink-800 border border-line-strong hover:bg-canvas hover:border-ink-300 active:bg-line/60',
  ghost: 'bg-transparent text-ink-600 border border-transparent hover:bg-canvas hover:text-ink-900',
  danger: 'bg-bad-600 text-white border border-bad-600 hover:bg-bad-700 hover:border-bad-700',
  soft: 'bg-brand-50 text-brand-700 border border-brand-100 hover:bg-brand-100',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-sm gap-1.5 rounded-lg',
  md: 'h-9.5 px-3.5 text-md gap-2 rounded-[10px]',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  iconRight?: LucideIcon
  loading?: boolean
  fullWidth?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx(
        'inline-flex select-none items-center justify-center font-medium transition-[background-color,border-color,color] duration-150 ease-[var(--ease-out)] disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <span className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" aria-hidden="true" />
      ) : (
        Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={1.9} aria-hidden="true" />
      )}
      {children}
      {IconRight && <IconRight className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={1.9} aria-hidden="true" />}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string
  tone?: 'default' | 'danger'
  size?: 'sm' | 'md'
}

export function IconButton({ icon: Icon, label, tone = 'default', size = 'md', className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex items-center justify-center rounded-lg border border-transparent text-ink-500 transition hover:bg-canvas hover:text-ink-900 disabled:opacity-40',
        tone === 'danger' && 'hover:bg-bad-50 hover:text-bad-600',
        size === 'sm' ? 'size-7' : 'size-8',
        className,
      )}
      {...rest}
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={1.9} aria-hidden="true" />
    </button>
  )
}

/* ------------------------------------------------------------------ Badge */

type Tone = 'brand' | 'ok' | 'warn' | 'bad' | 'neutral'

const BADGE_TONES: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-700 border-brand-100',
  ok: 'bg-ok-50 text-ok-700 border-ok-100',
  warn: 'bg-warn-50 text-warn-700 border-warn-100',
  bad: 'bg-bad-50 text-bad-700 border-bad-100',
  neutral: 'bg-canvas text-ink-600 border-line',
}

const DOT_TONES: Record<Tone, string> = {
  brand: 'bg-brand-500',
  ok: 'bg-ok-500',
  warn: 'bg-warn-500',
  bad: 'bg-bad-500',
  neutral: 'bg-ink-300',
}

export function Badge({
  tone = 'neutral',
  children,
  dot = false,
  className,
}: {
  tone?: Tone
  children: ReactNode
  dot?: boolean
  className?: string
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-xs font-medium leading-4',
        BADGE_TONES[tone],
        className,
      )}
    >
      {dot && <span className={cx('size-1.5 rounded-full', DOT_TONES[tone])} aria-hidden="true" />}
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ Avatar */

const AVATAR_TINTS = [
  'bg-[#E8EDFB] text-[#31408F]',
  'bg-[#E7F4EE] text-[#1F6A4C]',
  'bg-[#FBEFE2] text-[#8A5320]',
  'bg-[#F3E8F7] text-[#62357A]',
  'bg-[#E6F1F6] text-[#1F5B72]',
  'bg-[#F7EAEE] text-[#8A3247]',
]

function tintFor(name: string): string {
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) % 997
  }
  return AVATAR_TINTS[hash % AVATAR_TINTS.length]
}

export function Avatar({ name, size = 'md', title }: { name: string; size?: 'xs' | 'sm' | 'md'; title?: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

  return (
    <span
      title={title ?? name}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-medium tabular-nums ring-1 ring-black/5',
        tintFor(name),
        size === 'xs' && 'size-6 text-2xs',
        size === 'sm' && 'size-7 text-xs',
        size === 'md' && 'size-8.5 text-sm',
      )}
    >
      {initials || '??'}
    </span>
  )
}

/* ------------------------------------------------------------------ Progress */

export function ProgressBar({
  value,
  tone = 'brand',
  height = 6,
  marker,
  className,
  label,
}: {
  value: number
  tone?: Tone
  height?: number
  marker?: number
  className?: string
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))

  return (
    <div
      className={cx('relative w-full overflow-hidden rounded-full bg-line/80', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cx(
          'h-full w-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out)]',
          tone === 'brand' && 'bg-brand-500',
          tone === 'ok' && 'bg-ok-500',
          tone === 'warn' && 'bg-warn-500',
          tone === 'bad' && 'bg-bad-500',
          tone === 'neutral' && 'bg-ink-400',
        )}
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
      {typeof marker === 'number' && (
        <span
          className="absolute top-[-2px] h-[calc(100%+4px)] w-px bg-ink-900/45"
          style={{ left: `${Math.max(0, Math.min(100, marker))}%` }}
          aria-hidden="true"
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ Panel */

export function Panel({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article' | 'aside'
}) {
  return <Tag className={cx('panel', className)}>{children}</Tag>
}

export function PanelHeader({
  title,
  description,
  actions,
  meta,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  className?: string
}) {
  return (
    <header
      className={cx(
        'flex flex-col gap-2.5 border-b border-line px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-md font-semibold tracking-[-0.01em] text-ink-900">{title}</h2>
          {meta}
        </div>
        {description && <p className="mt-0.5 text-sm leading-snug text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{actions}</div>}
    </header>
  )
}

/* ------------------------------------------------------------------ Metric strip */

export interface MetricStripItem {
  label: string
  value: string
  hint?: ReactNode
  tone?: Tone
}

/**
 * A single instrument panel with divided cells — the alternative to a row of
 * four identical summary cards. Used for portfolio KPIs and queue states.
 */
export function MetricStrip({ items, columns = 4 }: { items: MetricStripItem[]; columns?: 2 | 3 | 4 }) {
  return (
    <div className="panel overflow-hidden">
      <div
        className={cx(
          'grid divide-line',
          columns === 4 && 'grid-cols-2 sm:grid-cols-4 sm:divide-x',
          columns === 3 && 'grid-cols-1 sm:grid-cols-3 sm:divide-x',
          columns === 2 && 'grid-cols-2 divide-x',
        )}
      >
        {items.map((item, index) => (
          <div
            key={item.label}
            className={cx(
              'px-4 py-3.5',
              columns === 4 && index < 2 && 'border-b border-line sm:border-b-0',
              columns === 4 && index % 2 === 1 && 'border-l border-line sm:border-l-0',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="meta-label">{item.label}</p>
              {item.tone && (
                <span
                  className={cx(
                    'size-1.5 shrink-0 rounded-full',
                    item.tone === 'ok' && 'bg-ok-500',
                    item.tone === 'warn' && 'bg-warn-500',
                    item.tone === 'bad' && 'bg-bad-500',
                    item.tone === 'brand' && 'bg-brand-500',
                    item.tone === 'neutral' && 'bg-ink-300',
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
            <p className="mt-1.5 text-xl font-semibold leading-none tabular-nums tracking-[-0.02em] text-ink-900">
              {item.value}
            </p>
            {item.hint && <p className="mt-1.5 text-2xs leading-snug text-ink-400">{item.hint}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Delta */

export function Delta({ value, invert = false, suffix = '%' }: { value: number; invert?: boolean; suffix?: string }) {
  const positive = invert ? value < 0 : value > 0
  const flat = Math.abs(value) < 0.05
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight

  return (
    <span
      className={cx(
        'inline-flex items-center gap-0.5 text-sm font-medium tabular-nums',
        flat ? 'text-ink-400' : positive ? 'text-ok-600' : 'text-bad-600',
      )}
    >
      <Icon className="size-3" strokeWidth={2.2} aria-hidden="true" />
      {Math.abs(value).toFixed(1)}
      {suffix}
    </span>
  )
}

/* ------------------------------------------------------------------ Empty / loading */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
}) {
  return (
    <div className={cx('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14')}>
      <span className="mb-3 flex size-10 items-center justify-center rounded-xl border border-line bg-canvas text-ink-400">
        <Icon className="size-4.5" strokeWidth={1.6} aria-hidden="true" />
      </span>
      <p className="text-md font-medium text-ink-800">{title}</p>
      {description && <p className="mt-1 max-w-[46ch] text-sm leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cx('skeleton', className)} aria-hidden="true" />
}

export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y divide-line" aria-hidden="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4 px-4 py-3">
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <SkeletonBlock
              key={columnIndex}
              className={cx('h-3', columnIndex === 0 ? 'w-40' : 'w-20', columnIndex === columns - 1 && 'ml-auto')}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ Tooltip */

export function Tip({ label, children, side = 'top' }: { label: ReactNode; children: ReactNode; side?: 'top' | 'bottom' }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cx(
          'pointer-events-none absolute left-1/2 z-40 w-max max-w-[240px] -translate-x-1/2 rounded-lg bg-shell-900 px-2.5 py-1.5 text-xs font-normal leading-snug text-shell-ink opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100',
          side === 'top' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]',
        )}
      >
        {label}
      </span>
    </span>
  )
}

/* ------------------------------------------------------------------ Section title */

export function SectionTitle({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-end justify-between gap-3">
      <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-ink-500">{children}</h3>
      {trailing}
    </div>
  )
}
