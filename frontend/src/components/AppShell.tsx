import { useMemo, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Clock3,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Users2,
  X,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { cx } from '../lib/cx'
import { ROLE_LABEL, ROLE_SHORT } from '../lib/format'
import { useQuery } from '../lib/useQuery'
import { api } from '../lib/api'
import type { CapacityMatrix, Role } from '../lib/types'
import { Avatar, Badge } from './ui/core'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  roles: Role[]
  end?: boolean
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Operasional',
    items: [
      { to: '/dashboard', label: 'Dashboard Portofolio', icon: LayoutDashboard, roles: ['executive', 'pm'] },
      { to: '/projects', label: 'Proyek & Milestone', icon: FolderKanban, roles: ['executive', 'pm', 'member'] },
      { to: '/capacity', label: 'Kapasitas & Alokasi', icon: Gauge, roles: ['executive', 'pm', 'member'] },
      { to: '/timesheets', label: 'Timesheet', icon: Clock3, roles: ['executive', 'pm', 'member'] },
    ],
  },
  {
    title: 'Tata kelola',
    items: [
      { to: '/audit', label: 'Audit Log', icon: ScrollText, roles: ['executive', 'pm'] },
      { to: '/master', label: 'Master Data', icon: Users2, roles: ['executive'] },
    ],
  },
]

const PAGE_TITLES: Array<{ test: (path: string) => boolean; title: string; caption: string }> = [
  { test: (path) => path.startsWith('/dashboard'), title: 'Portfolio Command', caption: 'Kesehatan portofolio & laju burn biaya' },
  { test: (path) => path.startsWith('/projects/') && path.includes('/board'), title: 'Kanban Board', caption: 'Alur kerja task empat kolom' },
  { test: (path) => path.startsWith('/projects/'), title: 'Detail Proyek', caption: 'Milestone, roster, dan anggaran' },
  { test: (path) => path.startsWith('/projects'), title: 'Proyek & Milestone', caption: 'Seluruh proyek PT Nusantara Digital Solutions' },
  { test: (path) => path.startsWith('/capacity'), title: 'Capacity Guard', caption: 'Beban mingguan lintas proyek' },
  { test: (path) => path.startsWith('/timesheets'), title: 'Timesheet', caption: 'Pencatatan jam & antrean persetujuan' },
  { test: (path) => path.startsWith('/audit'), title: 'Audit Log', caption: 'Jejak perubahan yang tidak dapat diubah' },
  { test: (path) => path.startsWith('/master'), title: 'Master Data', caption: 'Departemen, pengguna, kapasitas, dan tarif' },
]

function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M12 3.2 21 7.6l-9 4.4-9-4.4 9-4.4Z" fill="#6366F1" />
      <path d="M3 12.4 12 16.8l9-4.4" stroke="#A5B4FC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 16.9 12 21.3l9-4.4" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
    </svg>
  )
}

export function AppShell() {
  const { user, logout, hasRole } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const page = useMemo(
    () => PAGE_TITLES.find((entry) => entry.test(location.pathname)) ?? { title: 'StrataPM', caption: '' },
    [location.pathname],
  )

  const capacity = useQuery<CapacityMatrix>(() => api.get<CapacityMatrix>('/allocations/capacity-matrix', { weeks: 4 }), [])

  if (!user) return null

  const alerts = capacity.data?.alerts.length ?? 0
  const overAllocated = capacity.data?.summary.over_allocated_engineers ?? 0

  const navigation = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-5">
        <BrandMark className="size-8" />
        <div className="min-w-0">
          <p className="text-lg font-semibold leading-none tracking-[-0.02em] text-white">StrataPM</p>
          <p className="mt-1 truncate text-xs uppercase tracking-[0.12em] text-shell-muted">Nusantara Digital</p>
        </div>
      </div>

      <div className="mx-3 mb-4 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2">
        <Avatar name={user.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-shell-ink">{user.name}</p>
          <p className="truncate text-xs text-shell-muted">{user.department?.name ?? 'Operations'}</p>
        </div>
        <span className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-2xs tracking-wider text-shell-muted">
          {ROLE_SHORT[user.role]}
        </span>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => item.roles.includes(user.role))
          if (items.length === 0) return null

          return (
            <div key={group.title}>
              <p className="px-2.5 pb-1.5 text-2xs font-semibold uppercase tracking-[0.14em] text-shell-muted/70">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        cx(
                          'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-md font-medium transition-colors',
                          isActive
                            ? 'bg-brand-500 text-white shadow-[0_1px_0_rgb(255_255_255/0.12)_inset]'
                            : 'text-shell-ink/85 hover:bg-white/[0.06] hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon className={cx('size-4 shrink-0', isActive ? 'text-white' : 'text-shell-muted')} strokeWidth={1.8} />
                          <span className="truncate">{item.label}</span>
                          {item.to === '/capacity' && alerts > 0 && (
                            <span className="ml-auto rounded-full bg-bad-500/90 px-1.5 py-0.5 text-2xs font-semibold leading-none text-white">
                              {alerts}
                            </span>
                          )}
                          {item.to === '/timesheets' && hasRole('pm', 'executive') && (
                            <span className="ml-auto size-1.5 rounded-full bg-warn-400/80" aria-hidden="true" />
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.1em] text-shell-muted">
              <ShieldCheck className="size-3 text-ok-400" strokeWidth={2} />
              Capacity Guard
            </span>
            <span className={cx('text-xs font-semibold tabular-nums', overAllocated > 0 ? 'text-bad-300' : 'text-ok-400')}>
              {overAllocated > 0 ? `${overAllocated} over` : 'sehat'}
            </span>
          </div>
          <div className="mt-1.5 flex h-1 gap-0.5 overflow-hidden rounded-full">
            {(capacity.data?.weeks ?? [{ start: 'w1' }, { start: 'w2' }, { start: 'w3' }, { start: 'w4' }]).map((week) => {
              const utilisation = capacity.data?.summary.avg_utilisation ?? 0
              const cell = capacity.data?.alerts.find((alert) => alert.week_start === week.start)
              const tone = cell ? 'bg-bad-400' : utilisation > 90 ? 'bg-warn-400' : 'bg-ok-400'
              return <span key={week.start} className={cx('h-full flex-1', tone)} />
            })}
          </div>
          <p className="mt-1.5 text-xs leading-snug text-shell-muted">
            {capacity.data
              ? `${capacity.data.summary.engineers} engineer · ${capacity.data.summary.avg_utilisation.toFixed(0)}% utilisasi rata-rata`
              : 'Memuat matriks kapasitas…'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void logout().then(() => navigate('/login'))
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-shell-muted transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut className="size-3.5" strokeWidth={1.9} />
          Keluar dari sesi
        </button>
      </div>
    </nav>
  )

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[244px] bg-shell-900 lg:block">{navigation}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-shell-950/60" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="relative h-full w-[264px] bg-shell-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-shell-muted hover:bg-white/10 hover:text-white"
              aria-label="Tutup navigasi"
            >
              <X className="size-4" />
            </button>
            {navigation}
          </aside>
        </div>
      )}

      <div className="lg:pl-[244px]">
        <header className="sticky top-0 z-30 border-b border-line/90 bg-canvas/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-ink-600 hover:bg-line/60 lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="size-4.5" />
            </button>

            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold leading-tight tracking-[-0.02em] text-ink-900">{page.title}</h1>
              <p className="truncate text-xs leading-tight text-ink-400">{page.caption}</p>
            </div>

            <div className="hidden items-center gap-3 md:flex">
              <Badge tone={alerts > 0 ? 'warn' : 'ok'} dot>
                {alerts > 0 ? `${alerts} alert kapasitas` : 'Kapasitas terkendali'}
              </Badge>
              <span className="h-5 w-px bg-line" aria-hidden="true" />
              <div className="flex items-center gap-2">
                <Avatar name={user.name} size="sm" />
                <div className="leading-tight">
                  <p className="text-sm font-medium text-ink-800">{user.name.split(' ').slice(0, 2).join(' ')}</p>
                  <p className="text-2xs text-ink-400">{ROLE_LABEL[user.role]}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1460px] px-4 pb-14 pt-5 sm:px-6">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

export function Stagger({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>
}
