import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, CircleAlert, Download, RefreshCw } from 'lucide-react'
import { api, downloadPortfolioCsv, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useToast } from '../lib/toast'
import type { AuditLog, DashboardPayload, Kpi } from '../lib/types'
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
import { Avatar, Badge, Button, EmptyState, Panel, PanelHeader, ProgressBar, SkeletonBlock, TableSkeleton } from '../components/ui/core'
import { HealthPill } from '../components/StatusPills'
import { BurnChart } from '../components/charts/BurnChart'
import { TrendChart } from '../components/charts/TrendChart'

export function DashboardPage() {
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
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-ink-500">
            Snapshot <span className="font-medium text-ink-700">{formatDate(new Date().toISOString())}</span> · burn dihitung
            hanya dari timesheet <span className="font-medium text-ink-700">approved</span>
          </p>
          <Badge tone="neutral">Approved timesheets only</Badge>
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

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(310px,1fr)]">
        <div className="min-w-0 space-y-4">
          <KpiRail data={data} />
          <Panel>
            <PanelHeader
              title="Budget vs Actual Burn per Active Project"
              description="Tiga seri per proyek: pagu anggaran, burn aktual hasil timesheet approved, dan progres task."
              meta={<Badge tone="neutral">{data.projects.length} proyek</Badge>}
            />
            <BurnChart
              projects={data.projects}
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

          <CapacityAttention data={data} onOpen={() => navigate('/capacity')} />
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
  const utilization = kpi(data.kpis, 'avg_utilization')
  const active = kpi(data.kpis, 'active_projects')
  const overloaded = kpi(data.kpis, 'over_allocated_staff')

  return (
    <Panel className="overflow-hidden">
      <div className="grid grid-cols-3 divide-x divide-line lg:grid-cols-[1.55fr_1fr_1fr_1fr]">
        <div className="col-span-3 border-b border-line p-4 lg:col-span-1 lg:border-b-0">
          <p className="meta-label">Portfolio burn rate</p>
          <p className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-semibold leading-none tracking-[-0.035em] tabular-nums text-ink-900">
              {formatPercent(cost.value)}
            </span>
            <span className="text-xs text-ink-400">dari anggaran</span>
          </p>

          <div className="mt-4">
            <ProgressBar
              value={cost.value}
              tone={cost.value > 100 ? 'bad' : cost.value >= 85 ? 'warn' : 'brand'}
              height={6}
              marker={data.totals.hours_burn_pct}
            />
            <div className="mt-2 flex items-center justify-between gap-2 text-2xs text-ink-400">
              <span className="tabular-nums">
                {formatIDR(data.totals.actual_cost, { compact: true })} dari {formatIDR(data.totals.budget_amount, { compact: true })}
              </span>
              <span className="whitespace-nowrap tabular-nums">jam {formatPercent(data.totals.hours_burn_pct)}</span>
            </div>
          </div>
        </div>

        <KpiCell label="Proyek aktif" value={`${active.value}`} hint={active.hint} />
        <KpiCell label="Utilisasi tim" value={formatPercent(utilization.value)} hint={utilization.hint} />
        <KpiCell
          label="Over-allocated"
          value={`${overloaded.value}`}
          hint={overloaded.hint}
          tone={overloaded.value > 0 ? 'warn' : 'ok'}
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
        <table className="w-full min-w-[600px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface-muted/60">
              {['Proyek & Klien', 'PM', 'Jam / anggaran', 'Burn', 'Kesehatan'].map((header) => (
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
                  <td className="whitespace-nowrap px-3 py-2.5 text-sm text-ink-600">{project.manager_name ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="text-sm font-medium tabular-nums text-ink-800">
                      {formatHours(project.approved_hours, false)} / {formatHours(project.budget_hours, false)} j
                    </span>
                    <p className="text-2xs tabular-nums text-ink-400">
                      {formatIDR(project.budget_amount, { compact: true })} · aktual {formatIDR(project.actual_cost, { compact: true })}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <ProgressBar
                        value={project.burn_rate_pct}
                        tone={project.health_status === 'over_budget' ? 'bad' : project.health_status === 'at_risk' ? 'warn' : 'ok'}
                        height={5}
                        className="w-14"
                      />
                      <span className={cx('text-xs font-medium tabular-nums', project.burn_rate_pct > 100 ? 'text-bad-700' : 'text-ink-700')}>
                        {formatPercent(project.burn_rate_pct, 0)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-2xs tabular-nums text-ink-400">progres {formatPercent(project.progress_pct, 0)}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <HealthPill status={project.health_status} />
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

function CapacityAttention({ data, onOpen }: { data: DashboardPayload; onOpen: () => void }) {
  const attention = data.capacity.attention

  return (
    <Panel>
      <PanelHeader
        title="Team Capacity Alerts"
        description="Deteksi Capacity Guard: beban > 100% kapasitas mingguan"
        meta={
          <Badge tone={attention.length > 0 ? 'bad' : 'ok'} dot>
            {attention.length} critical
          </Badge>
        }
        actions={
          <button type="button" onClick={onOpen} className="text-xs font-medium text-brand-600 hover:text-brand-700">
            Matriks
          </button>
        }
      />
      <ul className="divide-y divide-line/80">
        {attention.map((item) => (
          <li key={item.user_id} className="px-4 py-3">
            <div className="flex items-start gap-2.5">
              <Avatar name={item.name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-ink-900">{item.name}</p>
                  <Badge tone="bad">
                    {formatHours(item.peak_hours, false)}h / {formatHours(item.capacity_hours, false)}h (
                    {formatPercent(item.peak_utilisation, 0)})
                  </Badge>
                </div>
                <p className="mt-0.5 text-2xs text-ink-400">
                  {item.department ?? '—'} · {item.weeks_over} minggu over
                </p>
                <p className="mt-1 truncate text-2xs text-ink-500" title={item.projects.map((p) => `${p.code} (${p.hours}h)`).join(' + ')}>
                  {item.projects.map((p) => `${p.code} (${p.hours}h)`).join(' + ')}
                  <span className="ml-1 font-medium text-bad-600">Kelebihan +{item.excess_hours}h</span>
                </p>
                {item.suggestion && (
                  <p className="mt-0.5 truncate text-2xs text-ink-500">
                    Saran: alihkan ke {item.suggestion.name} ({formatHours(item.suggestion.available_hours, false)}h tersedia)
                  </p>
                )}
                <button
                  type="button"
                  onClick={onOpen}
                  className="mt-1.5 rounded-md border border-line px-1.5 py-0.5 text-2xs font-medium text-ink-600 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                >
                  Tinjau alokasi
                </button>
              </div>
            </div>
          </li>
        ))}
        {attention.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-ink-400">Semua engineer berada dalam kapasitas.</li>
        )}
      </ul>
    </Panel>
  )
}

function auditDescription(log: AuditLog): string {
  const values = log.new_values ?? {}
  const old = log.old_values ?? {}

  if (log.action === 'timesheet.approved') {
    const hours = Number(values.hours_logged ?? 0)
    const cost = Number(values.cost_snapshot ?? 0)
    return `${hours} jam disetujui · ${cost > 0 ? formatIDR(cost) : 'cost snapshot dikunci'}`
  }
  if (log.action === 'timesheet.rejected') {
    return String(values.rejection_note ?? 'Ditolak dengan catatan PM')
  }
  if (log.action === 'allocation.created' || log.action === 'allocation.over_allocation_override') {
    const util = values.utilisation_after
    const excess = Number(values.excess_hours ?? 0)
    const base = `${values.project_code ?? 'Alokasi'} · ${values.allocated_hours_per_week ?? 0} jam/minggu`
    if (!util) return base
    return `${base} · utilisasi ${formatPercent(Number(util))}${excess > 0 ? ` (+${excess} jam)` : ''}`
  }
  if (log.action === 'allocation.deleted') {
    return `${values.project_id ? 'Proyek #' + values.project_id : 'Alokasi'} · ${values.allocated_hours_per_week ?? 0} jam/minggu dihapus`
  }
  if (log.action === 'task.status_changed') {
    return `${values.code ?? 'Task'}: ${String(old.status ?? '—')} → ${String(values.status ?? '—')}`
  }
  if (log.action === 'project.updated') {
    return `Status ${String(values.status ?? '—')} · kesehatan ${String(values.health_status ?? '—')}`
  }
  if (log.action === 'project.created') {
    return `${values.code ?? 'Proyek'} · ${values.name ?? ''}`
  }

  return log.entity_type + ' #' + log.entity_id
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
                <p className="truncate text-2xs text-ink-500">{auditDescription(log)}</p>
                <p className="truncate text-2xs text-ink-400">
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
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(310px,1fr)]">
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
