import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarRange,
  CircleAlert,
  Gauge,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TriangleAlert,
  UserRound,
  Wand2,
} from 'lucide-react'
import { api, ApiError, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import type { CapacityCell, CapacityMatrix, CapacityRow, GuardResult, Project } from '../lib/types'
import {
  addWeeks,
  formatDateShort,
  formatHours,
  formatPercent,
  startOfWeek,
} from '../lib/format'
import { cx } from '../lib/cx'
import { Avatar, Badge, Button, EmptyState, MetricStrip, Panel, PanelHeader, ProgressBar, SkeletonBlock, Tip } from '../components/ui/core'
import { Field, FormGrid, Input, Select } from '../components/ui/form'
import { Drawer, Modal } from '../components/ui/overlay'

const WEEK_OPTIONS = [4, 6, 8]

interface GroupedAlert {
  user_id: number
  user_name: string
  weeks: number
  lastWeek: string
  peakHours: number
  peakUtilisation: number
  capacity: number
  maxExcess: number
}

/** Distinct projects across the visible weeks, keeping the highest weekly hours. */
function projectChips(row: CapacityRow): Array<{ code: string; hours: number }> {
  const map = new Map<string, { code: string; hours: number }>()
  row.weeks.forEach((cell) => {
    cell.projects.forEach((project) => {
      const current = map.get(project.code)
      map.set(project.code, {
        code: project.code,
        hours: Math.max(current?.hours ?? 0, project.hours),
      })
    })
  })
  return Array.from(map.values()).sort((a, b) => b.hours - a.hours)
}

/** Spare weekly capacity for the worst week of this engineer. */
function freeHours(row: CapacityRow): number {
  const peak = Math.max(0, ...row.weeks.map((week) => week.hours))
  return Math.max(0, row.weekly_capacity_hours - peak)
}

function groupAlerts(alerts: CapacityMatrix['alerts']): GroupedAlert[] {
  const map = new Map<number, GroupedAlert>()

  alerts.forEach((alert) => {
    const current = map.get(alert.user_id)
    if (!current) {
      map.set(alert.user_id, {
        user_id: alert.user_id,
        user_name: alert.user_name,
        weeks: 1,
        lastWeek: alert.week_start,
        peakHours: alert.hours,
        peakUtilisation: alert.utilisation,
        capacity: alert.capacity,
        maxExcess: alert.excess_hours,
      })
      return
    }

    current.weeks += 1
    current.maxExcess = Math.max(current.maxExcess, alert.excess_hours)
    if (alert.utilisation > current.peakUtilisation) {
      current.peakUtilisation = alert.utilisation
      current.peakHours = alert.hours
      current.lastWeek = alert.week_start
    }
  })

  return Array.from(map.values()).sort((a, b) => b.peakUtilisation - a.peakUtilisation)
}

export function CapacityPage() {
  const { user, hasRole } = useAuth()
  const canManage = hasRole('executive', 'pm')
  const isMember = user?.role === 'member'

  const [weeks, setWeeks] = useState(4)
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [onlyOver, setOnlyOver] = useState(false)
  const [drawerFor, setDrawerFor] = useState<CapacityRow | null>(null)
  const [showOverrides, setShowOverrides] = useState(false)

  const matrix = useQuery<CapacityMatrix>(() => api.get<CapacityMatrix>('/allocations/capacity-matrix', { weeks }), [weeks])
  const projects = useQuery<Project[]>(
    () => (canManage ? api.get<Project[]>('/projects') : Promise.resolve([])),
    [canManage],
  )

  const rows = useMemo(() => {
    const list = matrix.data?.rows ?? []
    const term = query.trim().toLowerCase()

    return list.filter((row) => {
      if (onlyOver && row.peak_utilisation <= 100) return false
      if (department && row.department?.code !== department) return false
      if (term && !row.name.toLowerCase().includes(term)) return false
      return true
    })
  }, [matrix.data, query, department, onlyOver])

  const departments = useMemo(() => {
    const map = new Map<string, string>()
    ;(matrix.data?.rows ?? []).forEach((row) => {
      if (row.department) map.set(row.department.code, row.department.name)
    })
    return Array.from(map.entries())
  }, [matrix.data])

  const overRows = rows.filter((row) => row.peak_utilisation > 100)

  function openAllocation(row?: CapacityRow) {
    setDrawerFor(row ?? rows[0] ?? null)
  }

  if (matrix.loading && !matrix.data) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-20 w-full" />
        <SkeletonBlock className="h-[420px] w-full" />
      </div>
    )
  }

  if (matrix.error || !matrix.data) {
    return (
      <Panel>
        <EmptyState
          icon={CircleAlert}
          title="Matriks kapasitas tidak dapat dimuat"
          description={matrix.error ?? 'Terjadi kesalahan.'}
          action={<Button icon={RefreshCw} onClick={matrix.reload}>Coba lagi</Button>}
        />
      </Panel>
    )
  }

  const summary = matrix.data.summary
  const currentWeekIndex = Math.max(0, matrix.data.weeks.findIndex((week) => week.is_current))
  const currentWeekLabel = matrix.data.weeks[currentWeekIndex]?.label ?? 'minggu berjalan'

  const weekHours = matrix.data.rows.reduce((total, row) => total + (row.weeks[currentWeekIndex]?.hours ?? 0), 0)
  const weekCapacity = matrix.data.rows.reduce((total, row) => total + row.weekly_capacity_hours, 0)
  const remainingCapacity = matrix.data.rows
    .map((row) => ({
      name: row.name,
      free: Math.max(0, row.weekly_capacity_hours - (row.weeks[currentWeekIndex]?.hours ?? 0)),
    }))
    .filter((item) => item.free > 0)
    .sort((a, b) => b.free - a.free)
    .slice(0, 3)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <p className="flex items-center gap-1.5 text-sm text-ink-500">
            <Gauge className="size-3.5 text-ink-400" strokeWidth={1.9} />
            Utilisasi = jam teralokasi mingguan ÷ kapasitas engineer
          </p>
          <Badge tone="neutral">{summary.engineers} engineer</Badge>
          <Badge tone={summary.alerts > 0 ? 'bad' : 'ok'} dot>
            {summary.over_allocated_engineers} over-allocated
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-line bg-surface p-0.5">
            {WEEK_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setWeeks(option)}
                className={cx(
                  'rounded-[6px] px-2 py-1 text-xs font-medium transition',
                  weeks === option ? 'bg-shell-900 text-white' : 'text-ink-500 hover:text-ink-800',
                )}
              >
                {option} mgg
              </button>
            ))}
          </div>
          {canManage && (
            <Button variant="primary" size="sm" icon={Plus} onClick={() => openAllocation()}>
              Alokasi baru
            </Button>
          )}
        </div>
      </div>

      <MetricStrip
        items={[
          {
            label: 'Jam teralokasi',
            value: `${formatHours(summary.allocated_hours, false)} j`,
            hint: `dari ${formatHours(summary.capacity_hours, false)} jam kapasitas ${weeks} minggu`,
          },
          { label: 'Utilisasi rata-rata', value: formatPercent(summary.avg_utilisation), hint: 'Seluruh engineer aktif' },
          {
            label: 'Engineer over-allocated',
            value: `${summary.over_allocated_engineers}`,
            hint: overRows.length > 0 ? overRows.map((row) => row.name.split(' ')[0]).join(', ') : 'Tidak ada',
            tone: summary.over_allocated_engineers > 0 ? 'bad' : 'ok',
          },
          {
            label: 'Alert mingguan',
            value: `${summary.alerts}`,
            hint: 'Sel per minggu yang melewati 100%',
            tone: summary.alerts > 0 ? 'warn' : 'ok',
          },
        ]}
      />

      {matrix.data.summary.over_allocated_engineers > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-bad-100 bg-bad-50 px-4 py-3">
          <CircleAlert className="size-4 shrink-0 text-bad-600" strokeWidth={2} />
          <p className="min-w-0 flex-1 text-sm leading-snug text-bad-700">
            <span className="font-semibold">Capacity Guard Alert:</span>{' '}
            {matrix.data.summary.over_allocated_engineers} engineer melampaui 100% kapasitas mingguan pada{' '}
            {currentWeekLabel}. Tinjau alokasi untuk mencegah burnout sprint.
          </p>
          <Badge tone="ok" dot>
            Active guard
          </Badge>
        </div>
      )}

      <Panel className="overflow-hidden">
        <PanelHeader
          title={isMember ? 'Kapasitas pribadi Anda' : 'Matriks Kapasitas Mingguan'}
          description={isMember ? 'Alokasi Anda empat minggu ke depan beserta beban per proyek.' : 'Klik sel untuk melihat rincian; geser tabel ke samping untuk minggu berikutnya.'}
          meta={<Badge tone="neutral">minggu berjalan + {weeks - 1}</Badge>}
          actions={
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative w-full min-w-0 basis-full sm:w-[160px] sm:basis-auto">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari engineer…"
                  className="h-7.5 w-full rounded-lg border border-line-strong bg-surface pl-8 pr-2 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
              {!isMember && (
                <>
                  <select
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                    className="h-7.5 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink-700 focus:border-brand-500 focus:outline-none"
                    aria-label="Filter departemen"
                  >
                    <option value="">Semua divisi</option>
                    {departments.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setOnlyOver((value) => !value)}
                    className={cx(
                      'h-7.5 rounded-lg border px-2 text-sm font-medium transition',
                      onlyOver ? 'border-bad-200 bg-bad-50 text-bad-700' : 'border-line bg-surface text-ink-500 hover:text-ink-900',
                    )}
                  >
                    Over saja
                  </button>
                </>
              )}
            </div>
          }
        />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line bg-surface-muted/40 px-4 py-2 text-2xs text-ink-500">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-ink-200" /> &lt; 50% under</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-ok-300" /> 50–70%</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-ok-500" /> 70–85% optimal</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-warn-500" /> 85–100% hampir penuh</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-bad-500" /> &gt; 100% over-allocated</span>
          <span className="ml-auto hidden font-medium text-ink-600 sm:block">
            Kapasitas standar {formatHours(40, false)} jam/minggu per engineer
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse">
            <thead>
              <tr className="border-b border-line bg-surface-muted/60">
                <th className="sticky left-0 z-10 w-[176px] border-r border-line bg-surface-muted/95 px-3 py-2 text-left sm:w-[230px] sm:px-4 text-2xs font-medium uppercase tracking-[0.08em] text-ink-400">
                  Engineer
                </th>
                {matrix.data.weeks.map((week) => (
                  <th key={week.start} className="min-w-[132px] px-2 py-2 text-center">
                    <span
                      className={cx(
                        'block text-xs font-medium uppercase tracking-[0.04em]',
                        week.is_current ? 'text-brand-700' : 'text-ink-400',
                      )}
                    >
                      {week.label}
                    </span>
                    <span className="block text-2xs text-ink-300">
                      {week.is_current ? 'minggu ini' : `W${week.iso_week}`}
                    </span>
                  </th>
                ))}
                <th className="w-[92px] px-2 py-2 text-right text-2xs font-medium uppercase tracking-[0.08em] text-ink-400">
                  Peak
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {rows.map((row, rowIndex) => (
                <tr key={row.user_id} className="group">
                  <th scope="row" className="sticky left-0 z-10 border-r border-line bg-surface px-4 py-2.5 text-left">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={row.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-900">{row.name}</p>
                        <p className="truncate text-2xs text-ink-400">
                          {row.department?.name ?? '—'} · {formatHours(row.weekly_capacity_hours, false)} j/mgg
                        </p>
                        <span className="mt-1 flex flex-wrap items-center gap-1">
                          {projectChips(row)
                            .slice(0, 3)
                            .map((chip) => (
                              <span
                                key={chip.code}
                                className="rounded border border-line bg-canvas px-1 py-0.5 font-mono text-2xs leading-none text-ink-500"
                                title={`${chip.code} · ${formatHours(chip.hours, false)} jam/minggu`}
                              >
                                {chip.code} <span className="text-ink-400">({formatHours(chip.hours, false)}h)</span>
                              </span>
                            ))}
                          {projectChips(row).length > 3 && (
                            <span className="text-2xs text-ink-400">+{projectChips(row).length - 3}</span>
                          )}
                          {freeHours(row) > 0 && (
                            <span className="rounded border border-ok-100 bg-ok-50 px-1 py-0.5 text-2xs leading-none font-medium text-ok-700">
                              {formatHours(freeHours(row), false)}h tersedia
                            </span>
                          )}
                        </span>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => openAllocation(row)}
                          className="ml-auto rounded-md p-1 text-ink-300 opacity-0 transition hover:bg-canvas hover:text-brand-600 group-hover:opacity-100"
                          aria-label={`Kelola alokasi ${row.name}`}
                        >
                          <Wand2 className="size-3.5" strokeWidth={1.9} />
                        </button>
                      )}
                    </div>
                  </th>

                  {row.weeks.map((cell, columnIndex) => (
                    <td key={`${row.user_id}-${cell.week_start}`} className="p-1.5">
                      <HeatCell cell={cell} staggerIndex={rowIndex * 16 + columnIndex * 24} onClick={canManage ? () => openAllocation(row) : undefined} />
                    </td>
                  ))}

                  <td className="px-2 py-2.5 text-right">
                    <span
                      className={cx(
                        'inline-flex items-center gap-1 text-sm font-semibold tabular-nums',
                        row.peak_utilisation > 100 ? 'text-bad-700' : row.peak_utilisation >= 85 ? 'text-warn-700' : 'text-ink-700',
                      )}
                    >
                      {row.peak_utilisation > 100 && <TriangleAlert className="size-3" strokeWidth={2.2} />}
                      {formatPercent(row.peak_utilisation, 0)}
                    </span>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={weeks + 2} className="px-4 py-12 text-center text-sm text-ink-400">
                    Tidak ada engineer yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 border-t border-line bg-surface-muted/50 px-4 py-2.5 text-2xs text-ink-500">
          <span className="tabular-nums">
            Rata-rata utilisasi tim (minggu ini):{' '}
            <span className="font-semibold text-ink-700">
              {formatPercent(weekCapacity > 0 ? (weekHours / weekCapacity) * 100 : 0)}
            </span>{' '}
            ({formatHours(weekHours, false)} dari {formatHours(weekCapacity, false)} jam kapasitas)
          </span>
          <span className="tabular-nums">
            Sisa kapasitas:{' '}
            <span className="font-semibold text-ink-700">{formatHours(Math.max(0, weekCapacity - weekHours), false)}</span>
            {remainingCapacity.length > 0 && ` (${remainingCapacity.map((item) => `${item.name.split(' ')[0]} ${formatHours(item.free, false)}h`).join(', ')})`}
          </span>
        </div>
      </Panel>

      {matrix.data.alerts.length > 0 && (
        <Panel>
          <PanelHeader
            title="Alert Over-Allocation"
            description="Setiap baris adalah satu sel minggu yang melewati kapasitas engineer."
            meta={<Badge tone="bad">{new Set(matrix.data.alerts.map((alert) => alert.user_id)).size} engineer · {matrix.data.alerts.length} sel</Badge>}
            actions={
              <button type="button" onClick={() => setShowOverrides(true)} className="text-xs font-medium text-brand-600 hover:text-brand-700">
                Riwayat override
              </button>
            }
          />
          <ul className="divide-y divide-line/70">
            {groupAlerts(matrix.data.alerts).map((alert) => {
              const row = matrix.data?.rows.find((item) => item.user_id === alert.user_id)
              return (
                <li key={alert.user_id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <Avatar name={alert.user_name} size="xs" />
                  <span className="text-sm font-medium text-ink-800">{alert.user_name}</span>
                  <span className="text-xs text-ink-400">
                    {alert.weeks} minggu over
                    {alert.lastWeek ? ` · terakhir ${formatDateShort(alert.lastWeek)}` : ''}
                  </span>
                  <span className="rounded bg-bad-50 px-1.5 py-0.5 text-xs font-medium tabular-nums text-bad-700">
                    puncak {formatHours(alert.peakHours, false)} / {formatHours(alert.capacity, false)} j · {formatPercent(alert.peakUtilisation, 0)}
                  </span>
                  <span className="text-xs tabular-nums text-bad-600">+{alert.maxExcess.toFixed(1)} j di luar kapasitas</span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setDrawerFor(row ?? null)}
                      className="ml-auto flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                    >
                      <Wand2 className="size-3" /> Seimbangkan
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </Panel>
      )}

      {drawerFor && (
        <AllocateDrawer
          open={Boolean(drawerFor)}
          onClose={() => setDrawerFor(null)}
          engineer={drawerFor}
          engineers={matrix.data.rows}
          weeks={matrix.data.weeks}
          projects={projects.data ?? []}
          onSaved={() => {
            setDrawerFor(null)
            matrix.reload()
          }}
        />
      )}

      <OverrideModal open={showOverrides} onClose={() => setShowOverrides(false)} />
    </div>
  )
}

function HeatCell({
  cell,
  onClick,
  staggerIndex = 0,
}: {
  cell: CapacityCell
  onClick?: () => void
  staggerIndex?: number
}) {
  const utilisation = cell.utilisation
  const isOver = utilisation > 100
  const isWarm = utilisation >= 85 && !isOver
  const isEmpty = cell.hours === 0

  const tint = isEmpty
    ? 'bg-canvas'
    : isOver
      ? 'bg-bad-50'
      : isWarm
        ? 'bg-warn-50'
        : utilisation >= 70
          ? 'bg-ok-50'
          : 'bg-surface-muted'

  const barTone = isOver ? 'bg-bad-500' : isWarm ? 'bg-warn-500' : utilisation >= 70 ? 'bg-ok-500' : 'bg-ink-300'
  const breakdown = cell.projects.map((project) => `${project.code} ${formatHours(project.hours, false)}j`).join(' · ')
  const fill = Math.max(0, Math.min(1, utilisation / 100))

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      title={breakdown || 'Belum ada alokasi'}
      style={{ animationDelay: `${Math.min(staggerIndex * 22, 240)}ms` }}
      className={cx(
        'cell-enter flex w-full flex-col items-start gap-1 rounded-lg border px-2 py-1.5 text-left transition-colors duration-150 ease-[var(--ease-out)]',
        tint,
        isOver ? 'border-bad-100' : isWarm ? 'border-warn-100' : 'border-transparent',
        onClick && 'hover:border-line-strong',
      )}
      aria-label={`${cell.hours} jam, ${utilisation}% utilisasi${isOver ? ', over-allocated' : ''}`}
    >
      <div className="flex w-full items-baseline justify-between gap-1">
        <span className={cx('text-md font-semibold tabular-nums', isOver ? 'text-bad-700' : isWarm ? 'text-warn-700' : 'text-ink-800')}>
          {formatHours(cell.hours, false)}
        </span>
        <span className={cx('text-2xs tabular-nums', isOver ? 'text-bad-600' : 'text-ink-400')}>
          {isEmpty ? '—' : formatPercent(utilisation, 0)}
        </span>
      </div>

      <span className="relative block h-[4px] w-full overflow-hidden rounded-full bg-line/80">
        <span
          className={cx('absolute inset-y-0 left-0 w-full origin-left rounded-full transition-transform duration-500 ease-[var(--ease-out)]', barTone)}
          style={{ transform: `scaleX(${fill})` }}
        />
      </span>
    </button>
  )
}

function AllocateDrawer({
  open,
  onClose,
  engineer,
  engineers,
  weeks,
  projects,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  engineer: CapacityRow
  engineers: CapacityRow[]
  weeks: Array<{ start: string; end: string; label: string }>
  projects: Project[]
  onSaved: () => void
}) {
  const toast = useToast()
  const [projectId, setProjectId] = useState(String(projects[0]?.id ?? ''))
  const [userId, setUserId] = useState(String(engineer.user_id))
  const [hours, setHours] = useState(12)
  const [startDate, setStartDate] = useState(weeks[0]?.start ?? startOfWeek())
  const [endDate, setEndDate] = useState(weeks[weeks.length - 1]?.end ?? addWeeks(startOfWeek(), 4))
  const [guard, setGuard] = useState<GuardResult | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const requestId = useRef(0)

  const activeEngineer = engineers.find((row) => row.user_id === Number(userId)) ?? engineer

  useEffect(() => {
    if (!open || !projectId) return
    const id = ++requestId.current
    setPreviewing(true)
    setPreviewError(null)

    const timer = window.setTimeout(async () => {
      try {
        const result = await api.post<{ guard: GuardResult }>('/allocations', {
          project_id: Number(projectId),
          user_id: Number(userId),
          allocated_hours_per_week: hours,
          start_date: startDate,
          end_date: endDate,
          preview: true,
        })
        if (requestId.current === id) setGuard(result.guard)
      } catch (error) {
        if (requestId.current === id) {
          setPreviewError(error instanceof ApiError ? error.message : errorMessage(error))
        }
      } finally {
        if (requestId.current === id) setPreviewing(false)
      }
    }, 350)

    return () => window.clearTimeout(timer)
  }, [open, projectId, userId, hours, startDate, endDate])

  const project = projects.find((item) => String(item.id) === projectId)
  const over = guard?.over_allocated ?? false

  async function save(confirmOverride: boolean) {
    setSaving(true)
    try {
      await api.post('/allocations', {
        project_id: Number(projectId),
        user_id: Number(userId),
        allocated_hours_per_week: hours,
        start_date: startDate,
        end_date: endDate,
        confirm_override: confirmOverride,
      })
      toast.push({
        tone: confirmOverride ? 'warn' : 'ok',
        title: confirmOverride ? 'Alokasi disimpan dengan override' : 'Alokasi tersimpan',
        description: confirmOverride
          ? 'Over-allocation tercatat pada audit log dan terlihat oleh executive.'
          : 'Utilisasi engineer masih dalam kapasitas.',
      })
      onSaved()
    } catch (error) {
      if (error instanceof ApiError) {
        setGuard(error.guard ?? guard)
        setPreviewError(error.message)
      } else {
        setPreviewError(errorMessage(error))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Alokasi resource"
      description="Capacity Guard berjalan otomatis pada setiap perubahan."
      width={520}
      kicker={
        <span className="flex items-center gap-1.5">
          <Badge tone="brand">Capacity Guard</Badge>
          <span className="text-xs text-ink-400">preview langsung</span>
        </span>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs leading-snug text-ink-400">
            {over ? 'Simpan dengan override akan tercatat di audit log.' : 'Alokasi akan muncul di matriks & roster proyek.'}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" onClick={onClose}>Batal</Button>
            <Button
              variant={over ? 'danger' : 'primary'}
              onClick={() => void save(over)}
              loading={saving}
              disabled={previewing || !guard}
            >
              {over ? 'Simpan dengan override' : 'Simpan alokasi'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Project" required>
          <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            {projects.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} — {item.name}
              </option>
            ))}
          </Select>
        </Field>

        <FormGrid>
          <Field label="Engineer" required>
            <div className="flex items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-3 py-2">
              <Avatar name={activeEngineer.name} size="xs" />
              <span className="min-w-0 flex-1 truncate text-sm text-ink-800">{activeEngineer.name}</span>
              <span className="text-xs tabular-nums text-ink-400">
                {formatHours(activeEngineer.weekly_capacity_hours, false)} j
              </span>
            </div>
          </Field>
          <Field label="Jam per minggu" required hint={`Kapasitas engineer ini: ${formatHours(activeEngineer.weekly_capacity_hours, false)} jam`}>
            <Input type="number" min={0.5} max={60} step={0.5} value={hours} onChange={(event) => setHours(Number(event.target.value))} suffix="jam" />
          </Field>
        </FormGrid>

        <FormGrid>
          <Field label="Mulai">
            <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field label="Selesai">
            <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </Field>
        </FormGrid>

        {previewError && !guard && (
          <div className="flex items-start gap-2 rounded-lg border border-bad-100 bg-bad-50 px-3 py-2">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-bad-600" />
            <p className="text-sm leading-snug text-bad-700">{previewError}</p>
          </div>
        )}

        {guard && (
          <div className="space-y-3">
            <div className={cx('rounded-xl border p-3', over ? 'border-bad-100 bg-bad-50/70' : 'border-ok-100 bg-ok-50/60')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={cx('text-xs font-semibold uppercase tracking-[0.08em]', over ? 'text-bad-700' : 'text-ok-700')}>
                    {over ? 'Over-allocation terdeteksi' : 'Dalam kapasitas'}
                  </p>
                  <p className="mt-1 text-sm leading-snug text-ink-600">
                    {over
                      ? `Total ${formatHours(guard.weeks[0]?.total_hours, false)} jam pada minggu terberat — kelebihan ${guard.excess_hours.toFixed(1)} jam dari kapasitas ${formatHours(guard.user.weekly_capacity_hours, false)} jam.`
                      : `Setelah alokasi, utilisasi tertinggi ${formatPercent(guard.utilisation)} (${guard.status.replace('_', ' ')}).`}
                  </p>
                </div>
                <span
                  className={cx(
                    'shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                    over ? 'bg-bad-500 text-white' : 'bg-ok-500 text-white',
                  )}
                >
                  {formatPercent(guard.utilisation, 0)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {guard.weeks.slice(0, 4).map((week) => {
                  const percent = Math.min(100, (week.total_hours / Math.max(1, week.capacity_hours)) * 100)
                  return (
                    <div key={week.week_start} className="rounded-md border border-line/80 bg-surface px-1.5 py-1">
                      <p className="text-2xs tabular-nums text-ink-400">{week.week_label.split(' ')[0]}</p>
                      <p className="text-xs font-semibold tabular-nums text-ink-800">{formatHours(week.total_hours, false)}</p>
                      <ProgressBar value={percent} tone={week.total_hours > week.capacity_hours ? 'bad' : 'ok'} height={3} className="mt-1" />
                    </div>
                  )
                })}
              </div>
            </div>

            {over && guard.alternatives.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">
                  <UserRound className="size-3" strokeWidth={2} /> Rekomendasi engineer dengan kapasitas
                </p>
                <ul className="space-y-1.5">
                  {guard.alternatives.map((alternative) => (
                    <li key={alternative.user_id}>
                      <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2">
                        <Avatar name={alternative.name} size="xs" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink-800">{alternative.name}</p>
                          <p className="text-2xs tabular-nums text-ink-400">
                            {formatHours(alternative.allocated_hours, false)}/{formatHours(alternative.capacity_hours, false)} j · sisa{' '}
                            {formatHours(alternative.available_hours, false)} j
                            {alternative.same_department ? ' · satu divisi' : ' · divisi lain'}
                          </p>
                        </div>
                        <Tip label="Pindahkan alokasi ke engineer ini">
                          <button
                            type="button"
                            onClick={() => {
                              const target = guard.alternatives.find((item) => item.user_id === alternative.user_id)
                              if (target) setUserId(String(target.user_id))
                            }}
                            className="rounded-md border border-line px-1.5 py-1 text-2xs font-medium text-ink-600 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                          >
                            Pilih
                          </button>
                        </Tip>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-line bg-surface-muted px-3 py-2">
              <p className="text-xs leading-relaxed text-ink-500">
                {project?.code} · {project?.name}
                <br />
                Alokasi {formatHours(hours, false)} jam/minggu untuk {activeEngineer.name.split(' ')[0]} pada {formatDateShort(startDate)} –{' '}
                {formatDateShort(endDate)}.
              </p>
            </div>
          </div>
        )}

        {previewing && !guard && (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm text-ink-500">
            <RefreshCw className="size-3 animate-spin" /> Menjalankan Capacity Guard…
          </div>
        )}
      </div>
    </Drawer>
  )
}

function OverrideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Riwayat override alokasi"
      description="Setiap override over-allocation tercatat pada audit log yang tidak dapat diubah."
      width={520}
    >
      <div className="space-y-2 text-sm leading-relaxed text-ink-600">
        <p>
          Override terjadi ketika seorang PM tetap menyimpan alokasi yang melewati 100% kapasitas. Sistem menyimpan flag{' '}
          <span className="font-mono text-xs text-ink-800">is_override = true</span> dan menulis baris audit{' '}
          <span className="font-mono text-xs text-ink-800">allocation.over_allocation_override</span> berisi total jam,
          utilisasi, dan kelebihan jam.
        </p>
        <ul className="space-y-1.5 rounded-lg border border-line bg-surface-muted p-3">
          <li className="flex items-center gap-2">
            <CalendarRange className="size-3.5 text-ink-400" />
            Dua engineer pada dataset demo sudah melewati kapasitas (Arif 105%, Sinta 110%).
          </li>
          <li className="flex items-center gap-2">
            <Trash2 className="size-3.5 text-ink-400" />
            Alokasi dapat diakhiri kapan pun; penghapusan juga meninggalkan jejak audit.
          </li>
        </ul>
        <p className="text-xs text-ink-400">
          Buka halaman Audit Log untuk melihat detail nilai lama dan baru per entri.
        </p>
      </div>
    </Modal>
  )
}
