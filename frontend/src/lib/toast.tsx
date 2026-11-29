import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'

type ToastTone = 'ok' | 'error' | 'info' | 'warn'

interface Toast {
  id: number
  tone: ToastTone
  title: string
  description?: string
}

interface ToastApi {
  push: (toast: { tone?: ToastTone; title: string; description?: string }) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const TONE_STYLES: Record<ToastTone, { ring: string; icon: ReactNode; bar: string }> = {
  ok: {
    ring: 'border-ok-100',
    bar: 'bg-ok-500',
    icon: <CheckCircle2 className="size-4 text-ok-600" strokeWidth={1.75} />,
  },
  error: {
    ring: 'border-bad-100',
    bar: 'bg-bad-500',
    icon: <TriangleAlert className="size-4 text-bad-600" strokeWidth={1.75} />,
  },
  info: {
    ring: 'border-brand-100',
    bar: 'bg-brand-500',
    icon: <Info className="size-4 text-brand-600" strokeWidth={1.75} />,
  },
  warn: {
    ring: 'border-warn-100',
    bar: 'bg-warn-500',
    icon: <TriangleAlert className="size-4 text-warn-600" strokeWidth={1.75} />,
  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const counter = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback<ToastApi['push']>(
    ({ tone = 'info', title, description }) => {
      const id = ++counter.current
      setToasts((current) => [...current.slice(-3), { id, tone, title, description }])
      window.setTimeout(() => dismiss(id), 5200)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex w-[360px] flex-col gap-2">
        {toasts.map((toast) => {
          const tone = TONE_STYLES[toast.tone]
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border bg-surface p-3.5 pl-4 shadow-[var(--shadow-float)] ${tone.ring} toast-in`}
            >
              <span className={`absolute inset-y-0 left-0 w-[2px] ${tone.bar}`} aria-hidden="true" />
              <span className="mt-0.5">{tone.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-md font-medium leading-snug text-ink-900">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-sm leading-snug text-ink-500">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="rounded-md p-1 text-ink-400 transition hover:bg-canvas hover:text-ink-700"
                aria-label="Tutup notifikasi"
              >
                <X className="size-3.5" strokeWidth={2} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
