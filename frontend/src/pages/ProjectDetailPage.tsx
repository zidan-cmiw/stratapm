import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  Gauge,
  Pencil,
  Plus,
  RefreshCw,
  Timer,
  Users2,
  Wand2,
} from 'lucide-react'
import { api, ApiError, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import type { Milestone, Project, ProjectStatus } from '../lib/types'
import {
  daysUntil,
  formatDate,
  formatDateShort,
  formatHours,
  formatIDR,
  formatPercent,
  HEALTH_META,
  PROJECT_STATUS_LABEL,
  TASK_STATUS_LABEL,
  TASK_STATUS_ORDER,
} from '../lib/format'
import { cx } from '../lib/cx'
import { Avatar, Badge, Button, EmptyState, Panel, PanelHeader, ProgressBar, SkeletonBlock, Tip } from '../components/ui/core'
import { Field, FormGrid, Input, Select } from '../components/ui/form'
import { Modal } from '../components/ui/overlay'
import { HealthPill } from '../components/StatusPills'

export function ProjectDetailPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { hasRole } = useAuth()
  const canManage = hasRole('executive', 'pm')

  const project = useQuery<Project>(() => api.get<Project>(`/projects/${projectId}`), [projectId])
  const [showMilestone, setShowMilestone] = useState(false)
  const [showEdit, setShowEdit] = useState(false)

  if (project.loading && !project.data) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-4 w-32" />
        <SkeletonBlock className="h-28 w-full" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <SkeletonBlock className="h-64 w-full" />
          <SkeletonBlock className="h-64 w-full" />
        </div>
      </div>
    )
  }

  if (project.error || !project.data) {
    return (
      <Panel>
        <EmptyState
          icon={CircleAlert}
          title="Proyek tidak dapat dimuat"
          description={project.error ?? 'Proyek tidak ditemukan.'}
          action={<Button icon={RefreshCw} onClick={project.reload}>Coba lagi</Button>}
        />
      </Panel>
    )
  }

  const data = project.data
  const burn = data.burn
  const milestones = data.milestones ?? []
  const roster = data.roster ?? []
  const taskCounts = (data.task_counts ?? {}) as Record<string, number>
  const totalTasks = Object.values(taskCounts).reduce((sum, value) => sum + Number(value ?? 0), 0)
  const meta = HEALTH_META[data.health_status]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-ink-900">
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          Semua proyek
        </Link>
        <div className="flex items-center gap-2">
          {canManage && (
            <>
              <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setShowEdit(true)}>
                Edit proyek
              </Button>
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => setShowMilestone(true)}>
                Milestone
              </Button>
              <Button variant="secondary" size="sm" icon={Wand2} onClick={() => navigate('/capacity')}>
                Alokasi resource
              </Button>
            </>
          )}
          <Button variant="primary" size="sm" iconRight={ArrowRight} onClick={() => navigate(`/projects/${data.id}/board`)}>
            Buka Kanban
          </Button>
        </div>
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono-tag rounded border border-line bg-canvas px-1.5 py-0.5 text-ink-600">{data.code}</span>
              <HealthPill status={data.health_status} />
              <Badge tone="neutral">{PROJECT_STATUS_LABEL[data.status]}</Badge>
              <span className="text-xs text-ink-400">{data.client_name}</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold leading-tight tracking-[-0.03em] text-ink-900">{data.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-3.5 text-ink-400" strokeWidth={1.8} />
                {formatDate(data.start_date)} – {formatDate(data.end_date)}
              </span>
              <span className="flex items-center gap-1.5">
                <Users2 className="size-3.5 text-ink-400" strokeWidth={1.8} />
                PM {data.manager?.name ?? '—'}
              </span>
              <span className="flex items-center gap-1.5">
                <Gauge className="size-3.5 text-ink-400" strokeWidth={1.8} />
                {roster.length} engineer dialokasikan
              </span>
              <span className="flex items-center gap-1.5">
                <Timer className="size-3.5 text-ink-400" strokeWidth={1.8} />
                {(() => {
                  const remaining = daysUntil(data.end_date)
                  if (remaining === null) return '—'
                  return remaining >= 0 ? `${remaining} hari tersisa` : `lewat ${Math.abs(remaining)} hari`
                })()}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-5 rounded-xl border border-line bg-surface-muted px-4 py-3">
            <div>
              <p className="meta-label">Progres task</p>
              <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-ink-900">
                {formatPercent(burn?.progress_pct ?? 0, 0)}
              </p>
              <p className="mt-1 text-xs tabular-nums text-ink-400">
                {burn?.done_tasks ?? 0} dari {burn?.total_tasks ?? 0} task
              </p>
            </div>
            <span className="h-10 w-px bg-line" aria-hidden="true" />
            <div>
              <p className="meta-label">Burn rate</p>
              <p className={cx('mt-1 text-xl font-semibold leading-none tabular-nums', data.health_status === 'over_budget' ? 'text-bad-700' : data.health_status === 'at_risk' ? 'text-warn-700' : 'text-ink-900')}>
                {formatPercent(burn?.burn_rate_pct ?? 0)}
              </p>
              <p className="mt-1 text-xs text-ink-400">ambang 100%</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-line border-t border-line bg-surface-muted/40 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <BudgetCell
            label="Anggaran jam"
            value={`${formatHours(burn?.approved_hours, false)} / ${formatHours(data.budget_hours, false)} j`}
            percent={burn?.hours_burn_pct ?? 0}
            tone={data.health_status === 'over_budget' ? 'bad' : data.health_status === 'at_risk' ? 'warn' : 'brand'}
            hint={`sisa ${formatHours(burn?.remaining_hours, false)} jam`}
          />
          <BudgetCell
            label="Anggaran biaya"
            value={formatIDR(burn?.actual_cost ?? 0, { compact: true })}
            percent={burn?.cost_burn_pct ?? 0}
            tone="brand"
            hint={`dari ${formatIDR(data.budget_amount, { compact: true })}`}
          />
          <div className="px-4 py-3">
            <p className="meta-label">Nilai kontrak</p>
            <p className="mt-1.5 text-lg font-semibold tabular-nums text-ink-900">{formatIDR(data.budget_amount)}</p>
            <p className="mt-1 text-xs text-ink-400">Sisa {formatIDR(burn?.remaining_amount ?? 0, { compact: true })}</p>
          </div>
          <div className="px-4 py-3">
            <p className="meta-label">Status kesehatan</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className={cx('size-2 rounded-full', meta.swatch)} aria-hidden="true" />
              <span className="text-md font-semibold text-ink-900">{meta.label}</span>
            </div>
            <p className="mt-1 text-xs leading-snug text-ink-400">Dihitung ulang setiap approval timesheet</p>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <PanelHeader
              title="Linimasa Milestone"
              description="Persentase dihitung dari rasio task berstatus done pada milestone terkait."
              meta={<Badge tone="neutral">{milestones.length} milestone</Badge>}
            />
            {milestones.length === 0 ? (
              <EmptyState
                icon={CircleDashed}
                title="Belum ada milestone"
                description="Pecah proyek menjadi beberapa milestone agar progres bertahap dapat dipantau."
                action={canManage ? <Button icon={Plus} onClick={() => setShowMilestone(true)}>Tambah milestone</Button> : undefined}
              />
            ) : (
              <ol className="relative px-5 py-4">
                <span className="absolute bottom-6 left-[29px] top-6 w-px bg-line" aria-hidden="true" />
                {milestones.map((milestone, index) => (
                  <MilestoneRow
                    key={milestone.id}
                    milestone={milestone}
                    index={index}
                    canManage={canManage}
                    onChanged={() => {
                      project.reload()
                      toast.push({ tone: 'ok', title: 'Milestone diperbarui' })
                    }}
                  />
                ))}
              </ol>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Rincian Burn Rate"
              description="Hanya timesheet approved yang dihitung; entri submitted menunggu keputusan PM."
              meta={<Badge tone="neutral">{burn?.approved_entries ?? 0} entri approved</Badge>}
            />
            <div className="grid grid-cols-2 gap-4 px-4 py-3.5 sm:grid-cols-4">
              <div>
                <p className="meta-label">Jam approved</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-ink-900">{formatHours(burn?.approved_hours ?? 0)}</p>
              </div>
              <div>
                <p className="meta-label">Biaya aktual</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-ink-900">
                  {formatIDR(burn?.actual_cost ?? 0, { compact: true })}
                </p>
              </div>
              <div>
                <p className="meta-label">Menunggu approval</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-warn-700">{formatHours(burn?.pending_hours ?? 0)}</p>
              </div>
              <div>
                <p className="meta-label">Sisa anggaran</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-ink-900">
                  {formatIDR(burn?.remaining_amount ?? 0, { compact: true })}
                </p>
              </div>
            </div>
            <div className="space-y-2.5 border-t border-line px-4 py-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-ink-400">
                  <span>Hours burn</span>
                  <span className="tabular-nums">{formatPercent(burn?.hours_burn_pct ?? 0)} dari anggaran jam</span>
                </div>
                <ProgressBar
                  value={burn?.hours_burn_pct ?? 0}
                  tone={(burn?.hours_burn_pct ?? 0) > 100 ? 'bad' : (burn?.hours_burn_pct ?? 0) >= 85 ? 'warn' : 'ok'}
                  height={5}
                  marker={burn?.progress_pct}
                />
                <p className="mt-1 text-2xs text-ink-400">
                  Deviasi burn vs progres:{' '}
                  <span
                    className={cx(
                      'font-medium tabular-nums',
                      (burn?.hours_burn_pct ?? 0) - (burn?.progress_pct ?? 0) > 10 ? 'text-bad-700' : 'text-ink-600',
                    )}
                  >
                    {(() => {
                      const deviation = (burn?.hours_burn_pct ?? 0) - (burn?.progress_pct ?? 0)
                      return `${deviation >= 0 ? '+' : ''}${deviation.toFixed(1)}%`
                    })()}
                  </span>
                </p>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-ink-400">
                  <span>Cost burn</span>
                  <span className="tabular-nums">{formatPercent(burn?.cost_burn_pct ?? 0)} dari anggaran biaya</span>
                </div>
                <ProgressBar
                  value={burn?.cost_burn_pct ?? 0}
                  tone={(burn?.cost_burn_pct ?? 0) > 100 ? 'bad' : (burn?.cost_burn_pct ?? 0) >= 85 ? 'warn' : 'brand'}
                  height={5}
                />
              </div>
              <p className="text-2xs leading-relaxed text-ink-400">
                Tanda vertikal pada hours burn adalah progres task ({formatPercent(burn?.progress_pct ?? 0, 0)}). Burn yang
                melampaui tanda tersebut berarti jam terpakai lebih cepat daripada penyelesaian task.
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Distribusi Task"
              description={`${totalTasks} task pada proyek ini`}
              actions={
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${data.id}/board`)}
                  className="text-xs font-medium text-brand-600 hover:text-brand-700"
                >
                  Papan
                </button>
              }
            />
            <ul className="divide-y divide-line/70">
              {TASK_STATUS_ORDER.map((status) => {
                const count = Number(taskCounts[status] ?? 0)
                const percent = totalTasks > 0 ? (count / totalTasks) * 100 : 0
                return (
                  <li key={status} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="w-20 shrink-0 whitespace-nowrap text-sm text-ink-600">{TASK_STATUS_LABEL[status]}</span>
                    <ProgressBar value={percent} height={5} tone={status === 'done' ? 'ok' : status === 'in_review' ? 'warn' : 'brand'} />
                    <span className="w-6 text-right text-sm font-medium tabular-nums text-ink-800">{count}</span>
                  </li>
                )
              })}
            </ul>
          </Panel>

          <Panel className="overflow-hidden">
            <PanelHeader
              title="Allocated Team Roster"
              description={`Total komitmen proyek ini: ${formatHours(roster.reduce((total, member) => total + member.allocated_hours_per_week, 0), false)} jam/minggu dari ${roster.length} engineer`}
              meta={<Badge tone="neutral">{roster.length} orang</Badge>}
              actions={
                canManage ? (
                  <Button variant="soft" size="sm" icon={Plus} onClick={() => navigate('/capacity')}>
                    Alokasi resource
                  </Button>
                ) : undefined
              }
            />
            {roster.length === 0 ? (
              <EmptyState icon={Users2} title="Belum ada alokasi" description="Alokasikan engineer dari halaman Kapasitas untuk memulai." compact />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-surface-muted/50">
                      {['Engineer', 'Peran di proyek', 'Alokasi', 'Total beban', 'Periode'].map((header) => (
                        <th
                          key={header}
                          className="whitespace-nowrap px-3 py-2 text-2xs font-medium uppercase tracking-[0.08em] text-ink-400"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70">
                    {roster.map((member) => (
                      <tr key={member.allocation_id} className="row-hover">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <Avatar name={member.name} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink-800">{member.name}</p>
                              {member.is_override && (
                                <Tip label="Alokasi disetujui meski melewati kapasitas">
                                  <Badge tone="warn">override</Badge>
                                </Tip>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-ink-500">{member.department ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-sm tabular-nums text-ink-700">
                          {formatHours(member.allocated_hours_per_week, false)} j
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="flex items-center gap-1.5 text-sm tabular-nums text-ink-700">
                            {formatHours(member.total_allocated_hours, false)} / {formatHours(member.weekly_capacity_hours, false)} j
                            <Badge tone={member.status === 'over_allocated' ? 'bad' : member.status === 'optimal' ? 'ok' : 'neutral'}>
                              {formatPercent(member.utilisation, 0)}
                            </Badge>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums text-ink-500">
                          {formatDateShort(member.start_date)} – {formatDateShort(member.end_date)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>

      <AddMilestoneModal
        open={showMilestone}
        projectId={data.id}
        onClose={() => setShowMilestone(false)}
        onCreated={() => {
          setShowMilestone(false)
          project.reload()
          toast.push({ tone: 'ok', title: 'Milestone ditambahkan' })
        }}
      />

      <EditProjectModal
        open={showEdit}
        project={data}
        onClose={() => setShowEdit(false)}
        onSaved={() => {
          setShowEdit(false)
          project.reload()
          toast.push({ tone: 'ok', title: 'Proyek diperbarui' })
        }}
      />
    </div>
  )
}

function BudgetCell({
  label,
  value,
  percent,
  tone,
  hint,
}: {
  label: string
  value: string
  percent: number
  tone: 'brand' | 'warn' | 'bad'
  hint: string
}) {
  return (
    <div className="px-4 py-3">
      <p className="meta-label">{label}</p>
      <div className="mt-1.5 flex items-baseline justify-between">
        <p className="text-lg font-semibold tabular-nums text-ink-900">{value}</p>
        <p className={cx('text-xs font-medium tabular-nums', tone === 'bad' ? 'text-bad-700' : tone === 'warn' ? 'text-warn-700' : 'text-ink-500')}>
          {formatPercent(percent)}
        </p>
      </div>
      <ProgressBar value={percent} tone={tone} height={5} className="mt-1.5" />
      <p className="mt-1 text-xs text-ink-400">{hint}</p>
    </div>
  )
}

function MilestoneRow({
  milestone,
  index,
  canManage,
  onChanged,
}: {
  milestone: Milestone
  index: number
  canManage: boolean
  onChanged: () => void
}) {
  const [saving, setSaving] = useState(false)
  const completion = milestone.completion_pct ?? 0
  const Icon = milestone.status === 'completed' ? CircleCheck : milestone.status === 'in_progress' ? CircleDot : CircleDashed
  const cleanTitle = milestone.title.replace(/^M\d+\s*[—–-]\s*/i, '')
  const tone =
    milestone.status === 'completed' ? 'text-ok-600 bg-ok-50 border-ok-100' : milestone.status === 'in_progress' ? 'text-brand-600 bg-brand-50 border-brand-100' : 'text-ink-400 bg-canvas border-line'

  async function updateStatus(status: string) {
    setSaving(true)
    try {
      await api.patch(`/milestones/${milestone.id}`, { status })
      onChanged()
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="relative flex gap-3.5 py-2.5">
      <span className={cx('relative z-10 mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border', tone)}>
        <Icon className="size-3.5" strokeWidth={2} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-md font-medium text-ink-900">
              <span className="mr-1.5 font-mono text-2xs text-ink-400">M{index + 1}</span>
              {cleanTitle}
            </p>
            <p className="mt-0.5 text-xs text-ink-400">
              Target {formatDate(milestone.due_date)} · {milestone.done_task_count ?? 0}/{milestone.task_count ?? 0} task selesai
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-medium tabular-nums text-ink-700">{formatPercent(completion, 0)}</span>
            {canManage ? (
              <select
                value={milestone.status}
                disabled={saving}
                onChange={(event) => void updateStatus(event.target.value)}
                className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-ink-600 focus:border-brand-500 focus:outline-none"
                aria-label={`Status milestone ${milestone.title}`}
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            ) : (
              <Badge tone={milestone.status === 'completed' ? 'ok' : milestone.status === 'in_progress' ? 'brand' : 'neutral'}>
                {milestone.status === 'in_progress' ? 'In Progress' : milestone.status === 'completed' ? 'Completed' : 'Pending'}
              </Badge>
            )}
          </div>
        </div>
        <ProgressBar
          value={completion}
          tone={milestone.status === 'completed' ? 'ok' : 'brand'}
          height={4}
          className="mt-2"
        />
      </div>
    </li>
  )
}

function AddMilestoneModal({
  open,
  projectId,
  onClose,
  onCreated,
}: {
  open: boolean
  projectId: number
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({ title: '', due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), status: 'pending' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setSubmitting(true)
    setError(null)
    try {
      await api.post(`/projects/${projectId}/milestones`, form)
      setForm((current) => ({ ...current, title: '' }))
      onCreated()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Milestone baru"
      description="Milestone memecah proyek menjadi target bertanggal."
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={submit} loading={submitting}>Tambah milestone</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}
        <Field label="Judul milestone" required>
          <Input
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Contoh: M3 — Integrasi & UAT"
          />
        </Field>
        <FormGrid>
          <Field label="Target selesai" required>
            <Input type="date" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </Select>
          </Field>
        </FormGrid>
      </div>
    </Modal>
  )
}

function EditProjectModal({
  open,
  project,
  onClose,
  onSaved,
}: {
  open: boolean
  project: Project
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState({
    name: project.name,
    client_name: project.client_name,
    budget_hours: project.budget_hours,
    budget_amount: project.budget_amount,
    status: project.status as ProjectStatus,
    start_date: project.start_date,
    end_date: project.end_date,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setSubmitting(true)
    setError(null)
    try {
      await api.put(`/projects/${project.id}`, form)
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Edit ${project.code}`}
      description="Perubahan anggaran langsung memengaruhi burn rate dan status kesehatan."
      width={620}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={submit} loading={submitting}>Simpan perubahan</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}
        <FormGrid>
          <Field label="Nama proyek">
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="Klien">
            <Input value={form.client_name} onChange={(event) => setForm({ ...form, client_name: event.target.value })} />
          </Field>
        </FormGrid>
        <FormGrid>
          <Field label="Anggaran jam">
            <Input type="number" value={form.budget_hours} onChange={(event) => setForm({ ...form, budget_hours: Number(event.target.value) })} suffix="jam" />
          </Field>
          <Field label="Anggaran biaya">
            <Input type="number" value={form.budget_amount} onChange={(event) => setForm({ ...form, budget_amount: Number(event.target.value) })} suffix="IDR" />
          </Field>
        </FormGrid>
        <FormGrid columns={3}>
          <Field label="Mulai">
            <Input type="date" value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
          </Field>
          <Field label="Selesai">
            <Input type="date" value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ProjectStatus })}>
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
            </Select>
          </Field>
        </FormGrid>
      </div>
    </Modal>
  )
}
