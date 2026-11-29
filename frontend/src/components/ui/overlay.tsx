import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cx } from '../../lib/cx'
import { IconButton } from './core'

function useOverlay(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const previousFocus = document.activeElement as HTMLElement | null
    const container = containerRef.current
    const focusable = container?.querySelector<HTMLElement>(
      'input:not([type="hidden"]), select, textarea, button, [href], [tabindex]:not([tabindex="-1"])',
    )
    focusable?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }

      if (event.key !== 'Tab' || !container) return

      const items = Array.from(
        container.querySelectorAll<HTMLElement>(
          'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null)

      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]

      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus?.()
    }
  }, [open, onClose])

  return containerRef
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 560,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  width?: number
}) {
  const containerRef = useOverlay(open, onClose)

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-shell-950/45 p-4 pt-[8vh] backdrop-blur-[2px] scrim-in">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full rounded-2xl border border-line bg-surface shadow-[var(--shadow-float)] modal-in"
        style={{ maxWidth: width }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-900">{title}</h2>
            {description && <p className="mt-0.5 max-w-[52ch] text-md leading-snug text-ink-500">{description}</p>}
          </div>
          <IconButton icon={X} label="Tutup" size="sm" onClick={onClose} />
        </header>
        <div className="px-5 py-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-line bg-surface-muted px-5 py-3 rounded-b-2xl">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 480,
  kicker,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  width?: number
  kicker?: ReactNode
}) {
  const containerRef = useOverlay(open, onClose)

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end bg-shell-950/40 backdrop-blur-[2px] scrim-in">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex h-full w-full flex-col border-l border-line bg-surface shadow-[-24px_0_60px_-30px_rgb(15_23_42/0.45)] drawer-in"
        style={{ maxWidth: width }}
      >
        <header className="border-b border-line px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {kicker && <div className="mb-1">{kicker}</div>}
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-900">{title}</h2>
              {description && <p className="mt-0.5 text-md leading-snug text-ink-500">{description}</p>}
            </div>
            <IconButton icon={X} label="Tutup" size="sm" onClick={onClose} />
          </div>
        </header>
        <div className={cx('flex-1 overflow-y-auto px-5 py-4')}>{children}</div>
        {footer && <footer className="border-t border-line bg-surface-muted px-5 py-3.5">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  tone = 'danger',
  loading = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  tone?: 'danger' | 'primary'
  loading?: boolean
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      width={440}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-[10px] border border-line-strong bg-surface px-3.5 text-md font-medium text-ink-700 transition hover:bg-canvas"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={cx(
              'h-9 rounded-[10px] px-3.5 text-md font-medium text-white transition disabled:opacity-60',
              tone === 'danger' ? 'bg-bad-600 hover:bg-bad-700' : 'bg-brand-500 hover:bg-brand-600',
            )}
          >
            {loading ? 'Memproses…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-md leading-relaxed text-ink-600">
        Tindakan ini tidak dapat dibatalkan. Pastikan Anda memilih data yang benar.
      </p>
    </Modal>
  )
}
