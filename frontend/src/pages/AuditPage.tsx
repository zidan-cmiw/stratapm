import { Fragment, useState } from 'react'
import { ChevronLeft, ChevronRight, Lock, RefreshCw, ScrollText, Search, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import type { AuditLog } from '../lib/types'
import { actionLabel, actionTone, formatDateTime, relativeTime } from '../lib/format'
import { cx } from '../lib/cx'
import { Avatar, Badge, Button, EmptyState, Panel, PanelHeader, SkeletonBlock } from '../components/ui/core'

const ACTION_FILTERS = [
  { value: '', label: 'Semua aksi' },
  { value: 'timesheet.', label: 'Timesheet' },
  { value: 'allocation.', label: 'Alokasi' },
  { value: 'project.', label: 'Proyek' },
  { value: 'milestone.', label: 'Milestone' },
  { value: 'task.', label: 'Task' },
  { value: 'user.', label: 'Pengguna' },
]

const ENTITY_FILTERS = [
  { value: '', label: 'Semua entitas' },
  { value: 'timesheet', label: 'timesheet' },
  { value: 'resource_allocation', label: 'resource_allocation' },
  { value: 'project', label: 'project' },
  { value: 'milestone', label: 'milestone' },
  { value: 'task', label: 'task' },
  { value: 'user', label: 'user' },
]

interface AuditPagePayload {
  items: AuditLog[]
  meta: { current_page: number; last_page: number; per_page: number; total: number; immutable: boolean }
}

export function AuditPage() {
  const [query, setQuery] = useState('')
  const [action, setAction] = useState('')
  const [entity, setEntity] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<number | null>(null)

  const logs = useQuery<AuditPagePayload>(async () => {
    const envelope = await api.getFull<AuditLog[]>('/audit-logs', {
      page,
      per_page: 20,
      q: query || undefined,
      action: action || undefined,
      entity_type: entity || undefined,
    })
    return {
      items: envelope.data,
      meta: envelope.meta as unknown as AuditPagePayload['meta'],
    }
  }, [page, query, action, entity])

  const items = logs.data?.items ?? []
  const meta = logs.data?.meta

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm text-ink-500">
          <Lock className="size-3.5 text-ink-400" strokeWidth={2} />
          Append-only: tidak tersedia endpoint ubah atau hapus. Nilai lama dan baru disimpan sebagai JSONB.
        </p>
        <div className="flex items-center gap-2">
          <Badge tone="ok" dot>
            PostgreSQL trigger aktif
          </Badge>
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={logs.reload} loading={logs.loading}>
            Segarkan
          </Button>
        </div>
      </div>

      <Panel className="overflow-hidden">
        <PanelHeader
          title="Jejak Audit"
          description="Setiap alokasi over-allocation, perubahan status task, dan keputusan timesheet tercatat otomatis."
          meta={<Badge tone="neutral">{meta?.total ?? 0} baris</Badge>}
          actions={
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  value={query}
                  onChange={(event) => {
                    setPage(1)
                    setQuery(event.target.value)
                  }}
                  placeholder="Cari aksi atau entitas…"
                  className="h-7.5 w-[170px] rounded-lg border border-line-strong bg-surface pl-8 pr-2 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
              <select
                value={action}
                onChange={(event) => {
                  setPage(1)
                  setAction(event.target.value)
                }}
                className="h-7.5 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink-700 focus:border-brand-500 focus:outline-none"
                aria-label="Filter aksi"
              >
                {ACTION_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <select
                value={entity}
                onChange={(event) => {
                  setPage(1)
                  setEntity(event.target.value)
                }}
                className="h-7.5 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink-700 focus:border-brand-500 focus:outline-none"
                aria-label="Filter entitas"
              >
                {ENTITY_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        {logs.loading && items.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonBlock key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={ScrollText} title="Belum ada baris audit" description="Lakukan alokasi, approval, atau perubahan status untuk mengisi jejak audit." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-surface-muted/60">
                  {['Waktu', 'Aktor', 'Aksi', 'Entitas', 'Ringkasan perubahan', ''].map((header) => (
                    <th key={header} className="px-4 py-2 text-2xs font-medium uppercase tracking-[0.08em] text-ink-400">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/80">
                {items.map((log) => {
                  const tone = actionTone(log.action)
                  const isOpen = expanded === log.id
                  return (
                    <Fragment key={log.id}>
                      <tr className="row-hover">
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <p className="text-sm tabular-nums text-ink-700">{formatDateTime(log.created_at)}</p>
                          <p className="text-2xs text-ink-400">{relativeTime(log.created_at)}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <Avatar name={log.actor?.name ?? 'Sistem'} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink-800">{log.actor?.name ?? 'Sistem'}</p>
                              <p className="text-2xs uppercase tracking-[0.06em] text-ink-400">{log.actor?.role ?? 'system'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="flex items-center gap-1.5">
                            <span
                              className={cx(
                                'size-1.5 rounded-full',
                                tone === 'ok' && 'bg-ok-500',
                                tone === 'warn' && 'bg-warn-500',
                                tone === 'bad' && 'bg-bad-500',
                                tone === 'brand' && 'bg-brand-500',
                              )}
                            />
                            <span className="text-sm font-medium text-ink-800">{actionLabel(log.action)}</span>
                          </span>
                          <p className="font-mono text-2xs text-ink-400">{log.action}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-mono text-xs text-ink-600">{log.entity_type}</p>
                          <p className="text-2xs tabular-nums text-ink-400">#{log.entity_id}</p>
                        </td>
                        <td className="max-w-[280px] px-4 py-2.5">
                          <p className="truncate text-xs text-ink-500">{summarize(log)}</p>
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setExpanded(isOpen ? null : log.id)}
                            className="text-xs font-medium text-brand-600 hover:text-brand-700"
                          >
                            {isOpen ? 'Tutup' : 'Detail'}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${log.id}-detail`} className="bg-surface-muted/60">                          <td colSpan={6} className="px-4 py-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <p className="meta-label mb-1">Nilai lama</p>
                                <JsonBlock value={log.old_values} tone="old" />
                              </div>
                              <div>
                                <p className="meta-label mb-1">Nilai baru</p>
                                <JsonBlock value={log.new_values} tone="new" />
                              </div>
                            </div>
                            <p className="mt-2 flex items-center gap-1.5 text-2xs text-ink-400">
                              <ShieldCheck className="size-3" /> Baris ini tidak dapat diubah atau dihapus oleh aplikasi maupun database.
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
            <p className="text-xs text-ink-400">
              Halaman {meta.current_page} dari {meta.last_page} · {meta.total} baris
            </p>
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={meta.current_page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Sebelumnya
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconRight={ChevronRight}
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((value) => value + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}

function summarize(log: AuditLog): string {
  const values = log.new_values ?? {}
  const keys = ['code', 'status', 'project_code', 'hours_logged', 'cost_snapshot', 'utilisation_after', 'excess_hours', 'name', 'rejection_note', 'title']
  const parts = keys
    .filter((key) => values[key] !== undefined && values[key] !== null)
    .slice(0, 3)
    .map((key) => `${key}: ${String(values[key]).slice(0, 28)}`)

  return parts.length > 0 ? parts.join(' · ') : '—'
}

function JsonBlock({ value, tone }: { value: Record<string, unknown> | null; tone: 'old' | 'new' }) {
  if (!value || Object.keys(value).length === 0) {
    return <p className="rounded-md border border-dashed border-line px-2 py-1.5 text-xs text-ink-300">tidak ada nilai</p>
  }

  return (
    <dl className="space-y-0.5 rounded-md border border-line bg-surface px-2 py-1.5">
      {Object.entries(value).map(([key, raw]) => (
        <div key={key} className="flex items-baseline justify-between gap-3">
          <dt className="font-mono text-2xs text-ink-400">{key}</dt>
          <dd className={cx('truncate font-mono text-2xs', tone === 'old' ? 'text-ink-400 line-through decoration-ink-300' : 'text-ink-800')}>
            {String(raw).slice(0, 60)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
