import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CircleAlert, Plus, RefreshCw, Search } from 'lucide-react'
import { api, ApiError, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import type { Project, ProjectStatus } from '../lib/types'
import {
  formatDateShort,
  formatHours,
  formatIDR,
  formatPercent,
  PROJECT_STATUS_LABEL,
} from '../lib/format'
import { cx } from '../lib/cx'
import { Badge, Button, EmptyState, Panel, PanelHeader, ProgressBar, SkeletonBlock } from '../components/ui/core'
import { FormGrid, Field, Input, Select } from '../components/ui/form'
import { Modal } from '../components/ui/overlay'
import { HealthPill } from '../components/StatusPills'

type Filter = 'all' | ProjectStatus | 'at_risk' | 'over_budget'

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'active', label: 'Active' },
  { key: 'planning', label: 'Planning' },
  { key: 'at_risk', label: 'At Risk' },
  { key: 'over_budget', label: 'Over Budget' },
  { key: 'completed', label: 'Completed' },
]

export function ProjectsPage() {
  const { user, hasRole } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'code' | 'burn' | 'due'>('code')
  const [showCreate, setShowCreate] = useState(false)

  const projects = useQuery<Project[]>(() => api.get<Project[]>('/projects'), [])
  const canManage = hasRole('executive', 'pm')

  const rows = useMemo(() => {
    const list = projects.data ?? []
    const filtered = list.filter((project) => {
      const matchesFilter =
        filter === 'all'
          ? true
          : filter === 'at_risk' || filter === 'over_budget'
            ? project.health_status === filter
            : project.status === filter

      const term = query.trim().toLowerCase()
      const matchesQuery =
        term === '' ||
        project.name.toLowerCase().includes(term) ||
        project.code.toLowerCase().includes(term) ||
        project.client_name.toLowerCase().includes(term)

      return matchesFilter && matchesQuery
    })

    return filtered.sort((a, b) => {
      if (sort === 'burn') return (b.burn?.burn_rate_pct ?? 0) - (a.burn?.burn_rate_pct ?? 0)
      if (sort === 'due') return a.end_date.localeCompare(b.end_date)
      return a.code.localeCompare(b.code)
    })
  }, [projects.data, filter, query, sort])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((item) => {
            const count =
              item.key === 'all'
                ? (projects.data?.length ?? 0)
                : (projects.data ?? []).filter((project) =>
                    item.key === 'at_risk' || item.key === 'over_budget'
                      ? project.health_status === item.key
                      : project.status === item.key,
                  ).length

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={cx(
                  'flex h-7.5 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition',
                  filter === item.key
                    ? 'border-shell-900 bg-shell-900 text-white'
                    : 'border-line bg-surface text-ink-600 hover:border-line-strong hover:text-ink-900',
                )}
              >
                {item.label}
                <span className={cx('tabular-nums', filter === item.key ? 'text-white/60' : 'text-ink-400')}>{count}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari proyek, kode, atau klien…"
              className="h-8 w-[220px] rounded-lg border border-line-strong bg-surface pl-8 pr-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <div className="relative">
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as typeof sort)}
              className="h-8 appearance-none rounded-lg border border-line-strong bg-surface pl-2.5 pr-7 text-sm text-ink-700 focus:border-brand-500 focus:outline-none"
              aria-label="Urutkan proyek"
            >
              <option value="code">Urut: kode</option>
              <option value="burn">Urut: burn tertinggi</option>
              <option value="due">Urut: tenggat terdekat</option>
            </select>
            <svg
              className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-ink-400"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path d="M6 8l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {canManage && (
            <Button variant="primary" size="sm" icon={Plus} onClick={() => setShowCreate(true)}>
              Proyek baru
            </Button>
          )}
        </div>
      </div>

      {projects.error && (
        <Panel>
          <EmptyState
            icon={CircleAlert}
            title="Daftar proyek gagal dimuat"
            description={projects.error}
            action={<Button icon={RefreshCw} onClick={projects.reload}>Coba lagi</Button>}
          />
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <PanelHeader
          title={user?.role === 'member' ? 'Proyek yang melibatkan Anda' : 'Seluruh proyek'}
          description={
            user?.role === 'member'
              ? 'Daftar difilter RBAC: hanya proyek dengan alokasi, task, atau timesheet Anda.'
              : 'Angka burn diambil dari timesheet approved; progres dari rasio task done.'
          }
          meta={<Badge tone="neutral">{rows.length} proyek</Badge>}
        />

        {projects.loading && !projects.data ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonBlock key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Search}
            title="Tidak ada proyek yang cocok"
            description="Ubah kata kunci atau filter status untuk melihat proyek lain."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setFilter('all')
                  setQuery('')
                }}
              >
                Reset filter
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line/80">
            {rows.map((project) => (
              <ProjectRow key={project.id} project={project} onOpen={() => navigate(`/projects/${project.id}`)} />
            ))}
          </ul>
        )}
      </Panel>

      <CreateProjectModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(project) => {
          setShowCreate(false)
          toast.push({ tone: 'ok', title: `Proyek ${project.code} dibuat`, description: project.name })
          projects.reload()
          navigate(`/projects/${project.id}`)
        }}
      />
    </div>
  )
}

function ProjectRow({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const burn = project.burn

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group grid w-full grid-cols-1 items-center gap-3 px-4 py-3 text-left transition-colors duration-150 ease-[var(--ease-out)] hover:bg-surface-muted md:grid-cols-[minmax(220px,1.25fr)_110px_minmax(180px,1fr)_minmax(180px,1fr)_92px_24px]"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-2xs text-ink-400">{project.code}</span>
            <Badge tone="neutral">{PROJECT_STATUS_LABEL[project.status]}</Badge>
          </div>
          <p className="truncate text-md font-medium text-ink-900">{project.name}</p>
          <p className="truncate text-xs text-ink-400">{project.client_name}</p>
        </div>

        <div className="flex items-center gap-2 md:block">
          <HealthPill status={project.health_status} />
          <p className="mt-1 hidden text-xs tabular-nums text-ink-400 md:block">
            {formatDateShort(project.start_date)} – {formatDateShort(project.end_date)}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-ink-400">
            <span>Jam</span>
            <span className="tabular-nums">
              {formatHours(burn?.approved_hours, false)} / {formatHours(project.budget_hours, false)}
            </span>
          </div>
          <ProgressBar
            value={burn?.hours_burn_pct ?? 0}
            tone={project.health_status === 'over_budget' ? 'bad' : project.health_status === 'at_risk' ? 'warn' : 'ok'}
            height={5}
            className="mt-1"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-ink-400">
            <span>Biaya</span>
            <span className="tabular-nums">{formatIDR(burn?.actual_cost ?? 0, { compact: true })}</span>
          </div>
          <ProgressBar value={burn?.cost_burn_pct ?? 0} tone="brand" height={5} className="mt-1" />
        </div>

        <div className="text-right md:text-left">
          <p className="text-sm font-medium tabular-nums text-ink-800">{formatPercent(burn?.progress_pct ?? 0, 0)}</p>
          <p className="text-2xs text-ink-400">
            {burn?.done_tasks ?? 0}/{burn?.total_tasks ?? 0} task
          </p>
        </div>

        <ArrowRight className="hidden size-3.5 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500 md:block" />
      </button>
    </li>
  )
}

function CreateProjectModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (project: Project) => void
}) {
  const [form, setForm] = useState({
    name: '',
    client_name: '',
    budget_hours: 400,
    budget_amount: 150000000,
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    status: 'planning',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function submit() {
    setSubmitting(true)
    setErrors({})
    setMessage(null)
    try {
      const project = await api.post<Project>('/projects', form)
      onCreated(project)
      setForm((current) => ({ ...current, name: '', client_name: '' }))
    } catch (error) {
      if (error instanceof ApiError) {
        setMessage(error.message)
        const next: Record<string, string> = {}
        Object.entries(error.errors).forEach(([field, messages]) => {
          next[field] = messages[0]
        })
        setErrors(next)
      } else {
        setMessage(errorMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Proyek baru"
      description="Kode proyek dibuat otomatis (PRJ-XXX). Anggaran jam dan biaya menjadi dasar burn rate."
      width={620}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={submit} loading={submitting}>Simpan proyek</Button>
        </>
      }
    >
      <div className="space-y-4">
        {message && (
          <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{message}</div>
        )}

        <FormGrid>
          <Field label="Nama proyek" required error={errors.name}>
            <Input
              value={form.name}
              invalid={Boolean(errors.name)}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Contoh: Core Banking Portal Revamp"
            />
          </Field>
          <Field label="Nama klien" required error={errors.client_name}>
            <Input
              value={form.client_name}
              invalid={Boolean(errors.client_name)}
              onChange={(event) => setForm({ ...form, client_name: event.target.value })}
              placeholder="Contoh: Bank Nusantara Sejahtera"
            />
          </Field>
        </FormGrid>

        <FormGrid>
          <Field label="Anggaran jam" required error={errors.budget_hours} hint="Total jam yang dibeli klien">
            <Input
              type="number"
              min={1}
              value={form.budget_hours}
              invalid={Boolean(errors.budget_hours)}
              onChange={(event) => setForm({ ...form, budget_hours: Number(event.target.value) })}
              suffix="jam"
            />
          </Field>
          <Field label="Anggaran biaya" required error={errors.budget_amount} hint="Dalam rupiah">
            <Input
              type="number"
              min={0}
              value={form.budget_amount}
              invalid={Boolean(errors.budget_amount)}
              onChange={(event) => setForm({ ...form, budget_amount: Number(event.target.value) })}
              suffix="IDR"
            />
          </Field>
        </FormGrid>

        <FormGrid columns={3}>
          <Field label="Mulai" required error={errors.start_date}>
            <Input
              type="date"
              value={form.start_date}
              invalid={Boolean(errors.start_date)}
              onChange={(event) => setForm({ ...form, start_date: event.target.value })}
            />
          </Field>
          <Field label="Selesai" required error={errors.end_date}>
            <Input
              type="date"
              value={form.end_date}
              invalid={Boolean(errors.end_date)}
              onChange={(event) => setForm({ ...form, end_date: event.target.value })}
            />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
            </Select>
          </Field>
        </FormGrid>

        <p className="rounded-lg bg-canvas px-3 py-2 text-sm leading-relaxed text-ink-500">
          Proyek baru mulai sebagai <span className="font-medium text-ink-700">On Track</span> dengan progres 0%. Status
          kesehatan akan berubah otomatis setelah ada timesheet approved dan task selesai.
        </p>
      </div>
    </Modal>
  )
}
