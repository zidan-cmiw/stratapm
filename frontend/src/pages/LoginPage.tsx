import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck, Timer, TriangleAlert } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { ApiError, errorMessage } from '../lib/api'
import { cx } from '../lib/cx'
import { ROLE_LABEL } from '../lib/format'
import { Badge } from '../components/ui/core'

const DEMO_ACCOUNTS = [
  {
    email: 'hendra.vp@nusantaradigital.id',
    role: 'executive' as const,
    name: 'Hendra Wijaya',
    focus: 'Portofolio, burn rate, audit',
  },
  {
    email: 'sarah.pm@nusantaradigital.id',
    role: 'pm' as const,
    name: 'Sarah Amelia Putri',
    focus: 'Alokasi kapasitas & approval',
  },
  {
    email: 'raffael@nusantaradigital.id',
    role: 'member' as const,
    name: 'Raffael Vincent',
    focus: 'Kanban & timesheet pribadi',
  },
]

const DEMO_PASSWORD = 'Stratapm2026'

const MECHANISMS = [
  {
    title: 'Capacity Guard Engine',
    body: 'Deteksi otomatis beban kerja > 100% (40 jam/minggu) beserta selisih jam dan rekomendasi engineer pengganti.',
  },
  {
    title: 'Real-Time Burn Rate Analytics',
    body: 'Perbandingan langsung jam dan biaya aktual terhadap anggaran proyek — hanya dari timesheet yang sudah tervalidasi.',
  },
  {
    title: 'Audit-Ready Timesheet Approval',
    body: 'Alur persetujuan berjenjang dengan alasan penolakan wajib dan Immutable Audit Log berbasis JSONB.',
  },
]

export function LoginPage() {
  const { user, loading: authLoading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('sarah.pm@nusantaradigital.id')
  const [password, setPassword] = useState(DEMO_PASSWORD)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [pendingDemo, setPendingDemo] = useState<string | null>(null)

  const from = (location.state as { from?: string } | null)?.from

  if (!authLoading && user) {
    return <Navigate to={user.role === 'member' ? '/projects' : '/dashboard'} replace />
  }

  async function submit(nextEmail: string, nextPassword: string) {
    setError(null)
    setSubmitting(true)
    try {
      await login(nextEmail, nextPassword)
      navigate(from ?? '/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorMessage(err))
    } finally {
      setSubmitting(false)
      setPendingDemo(null)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void submit(email.trim(), password)
  }

  function useDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email)
    setPassword(DEMO_PASSWORD)
    setPendingDemo(account.email)
    void submit(account.email, DEMO_PASSWORD)
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative grid min-h-full grid-rows-[auto_1fr_auto] overflow-hidden bg-shell-900 px-8 py-8 sm:px-12 lg:px-14 lg:py-10">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          aria-hidden="true"
        />

        <header className="relative flex items-center gap-2.5">
          <svg viewBox="0 0 24 24" className="size-8" fill="none" aria-hidden="true">
            <path d="M12 3.2 21 7.6l-9 4.4-9-4.4 9-4.4Z" fill="#6366F1" />
            <path d="M3 12.4 12 16.8l9-4.4" stroke="#A5B4FC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M3 16.9 12 21.3l9-4.4" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
          </svg>
          <div>
            <p className="text-lg font-semibold leading-none tracking-[-0.025em] text-white">StrataPM</p>
            <p className="mt-1 text-2xs uppercase tracking-[0.16em] text-shell-muted">PT Nusantara Digital Solutions</p>
          </div>
        </header>

        <div className="panel-enter relative flex max-w-[600px] flex-col justify-center py-10 lg:py-0">
          <h1 className="text-3xl font-semibold leading-[1.04] tracking-[-0.045em] text-white sm:text-4xl">
            Kapasitas, anggaran, dan jam kerja tim dalam satu kendali.
          </h1>
          <p className="mt-4 max-w-[48ch] text-md leading-relaxed text-shell-ink/80">
            Enam proyek berjalan paralel, 25 engineer, dan tiga lapis persetujuan. StrataPM mengganti spreadsheet terpisah
            dengan satu alur kerja yang dapat diaudit.
          </p>

          <dl className="mt-9 grid gap-x-7 gap-y-6 border-t border-white/12 pt-6 sm:grid-cols-3">
            {MECHANISMS.map((item) => (
              <div key={item.title}>
                <dt className="text-sm font-semibold tracking-[-0.01em] text-white">{item.title}</dt>
                <dd className="mt-1.5 text-xs leading-relaxed text-shell-ink/65">{item.body}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-shell-muted">
                Live portfolio snapshot · dataset demo
              </p>
              <span className="flex items-center gap-1.5 rounded border border-ok-400/40 bg-ok-500/15 px-1.5 py-0.5 text-2xs font-medium text-ok-200">
                <span className="size-1 rounded-full bg-ok-300" aria-hidden="true" />
                Guard aktif
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {[
                { label: 'Utilisasi rata-rata', value: '85,8%' },
                { label: 'Proyek aktif', value: '5 proyek' },
                { label: 'Engineer over-allocated', value: '2 orang' },
              ].map((metric) => (
                <div key={metric.label}>
                  <p className="text-2xs text-shell-muted/80">{metric.label}</p>
                  <p className="mt-0.5 text-md font-semibold tabular-nums text-white">{metric.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <footer className="relative mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-2xs uppercase tracking-[0.12em] text-shell-muted/80">
          <span className="flex items-center gap-1.5">
            <span className="size-1 rounded-full bg-ok-400" aria-hidden="true" />
            Sistem operasional
          </span>
          <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
          <span>React 19 · Laravel REST · PostgreSQL 16</span>
          <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
          <span>v1.0 · Sprint 2</span>
        </footer>
      </section>

      {/* Sign-in panel */}
      <section className="flex items-center justify-center bg-canvas px-5 py-10 sm:px-8">
        <div className="panel-enter w-full max-w-[380px]" style={{ animationDelay: '60ms' }}>
          <div className="mb-7">
            <h2 className="text-2xl font-semibold tracking-[-0.035em] text-ink-900">Masuk ke StrataPM</h2>
            <p className="mt-2 text-md leading-relaxed text-ink-500">
              Gunakan akun korporat Anda. Navigasi menyesuaikan peran RBAC.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-10 w-full rounded-[10px] border border-line-strong bg-surface px-3 text-md text-ink-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                placeholder="nama@nusantaradigital.id"
                required
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="password" className="text-sm font-medium text-ink-700">
                  Kata sandi
                </label>
                <span className="text-xs text-ink-400">min. 8 karakter</span>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-10 w-full rounded-[10px] border border-line-strong bg-surface pl-3 pr-10 text-md text-ink-900 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  placeholder="••••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-2 my-auto flex size-7 items-center justify-center rounded-md text-ink-400 hover:bg-canvas hover:text-ink-700"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-[10px] border border-bad-100 bg-bad-50 px-3 py-2.5" role="alert">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-bad-600" strokeWidth={2} />
                <p className="text-sm leading-snug text-bad-700">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-brand-500 text-md font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Memverifikasi…
                </>
              ) : (
                <>
                  Masuk
                  <ArrowRight className="size-3.5" strokeWidth={2} />
                </>
              )}
            </button>
          </form>

          <div className="mt-7">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
              <span className="text-2xs font-medium uppercase tracking-[0.12em] text-ink-400">
                Profil akses RBAC · demo seed
              </span>
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>

            <ul className="space-y-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.email}>
                  <button
                    type="button"
                    onClick={() => useDemo(account)}
                    disabled={submitting}
                    className={cx(
                      'group flex w-full items-center gap-3 rounded-[10px] border border-line bg-surface px-3 py-2.5 text-left transition hover:border-line-strong hover:bg-surface-muted disabled:opacity-60',
                      pendingDemo === account.email && 'border-brand-200 bg-brand-50/40',
                    )}
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-ink-500">
                      {account.role === 'executive' ? (
                        <ShieldCheck className="size-3.5" strokeWidth={1.8} />
                      ) : account.role === 'pm' ? (
                        <Timer className="size-3.5" strokeWidth={1.8} />
                      ) : (
                        <ArrowRight className="size-3.5" strokeWidth={1.8} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-ink-800">{account.name}</span>
                        <Badge tone={account.role === 'executive' ? 'brand' : account.role === 'pm' ? 'neutral' : 'ok'}>
                          {ROLE_LABEL[account.role]}
                        </Badge>
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-xs text-ink-400">{account.email}</span>
                      <span className="mt-0.5 block truncate text-2xs text-ink-500">{account.focus}</span>
                    </span>
                    <span className="shrink-0 text-xs font-medium text-brand-600">
                      {pendingDemo === account.email ? 'Memeriksa…' : 'Gunakan'}
                      <ArrowRight className="ml-0.5 inline size-3" strokeWidth={2.2} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <p className="mt-3 text-center text-xs leading-relaxed text-ink-400">
              Kata sandi semua akun demo: <span className="font-mono text-ink-600">{DEMO_PASSWORD}</span>
              <br />
              Data uji PT Nusantara Digital Solutions — bukan data klien nyata.
            </p>

            <p className="mt-5 text-center text-2xs leading-relaxed text-ink-300">
              StrataPM v1.0 · Monorepo React 19 SPA + Laravel REST API + PostgreSQL 16
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
