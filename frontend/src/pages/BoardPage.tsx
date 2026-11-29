import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarClock,
  CircleAlert,
  GripVertical,
  Plus,
  RefreshCw,
  Search,
  Timer,
  User2,
} from 'lucide-react'
import { api, ApiError, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import type { BoardPayload, Project, Task, TaskPriority, TaskStatus } from '../lib/types'
import {
  formatDateShort,
  formatHours,
  formatPercent,
  PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  TASK_STATUS_ORDER,
} from '../lib/format'
import { cx } from '../lib/cx'
import { Avatar, Badge, Button, EmptyState, Panel, ProgressBar, SkeletonBlock, Tip } from '../components/ui/core'
import { Field, FormGrid, Input, Select } from '../components/ui/form'
import { Drawer, Modal } from '../components/ui/overlay'
import { PriorityPill } from '../components/StatusPills'

const COLUMN_META: Record<TaskStatus, { dot: string; accent: string }> = {
  todo: { dot: 'bg-ink-400', accent: 'text-ink-600' },
  in_progress: { dot: 'bg-brand-500', accent: 'text-brand-700' },
  in_review: { dot: 'bg-warn-500', accent: 'text-warn-700' },
  done: { dot: 'bg-ok-500', accent: 'text-ok-700' },
}

export function BoardPage() {
  const { projectId } = useParams()
  const toast = useToast()
  const { user } = useAuth()
  const [milestoneFilter, setMilestoneFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [query, setQuery] = useState('')
  const [dragging, setDragging] = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<TaskStatus | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [moving, setMoving] = useState<number | null>(null)

  const board = useQuery<BoardPayload>(() => api.get<BoardPayload>(`/projects/${projectId}/tasks`), [projectId])
  const project = useQuery<Project>(() => api.get<Project>(`/projects/${projectId}`), [projectId])

  const canManage = user?.role === 'executive' || user?.role === 'pm'

  const filtered = useMemo(() => {
    const source = board.data?.columns
    if (!source) return null
    const term = query.trim().toLowerCase()

    const matches = (task: Task) => {
      if (milestoneFilter && String(task.milestone_id ?? '') !== milestoneFilter) return false
      if (priorityFilter && task.priority !== priorityFilter) return false
      if (assigneeFilter && String(task.assignee_id ?? '') !== assigneeFilter) return false
      if (term && !task.title.toLowerCase().includes(term) && !task.code.toLowerCase().includes(term)) return false
      return true
    }

    return TASK_STATUS_ORDER.reduce(
      (acc, status) => {
        acc[status] = source[status].filter(matches)
        return acc
      },
      {} as Record<TaskStatus, Task[]>,
    )
  }, [board.data, milestoneFilter, priorityFilter, assigneeFilter, query])

  const counts = useMemo(() => {
    const source = board.data?.columns
    return TASK_STATUS_ORDER.reduce(
      (acc, status) => {
        const tasks = source?.[status] ?? []
        acc[status] = {
          count: tasks.length,
          hours: tasks.reduce((sum, task) => sum + task.estimated_hours, 0),
        }
        return acc
      },
      {} as Record<TaskStatus, { count: number; hours: number }>,
    )
  }, [board.data])

  function canMove(task: Task): boolean {
    if (canManage) return true
    return task.assignee_id === user?.id
  }

  async function moveTask(task: Task, target: TaskStatus) {
    if (task.status === target || !canMove(task)) return

    const snapshot = board.data
    board.setData((current) => {
      if (!current) return current
      const next = { ...current, columns: { ...current.columns } }
      TASK_STATUS_ORDER.forEach((status) => {
        next.columns[status] = current.columns[status].filter((item) => item.id !== task.id)
      })
      next.columns[target] = [...next.columns[target], { ...task, status: target }]
      return next
    })
    setMoving(task.id)

    try {
      await api.patch(`/tasks/${task.id}/status`, { status: target })
      toast.push({ tone: 'ok', title: `${task.code} → ${TASK_STATUS_LABEL[target]}`, description: 'Progres milestone ikut diperbarui.' })
      board.reload()
    } catch (error) {
      board.setData(() => snapshot)
      toast.push({ tone: 'error', title: 'Gagal memindahkan task', description: errorMessage(error) })
    } finally {
      setMoving(null)
      setActiveTask(null)
    }
  }

  if (board.loading && !board.data) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-9 w-full" />
        <div className="grid gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-72 w-full" />
          ))}
        </div>
      </div>
    )
  }

  if (board.error || !board.data || !filtered) {
    return (
      <Panel>
        <EmptyState
          icon={CircleAlert}
          title="Papan Kanban tidak dapat dimuat"
          description={board.error ?? 'Proyek tidak ditemukan.'}
          action={<Button icon={RefreshCw} onClick={board.reload}>Coba lagi</Button>}
        />
      </Panel>
    )
  }

  const milestones = project.data?.milestones ?? []
  const roster = project.data?.roster ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            to={`/projects/${projectId}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-ink-900"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} />
            Detail proyek
          </Link>
          <span className="text-ink-300">/</span>
          <span className="font-mono text-xs text-ink-500">{board.data.project.code}</span>
          <span className="max-w-[260px] truncate text-sm font-medium text-ink-800">{board.data.project.name}</span>
        </div>

        <div className="flex items-center gap-2">
          {project.data?.burn && (
            <span className="hidden text-xs tabular-nums text-ink-500 sm:inline">
              Progres <span className="font-semibold text-ink-800">{formatPercent(project.data.burn.progress_pct, 0)}</span>
              {' · '}
              {formatHours(project.data.burn.approved_hours, false)} / {formatHours(project.data.budget_hours, false)} j
            </span>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari task…"
              className="h-8 w-[170px] rounded-lg border border-line-strong bg-surface pl-8 pr-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          {canManage && (
            <Button variant="primary" size="sm" icon={Plus} onClick={() => setShowCreate(true)}>
              Task baru
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1">
          <span className="text-xs uppercase tracking-[0.06em] text-ink-400">Milestone</span>
          <select
            value={milestoneFilter}
            onChange={(event) => setMilestoneFilter(event.target.value)}
            className="h-6 max-w-[190px] rounded border-0 bg-transparent text-sm text-ink-800 focus:outline-none"
          >
            <option value="">Semua</option>
            {milestones.map((milestone) => (
              <option key={milestone.id} value={milestone.id}>
                {milestone.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1">
          <span className="text-xs uppercase tracking-[0.06em] text-ink-400">Prioritas</span>
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className="h-6 rounded border-0 bg-transparent text-sm text-ink-800 focus:outline-none"
          >
            <option value="">Semua</option>
            {(['critical', 'high', 'medium', 'low'] as TaskPriority[]).map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABEL[priority]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1">
          <span className="text-xs uppercase tracking-[0.06em] text-ink-400">Assignee</span>
          <select
            value={assigneeFilter}
            onChange={(event) => setAssigneeFilter(event.target.value)}
            className="h-6 max-w-[170px] rounded border-0 bg-transparent text-sm text-ink-800 focus:outline-none"
          >
            <option value="">Semua</option>
            {roster.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>

        {(milestoneFilter || priorityFilter || assigneeFilter || query) && (
          <button
            type="button"
            onClick={() => {
              setMilestoneFilter('')
              setPriorityFilter('')
              setAssigneeFilter('')
              setQuery('')
            }}
            className="text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            Reset filter
          </button>
        )}

        <span className="ml-auto hidden text-xs text-ink-400 sm:inline">
          Menampilkan {TASK_STATUS_ORDER.reduce((total, status) => total + filtered[status].length, 0)} task
          {milestoneFilter
            ? ` · ${(() => {
                const milestone = milestones.find((item) => String(item.id) === milestoneFilter)
                if (!milestone) return 'milestone terpilih'
                return `M${milestones.findIndex((item) => item.id === milestone.id) + 1}: ${formatPercent(milestone.completion_pct ?? 0, 0)} selesai`
              })()}`
            : ''}
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-4">
        {TASK_STATUS_ORDER.map((status) => {
          const meta = COLUMN_META[status]
          const tasks = filtered[status]
          const isTarget = dropTarget === status

          return (
            <section
              key={status}
              onDragOver={(event) => {
                event.preventDefault()
                setDropTarget(status)
              }}
              onDragLeave={() => setDropTarget((current) => (current === status ? null : current))}
              onDrop={(event) => {
                event.preventDefault()
                setDropTarget(null)
                const taskId = Number(event.dataTransfer.getData('text/plain'))
                const task = board.data?.tasks.find((item) => item.id === taskId)
                if (task) void moveTask(task, status)
                setDragging(null)
              }}
              className={cx(
                'flex min-h-[420px] flex-col rounded-xl border bg-surface/70 transition-colors',
                isTarget ? 'border-brand-300 bg-brand-50/40' : 'border-line',
              )}
              aria-label={`Kolom ${TASK_STATUS_LABEL[status]}`}
            >
              <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className={cx('size-1.5 rounded-full', meta.dot)} aria-hidden="true" />
                  <h2 className="text-sm font-semibold uppercase tracking-[0.06em] text-ink-700">{TASK_STATUS_LABEL[status]}</h2>
                  <span className="rounded bg-canvas px-1.5 py-0.5 text-2xs font-medium tabular-nums text-ink-500">
                    {counts[status].count}
                  </span>
                </div>
                <span className="text-2xs tabular-nums text-ink-400">{formatHours(counts[status].hours, false)} j</span>
              </header>

              <div className="flex flex-1 flex-col gap-2 p-2">
                {tasks.map((task) => {
                  const movable = canMove(task)
                  return (
                    <article
                      key={task.id}
                      draggable={movable}
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', String(task.id))
                        event.dataTransfer.effectAllowed = 'move'
                        setDragging(task.id)
                      }}
                      onDragEnd={() => setDragging(null)}
                      className={cx(
                        'group relative rounded-lg border border-line bg-surface p-2.5  transition',
                        movable ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
                        dragging === task.id ? 'opacity-40' : 'hover:border-line-strong hover:border-line-strong',
                        moving === task.id && '',
                      )}
                    >
                      <button type="button" onClick={() => setActiveTask(task)} className="block w-full text-left">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-2xs text-ink-400">{task.code}</span>
                          {task.status === 'done' ? (
                            <Badge tone="ok" dot>
                              Verified
                            </Badge>
                          ) : (
                            <PriorityPill priority={task.priority} />
                          )}
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-md font-medium leading-snug text-ink-900">{task.title}</p>

                        {task.milestone && (
                          <span className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded border border-brand-100 bg-brand-50 px-1.5 py-0.5 text-2xs font-medium text-brand-700">
                            <span className="font-mono">
                              M{milestones.findIndex((m) => m.id === task.milestone_id) + 1}
                            </span>
                            <span className="truncate">{task.milestone.title.replace(/^M\d+\s*[—–-]\s*/i, '')}</span>
                          </span>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            {task.assignee ? (
                              <>
                                <Avatar name={task.assignee.name} size="xs" />
                                <span className="truncate text-xs text-ink-500">{task.assignee.name.split(' ')[0]}</span>
                              </>
                            ) : (
                              <span className="flex items-center gap-1 text-xs text-ink-300">
                                <User2 className="size-3" /> belum ada
                              </span>
                            )}
                          </span>
                          {task.due_date && (
                            <span
                              className={cx(
                                'flex items-center gap-1 text-2xs tabular-nums',
                                task.is_overdue ? 'text-bad-600' : 'text-ink-400',
                              )}
                            >
                              <CalendarClock className="size-3" strokeWidth={1.8} />
                              {formatDateShort(task.due_date)}
                            </span>
                          )}
                        </div>

                        <div className="mt-2">
                          <div className="flex items-center justify-between text-2xs tabular-nums text-ink-400">
                            <span>
                              {formatHours(task.logged_hours, false)} / {formatHours(task.estimated_hours, false)} j
                            </span>
                            <span>{formatPercent(task.estimated_hours > 0 ? (task.logged_hours / task.estimated_hours) * 100 : 0, 0)}</span>
                          </div>
                          <ProgressBar
                            value={task.estimated_hours > 0 ? (task.logged_hours / task.estimated_hours) * 100 : 0}
                            height={3}
                            tone={task.logged_hours > task.estimated_hours ? 'bad' : 'brand'}
                            className="mt-1"
                          />
                        </div>
                      </button>

                      {movable && (
                        <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-ink-200 opacity-0 transition group-hover:opacity-100">
                          <GripVertical className="size-3.5" />
                        </span>
                      )}
                    </article>
                  )
                })}

                {tasks.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line px-3 py-8 text-center">
                    <p className="text-xs leading-snug text-ink-400">
                      {dropTarget === status ? 'Lepaskan kartu di sini' : 'Belum ada kartu pada filter ini'}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>

      <p className="text-xs text-ink-400">
        <span className="font-medium text-ink-500">Tips demo:</span> tarik kartu antar kolom (drag & drop) atau klik kartu untuk
        memindahkan status lewat panel detail. Member hanya dapat memindahkan task yang ditugaskan kepadanya — aturan yang sama
        ditegakkan API (HTTP 403).
      </p>

      {activeTask && (
        <Drawer
          open={Boolean(activeTask)}
          onClose={() => setActiveTask(null)}
          title={activeTask.title}
          description={`${activeTask.code} · ${board.data.project.name}`}
          width={440}
          kicker={<PriorityPill priority={activeTask.priority} />}
          footer={
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-400">
                {activeTask.assignee ? `Ditugaskan ke ${activeTask.assignee.name}` : 'Belum ada assignee'}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setActiveTask(null)}>
                Tutup
              </Button>
            </div>
          }
        >
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface-muted p-3">
              <div>
                <dt className="meta-label">Estimasi</dt>
                <dd className="mt-0.5 text-md font-semibold tabular-nums text-ink-900">{formatHours(activeTask.estimated_hours, false)} jam</dd>
              </div>
              <div>
                <dt className="meta-label">Jam tercatat</dt>
                <dd className="mt-0.5 text-md font-semibold tabular-nums text-ink-900">{formatHours(activeTask.logged_hours, false)} jam</dd>
              </div>
              <div>
                <dt className="meta-label">Milestone</dt>
                <dd className="mt-0.5 truncate text-sm text-ink-700">{activeTask.milestone?.title ?? 'Tanpa milestone'}</dd>
              </div>
              <div>
                <dt className="meta-label">Tenggat</dt>
                <dd className={cx('mt-0.5 text-sm tabular-nums', activeTask.is_overdue ? 'text-bad-600' : 'text-ink-700')}>
                  {activeTask.due_date ? formatDateShort(activeTask.due_date) : '—'}
                </dd>
              </div>
            </dl>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">Pindahkan status</p>
              <div className="grid grid-cols-2 gap-2">
                {TASK_STATUS_ORDER.map((status) => (
                  <button
                    key={status}
                    type="button"
                    disabled={!canMove(activeTask) || moving === activeTask.id || status === activeTask.status}
                    onClick={() => void moveTask(activeTask, status)}
                    className={cx(
                      'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm font-medium transition',
                      status === activeTask.status
                        ? 'border-brand-200 bg-brand-50 text-brand-700'
                        : 'border-line bg-surface text-ink-600 hover:border-line-strong hover:text-ink-900',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                    )}
                  >
                    <span className={cx('size-1.5 rounded-full', COLUMN_META[status].dot)} aria-hidden="true" />
                    {TASK_STATUS_LABEL[status]}
                  </button>
                ))}
              </div>
              {!canMove(activeTask) && (
                <p className="mt-2 text-xs leading-snug text-ink-400">
                  Anda tidak memiliki izin memindahkan task ini. Hanya assignee atau PM/Executive yang dapat mengubah status.
                </p>
              )}
            </div>

            <Tip label="Setiap transisi status dicatat pada audit log sebagai task.status_changed">
              <span className="flex items-center gap-1.5 text-xs text-ink-400">
                <Timer className="size-3" strokeWidth={1.8} />
                Transisi status diaudit otomatis
              </span>
            </Tip>
          </div>
        </Drawer>
      )}

      <CreateTaskModal
        open={showCreate}
        projectId={Number(projectId)}
        milestones={milestones}
        roster={roster}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false)
          board.reload()
          toast.push({ tone: 'ok', title: 'Task ditambahkan ke kolom To Do' })
        }}
      />
    </div>
  )
}

function CreateTaskModal({
  open,
  projectId,
  milestones,
  roster,
  onClose,
  onCreated,
}: {
  open: boolean
  projectId: number
  milestones: Array<{ id: number; title: string }>
  roster: Array<{ user_id: number; name: string }>
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({
    title: '',
    milestone_id: '',
    assignee_id: '',
    priority: 'medium',
    estimated_hours: 8,
    due_date: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setSubmitting(true)
    setError(null)
    try {
      await api.post(`/projects/${projectId}/tasks`, {
        title: form.title,
        milestone_id: form.milestone_id ? Number(form.milestone_id) : null,
        assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
        priority: form.priority,
        estimated_hours: form.estimated_hours,
        due_date: form.due_date || null,
      })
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
      title="Task baru"
      description="Kode task dibuat otomatis dari prefix proyek (mis. CB-119)."
      width={600}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={submit} loading={submitting}>Tambah ke To Do</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}
        <Field label="Judul task" required>
          <Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Contoh: Validasi rekening tujuan transfer" />
        </Field>
        <FormGrid>
          <Field label="Milestone">
            <Select value={form.milestone_id} onChange={(event) => setForm({ ...form, milestone_id: event.target.value })}>
              <option value="">Tanpa milestone</option>
              {milestones.map((milestone) => (
                <option key={milestone.id} value={milestone.id}>
                  {milestone.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assignee" hint="Hanya engineer yang sudah dialokasikan">
            <Select value={form.assignee_id} onChange={(event) => setForm({ ...form, assignee_id: event.target.value })}>
              <option value="">Belum ditugaskan</option>
              {roster.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.name}
                </option>
              ))}
            </Select>
          </Field>
        </FormGrid>
        <FormGrid columns={3}>
          <Field label="Prioritas">
            <Select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
              {(['critical', 'high', 'medium', 'low'] as TaskPriority[]).map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABEL[priority]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estimasi jam" required>
            <Input
              type="number"
              min={0.5}
              step={0.5}
              value={form.estimated_hours}
              onChange={(event) => setForm({ ...form, estimated_hours: Number(event.target.value) })}
              suffix="jam"
            />
          </Field>
          <Field label="Tenggat">
            <Input type="date" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} />
          </Field>
        </FormGrid>
        <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
          <Badge tone="brand">Info</Badge>
          <p className="text-xs leading-relaxed text-ink-500">
            Task langsung muncul di kolom <span className="font-medium text-ink-700">To Do</span>. Member yang sama akan melihat
            kartu ini pada papan proyeknya.
          </p>
        </div>
      </div>
    </Modal>
  )
}
