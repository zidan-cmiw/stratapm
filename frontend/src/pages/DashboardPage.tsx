import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, CircleAlert, Download, RefreshCw } from 'lucide-react'
import { api, downloadPortfolioCsv, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useToast } from '../lib/toast'
import type { DashboardPayload, Kpi } from '../lib/types'
import {
  actionLabel,
  actionTone,
  formatDate,
  formatHours,
  formatIDR,
  formatPercent,
  relativeTime,
} from '../lib/format'
import { cx } from '../lib/cx'
import { Badge, Button, EmptyState, Panel, PanelHeader, ProgressBar, SkeletonBlock, TableSkeleton } from '../components/ui/core'
import { HealthPill } from '../components/StatusPills'
import { BurnChart } from '../components/charts/BurnChart'
import { TrendChart } from '../components/charts/TrendChart'

type Metric = 'hours' | 'cost'

export function DashboardPage() {
  const [metric, setMetric] = useState<Metric>('hours')
  const [exporting, setExporting] = useState(false)
  const { data, loading, error, reload } = useQuery<DashboardPayload>(
    () => api.get<DashboardPayload>('/dashboard/executive'),
    [],
  )
  const navigate = useNavigate()
  const toast = useToast()

  async function onExport() {
    setExporting(true)
    try {
      const filename = await downloadPortfolioCsv()
      toast.push({ tone: 'ok', title: 'Laporan CSV diunduh', description: filename })
    } catch (err) {
      toast.push({ tone: 'error', title: 'Gagal mengekspor laporan', description: errorMessage(err) })
    } finally {
      setExporting(false)
    }
  }

  if (loading && !data) {
    return <DashboardSkeleton />
  }

  if (error && !data) {
    return (
      <Panel>
        <EmptyState
          icon={CircleAlert}
          title="Dashboard tidak dapat dimuat"
          description={error}
          action={<Button variant="secondary" icon={RefreshCw} onClick={reload}>Coba lagi</Button>}
        />
      </Panel>
    )
  }

  if (!data) return null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-500">
            Snapshot <span className="font-medium text-ink-700">{formatDate(new Date().toISOString())}</span> · burn dihitung
            hanya dari timesheet <span className="font-medium text-ink-700">approved</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={reload} loading={loading}>
            Segarkan
          </Button>
          <Button variant="secondary" size="sm" icon={Download} onClick={onExport} loading={exporting}>
            Ekspor CSV
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(320px,1fr)]">
        <div className="min-w-0 space-y-4">
          <KpiRail data={data} />
          <Panel>
            <PanelHeader
              title="Budget vs Actual Burn"
              description="Baris diurutkan dari burn tertinggi. Tanda vertikal menunjukkan progres task."
              actions={
                <div className="flex rounded-lg border border-line bg-canvas p-0.5">
                  {(['hours', 'cost'] as Metric[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setMetric(option)}
                      className={cx(
                        'rounded-[6px] px-2 py-1 text-xs font-medium capitalize transition',
                        metric === option ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800',
                      )}
                    >
                      {option === 'hours' ? 'Jam' : 'Biaya'}
                    </button>
                  ))}
                </div>
              }
            />
            <BurnChart
              projects={data.projects}
              metric={metric}
              onSelect={(project) => navigate(`/projects/${project.project_id}`)}
            />
          </Panel>

          <HealthTable data={data} />
        </div>

        <div className="min-w-0 space-y-4">
          <Panel>
            <PanelHeader
              title="Laju Burn Biaya"
              description="Akumulasi biaya approved per minggu"
              meta={<Badge tone="neutral">6 minggu</Badge>}
            />
            <div className="px-4 pb-3 pt-4">
              <TrendChart points={data.trend} />
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line/70 pt-3">
                <MiniStat label="Total 6 mgg" value={formatIDR(data.trend.reduce((sum, point) => sum + point.cost, 0), { compact: true })} />
                <MiniStat label="Rata-rata" value={formatIDR(data.trend.reduce((sum, point) => sum + point.cost, 0) / Math.max(1, data.trend.length), { compact: true })} />
                <MiniStat label="Sisa anggaran" value={formatIDR(data.totals.remaining_amount, { compact: true })} />
              </div>
            </div>
          </Panel>

          <CapacityAlerts data={data} onOpen={() => navigate('/capacity')} />
          <AuditFeed data={data} onOpen={() => navigate('/audit')} />
        </div>
      </div>
    </div>
  )
}

function kpi(data: Kpi[], key: string): Kpi {
  return data.find((item) => item.key === key) ?? { key, label: key, value: 0, unit: '', hint: '' }
}

function KpiRail({ data }: { data: DashboardPayload }) {
  const cost = kpi(data.kpis, 'cost_burn')
  const hours = kpi(data.kpis, 'hours_burn')
  const active = kpi(data.kpis, 'active_projects')
  const risky = kpi(data.kpis, 'projects_at_risk')

  return (
    <Panel className="overflow-hidden">
      <div className="grid grid-cols-3 divide-x divide-line lg:grid-cols-[1.6fr_1fr_0.9fr_0.9fr]">
        <div className="col-span-3 border-b border-line p-4 lg:col-span-1 lg:border-b-0">
          <p className="meta-label">Cost burn portofolio</p>
          <p className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold leading-none tracking-[-0.035em] tabular-nums text-ink-900">
              {formatPercent(cost.value)}
            </span>
            <span className="text-xs text-ink-400">dari anggaran</span>
          </p>

          <div className="mt-4">
            <ProgressBar value={cost.value} tone={cost.value > 100 ? 'bad' : cost.value >= 85 ? 'warn' : 'brand'} height={6} marker={hours.value} />
            <div className="mt-2 flex items-center justify-between gap-2 text-2xs text-ink-400">
              <span className="tabular-nums">
                {formatIDR(data.totals.actual_cost, { compact: true })} dari {formatIDR(data.totals.budget_amount, { compact: true })}
              </span>
              <span className="whitespace-nowrap tabular-nums">jam {formatPercent(hours.value)}</span>
            </div>
          </div>
        </div>

        <KpiCell label="Hours burn" value={formatPercent(hours.value)} hint={hours.hint} />
        <KpiCell label="Proyek aktif" value={`${active.value}`} hint={active.hint} />
        <KpiCell
          label="Proyek berisiko"
          value={`${risky.value}`}
          hint={risky.hint}
          tone={risky.value > 0 ? 'warn' : 'ok'}
        />
      </div>
    </Panel>
  )
}

function KpiCell({
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  label: string
  value: string
  hint: string
  tone?: 'neutral' | 'warn' | 'ok'
}) {
  return (
    <div className="border-b border-line p-4 last:border-b-0 lg:border-b-0">
      <div className="flex items-center gap-1.5">
        <p className="meta-label">{label}</p>
        {tone !== 'neutral' && (
          <span className={cx('size-1.5 rounded-full', tone === 'warn' ? 'bg-warn-500' : 'bg-ok-500')} aria-hidden="true" />
        )}
      </div>
      <p className="mt-2 text-xl font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink-900">{value}</p>
      <p className="mt-1.5 text-2xs leading-snug text-ink-400">{hint}</p>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-2xs uppercase tracking-[0.06em] text-ink-400">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink-800">{value}</p>
    </div>
  )
}

function HealthTable({ data }: { data: DashboardPayload }) {
  const navigate = useNavigate()
  const rows = useMemo(() => [...data.projects].sort((a, b) => b.burn_rate_pct - a.burn_rate_pct), [data.projects])

  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title="Kesehatan Portofolio"
        description="Status diturunkan dari formula burn rate report: Over Budget, At Risk, On Track."
        meta={
          <div className="flex items-center gap-1.5">
            <Badge tone="ok">{data.totals.on_track} on track</Badge>
            <Badge tone="warn">{data.totals.at_risk} at risk</Badge>
            <Badge tone="bad">{data.totals.over_budget} over</Badge>
          </div>
        }
      />

            <ul className="divide-y divide-line/80 sm:hidden">
        {rows.map((project) => (
          <li key={project.project_id}>
            <button
              type="button"
              onClick={() => navigate(`/projects/${project.project_id}`)}
              className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 active:bg-canvas"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-md font-medium text-ink-900">{project.name}</span>
                <span className="mt-0.5 block font-mono text-2xs text-ink-400">{project.code}</span>
                <span className="mt-2 flex items-center gap-2">
                  <ProgressBar value={project.progress_pct} tone="brand" height={5} className="w-16" />
                  <span className="whitespace-nowrap text-2xs tabular-nums text-ink-500">{formatPercent(project.progress_pct, 0)} progres</span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs tabular-nums text-ink-400">
                  <span className={project.hours_burn_pct > 100 ? 'font-medium text-bad-700' : ''}>
                    burn {formatPercent(project.hours_burn_pct)}
                  </span>
                  <span className="h-2.5 w-px bg-line" aria-hidden="true" />
                  <span>anggaran {formatIDR(project.budget_amount, { compact: true })}</span>
                  <span className="h-2.5 w-px bg-line" aria-hidden="true" />
                  <span>aktual {formatIDR(project.actual_cost, { compact: true })}</span>
                </span>
              </span>
              <HealthPill status={project.health_status} />
            </button>
          </li>
        ))}
      </ul>
<div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface-muted/60">
              {['Proyek', 'Kesehatan', 'Progres task', 'Burn jam', 'Anggaran biaya'].map((header) => (
                <th key={header} className="whitespace-nowrap px-3 py-2 text-2xs font-medium uppercase tracking-[0.08em] text-ink-400">
                  {header}
                </th>
              ))}
              <th className="w-7" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/80">
            {rows.map((project) => {
              const open = () => navigate(`/projects/${project.project_id}`)
              return (
                <tr
                  key={project.project_id}
                  className="row-hover cursor-pointer focus-visible:bg-surface-muted"
                  onClick={open}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      open()
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`Buka proyek ${project.name}`}
                >
                  <td className="px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-md font-medium text-ink-800">{project.name}</p>
                      <p className="truncate font-mono text-2xs text-ink-400">
                        {project.code} · {project.client_name}
                      </p>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <HealthPill status={project.health_status} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={project.progress_pct} tone="brand" height={5} className="w-14" />
                      <span className="text-xs tabular-nums text-ink-600">{formatPercent(project.progress_pct, 0)}</span>
                    </div>
                    <p className="mt-0.5 text-2xs tabular-nums text-ink-400">
                      {project.done_tasks}/{project.total_tasks} task
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className={cx('text-sm font-medium tabular-nums', project.hours_burn_pct > 100 ? 'text-bad-700' : 'text-ink-800')}>
                      {formatPercent(project.hours_burn_pct)}
                    </span>
                    <p className="text-2xs tabular-nums text-ink-400">
                      {formatHours(project.approved_hours, false)} / {formatHours(project.budget_hours, false)} j
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="text-sm font-medium tabular-nums text-ink-800">
                      {formatIDR(project.budget_amount, { compact: true })}
                    </span>
                    <p className="text-2xs tabular-nums text-ink-400">
                      aktual {formatIDR(project.actual_cost, { compact: true })} · {formatPercent(project.cost_burn_pct, 0)}
                    </p>
                  </td>
                  <td className="px-2">
                    <ChevronRight className="size-3.5 text-ink-300" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function CapacityAlerts({ data, onOpen }: { data: DashboardPayload; onOpen: () => void }) {
  const alerts = data.capacity.alerts

  const grouped = useMemo(() => {
    const map = new Map<number, { user_id: number; name: string; department: string | null; weeks: number; peak: number; excess: number; hours: number; capacity: number }>()

    alerts.forEach((alert) => {
      const current = map.get(alert.user_id)
      if (!current) {
        map.set(alert.user_id, {
          user_id: alert.user_id,
          name: alert.user_name,
          department: alert.department,
          weeks: 1,
          peak: alert.utilisation,
          excess: alert.excess_hours,
          hours: alert.hours,
          capacity: alert.capacity,
        })
      } else {
        current.weeks += 1
        current.peak = Math.max(current.peak, alert.utilisation)
        current.excess = Math.max(current.excess, alert.excess_hours)
      }
    })

    return Array.from(map.values()).sort((a, b) => b.peak - a.peak)
  }, [alerts])

  return (
    <Panel>
      <PanelHeader
        title="Peringatan Kapasitas"
        description={`${data.capacity.summary.over_allocated_engineers} engineer melewati 100% kapasitas mingguan`}
        meta={<Badge tone={grouped.length > 0 ? 'bad' : 'ok'} dot>{grouped.length} engineer</Badge>}
        actions={
          <button type="button" onClick={onOpen} className="text-xs font-medium text-brand-600 hover:text-brand-700">
            Matriks
          </button>
        }
      />
      <ul className="divide-y divide-line/80">
        {grouped.slice(0, 3).map((alert) => (
          <li key={alert.user_id}>
            <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-canvas">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-bad-100 bg-bad-50 font-mono text-2xs font-semibold text-bad-600">
                {Math.round(alert.peak)}%
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink-800">{alert.name}</span>
                <span className="block text-xs tabular-nums text-ink-400">
                  {alert.weeks} minggu over · puncak {formatHours(alert.hours, false)}/{formatHours(alert.capacity, false)} j
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium tabular-nums text-bad-600">+{alert.excess.toFixed(1)} j</span>
            </button>
          </li>
        ))}
        {grouped.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-ink-400">Semua engineer berada dalam kapasitas.</li>
        )}
      </ul>
    </Panel>
  )
}

function AuditFeed({ data, onOpen }: { data: DashboardPayload; onOpen: () => void }) {
  return (
    <Panel>
      <PanelHeader
        title="Audit Trail Terbaru"
        description="Append-only — tanpa endpoint ubah atau hapus"
        actions={
          <button type="button" onClick={onOpen} className="text-xs font-medium text-brand-600 hover:text-brand-700">
            Semua
          </button>
        }
      />
      <ul className="divide-y divide-line/70">
        {data.recent_audit.slice(0, 5).map((log) => {
          const tone = actionTone(log.action)
          return (
            <li key={log.id} className="flex items-start gap-2.5 px-4 py-2.5">
              <span
                className={cx(
                  'mt-1.5 size-1.5 shrink-0 rounded-full',
                  tone === 'ok' && 'bg-ok-500',
                  tone === 'warn' && 'bg-warn-500',
                  tone === 'bad' && 'bg-bad-500',
                  tone === 'brand' && 'bg-brand-500',
                )}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-800">{actionLabel(log.action)}</p>
                <p className="truncate text-xs text-ink-400">
                  {log.actor?.name ?? 'Sistem'} · {relativeTime(log.created_at)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-3 w-64" />
        <SkeletonBlock className="h-8 w-40" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Panel className="grid grid-cols-4 gap-4 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <SkeletonBlock className="h-2.5 w-20" />
                <SkeletonBlock className="h-7 w-24" />
                <SkeletonBlock className="h-2 w-28" />
              </div>
            ))}
          </Panel>
          <Panel>
            <div className="border-b border-line px-4 py-3.5">
              <SkeletonBlock className="h-3 w-40" />
            </div>
            <div className="space-y-4 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonBlock key={index} className="h-9 w-full" />
              ))}
            </div>
          </Panel>
          <Panel>
            <div className="border-b border-line px-4 py-3.5">
              <SkeletonBlock className="h-3 w-44" />
            </div>
            <TableSkeleton rows={5} columns={5} />
          </Panel>
        </div>
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Panel key={index}>
              <div className="border-b border-line px-4 py-3.5">
                <SkeletonBlock className="h-3 w-32" />
              </div>
              <div className="space-y-3 p-4">
                <SkeletonBlock className="h-20 w-full" />
                <SkeletonBlock className="h-3 w-40" />
              </div>
            </Panel>
          ))}
        </div>
      </div>
    </div>
  )
}
