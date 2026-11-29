import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cx } from '../../lib/cx'

const CONTROL_BASE =
  'w-full rounded-[10px] border bg-surface px-3 text-md text-ink-900 placeholder:text-ink-400 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500 disabled:bg-canvas disabled:text-ink-400'

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
  className,
  trailing,
}: {
  label: string
  hint?: ReactNode
  error?: string
  required?: boolean
  htmlFor?: string
  children: ReactNode
  className?: string
  trailing?: ReactNode
}) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-ink-700">
          {label}
          {required && <span className="ml-0.5 text-bad-500">*</span>}
        </label>
        {trailing}
      </div>
      {children}
      {error ? (
        <p className="text-sm leading-snug text-bad-600" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm leading-snug text-ink-400">{hint}</p>
      )}
    </div>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
  suffix?: string
}

export function Input({ className, invalid, suffix, ...rest }: InputProps) {
  return (
    <div className="relative">
      <input
        className={cx(
          CONTROL_BASE,
          'h-9.5',
          invalid ? 'border-bad-400 focus:border-bad-500 focus:ring-bad-500/20' : 'border-line-strong',
          suffix && 'pr-12',
          className,
        )}
        aria-invalid={invalid || undefined}
        {...rest}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-medium text-ink-400">
          {suffix}
        </span>
      )}
    </div>
  )
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean
}

export function Select({ className, invalid, children, ...rest }: SelectProps) {
  return (
    <div className="relative">
      <select
        className={cx(
          CONTROL_BASE,
          'h-9.5 appearance-none pr-8',
          invalid ? 'border-bad-400' : 'border-line-strong',
          className,
        )}
        aria-invalid={invalid || undefined}
        {...rest}
      >
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path d="M6 8l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export function Textarea({ className, invalid, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      className={cx(
        CONTROL_BASE,
        'min-h-[84px] resize-y py-2 leading-relaxed',
        invalid ? 'border-bad-400' : 'border-line-strong',
        className,
      )}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  description?: string
}) {
  const id = useId()

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-md font-medium text-ink-800">
          {label}
        </label>
        {description && <p className="mt-0.5 text-sm leading-snug text-ink-500">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors duration-150',
          checked ? 'border-brand-500 bg-brand-500' : 'border-line-strong bg-line',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 size-3.5 rounded-full bg-white shadow-sm transition-transform duration-150',
            checked ? 'translate-x-[18px]' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  )
}

export function FormGrid({ children, columns = 2 }: { children: ReactNode; columns?: 1 | 2 | 3 }) {
  return (
    <div className={cx('grid gap-3.5', columns === 1 && 'grid-cols-1', columns === 2 && 'grid-cols-1 sm:grid-cols-2', columns === 3 && 'grid-cols-1 sm:grid-cols-3')}>
      {children}
    </div>
  )
}
