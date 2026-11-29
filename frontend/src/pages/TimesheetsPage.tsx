import { useMemo, useState } from 'react'
import {
  Check,
  CircleAlert,
  CircleSlash,
  Clock3,
  FilePlus2,
  History,
  Inbox,
  ListChecks,
  Pencil,
  RefreshCw,
  Send,
  X,
} from 'lucide-react'
import { api, ApiError, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import type { BoardPayload, Project, Timesheet, TimesheetSummaryBucket } from '../lib/types'
import { formatDateLong, formatDateShort, formatHours, formatIDR } from '../lib/format'
import { cx } from '../lib/cx'
import { Avatar, Badge, Button, EmptyState, MetricStrip, Panel, PanelHeader, SkeletonBlock } from '../components/ui/core'
import { Field, FormGrid, Input, Select, Textarea } from '../components/ui/form'
import { Modal } from '../components/ui/overlay'
import { TimesheetPill } from '../components/StatusPills'

type Tab = 'mine' | 'queue' | 'history'

const EMPTY_SUMMARY: Record<string, TimesheetSummaryBucket> = {
  draft: { entries: 0, hours: 0 },
  submitted: { entries: 0, hours: 0 },
  approved: { entries: 0, hours: 0 },
  rejected: { entries: 0, hours: 0 },
}

export function TimesheetsPage() {
  const { user, hasRole } = useAuth()
  const toast = useToast()
  const canApprove = hasRole('pm', 'executive')
  const [tab, setTab] = useState<Tab>(canApprove ? 'queue' : 'mine')
  const [month, setMonth] = useState('')
  const [showLog, setShowLog] = useState(false)
  const [rejecting, setRejecting] = useState<Timesheet | null>(null)
  const [editing, setEditing] = useState<Timesheet | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const mineQuery = useQuery<{ items: Timesheet[]; summary: Record<string, TimesheetSummaryBucket> }>(async () => {
    const envelope = await api.getFull<Timesheet[]>('/timesheets', { scope: 'mine', month: month || undefined })
    return {
      items: envelope.data,
      summary: (envelope.meta.summary as Record<string, TimesheetSummaryBucket> | undefined) ?? EMPTY_SUMMARY,
    }
  }, [month])

  const queueQuery = useQuery<Timesheet[]>(
    () => (canApprove ? api.get<Timesheet[]>('/timesheets', { scope: 'queue' }) : Promise.resolve([])),
    [canApprove],
  )

  const historyQuery = useQuery<Timesheet[]>(
    () => (canApprove ? api.get<Timesheet[]>('/timesheets', { scope: 'history', limit: 100 }) : Promise.resolve([])),
    [canApprove],
  )

  const summary = mineQuery.data?.summary ?? EMPTY_SUMMARY

  const queueCount = queueQuery.data?.length ?? 0
  const mine = useMemo(() => mineQuery.data?.items ?? [], [mineQuery.data])
  const history = historyQuery.data ?? []

  async function submitEntry(entry: Timesheet) {
    setBusyId(entry.id)
    try {
      await api.post(`/timesheets/${entry.id}/submit`)
      toast.push({ tone: 'ok', title: 'Timesheet dikirim', description: 'Entri masuk ke antrean persetujuan PM.' })
      mineQuery.reload()
      queueQuery.reload()
    } catch (error) {
      toast.push({ tone: 'error', title: 'Gagal mengirim timesheet', description: errorMessage(error) })
    } finally {
      setBusyId(null)
    }
  }

  async function approve(entry: Timesheet) {
    setBusyId(entry.id)
    try {
      const result = await api.post<{ project_burn: { cost_burn_pct: number; hours_burn_pct: number } }>(
        `/timesheets/${entry.id}/approve`,
      )
      toast.push({
        tone: 'ok',
        title: 'Timesheet disetujui',
        description: `Burn rate ${entry.project?.code ?? 'proyek'} kini ${result.project_burn.hours_burn_pct.toFixed(1)}% jam · ${result.project_burn.cost_burn_pct.toFixed(1)}% biaya.`,
      })
      queueQuery.reload()
      mineQuery.reload()
    } catch (error) {
      toast.push({ tone: 'error', title: 'Gagal menyetujui', description: errorMessage(error) })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={cx(
              'flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-sm font-medium transition',
              tab === 'mine' ? 'bg-shell-900 text-white' : 'text-ink-500 hover:text-ink-900',
            )}
          >
            <ListChecks className="size-3.5" strokeWidth={2} />
            Log saya
          </button>
          {canApprove && (
            <>
              <button
                type="button"
                onClick={() => setTab('queue')}
                className={cx(
                  'flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-sm font-medium transition',
                  tab === 'queue' ? 'bg-shell-900 text-white' : 'text-ink-500 hover:text-ink-900',
                )}
              >
                <Inbox className="size-3.5" strokeWidth={2} />
                Antrean approval
                <span className={cx('rounded px-1 text-2xs tabular-nums', tab === 'queue' ? 'bg-white/15 text-white' : 'bg-canvas text-ink-500')}>
                  {queueCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={cx(
                  'flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-sm font-medium transition',
                  tab === 'history' ? 'bg-shell-900 text-white' : 'text-ink-500 hover:text-ink-900',
                )}
              >
                <History className="size-3.5" strokeWidth={2} />
                Riwayat approved
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {tab === 'mine' && (
            <input
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink-700 focus:border-brand-500 focus:outline-none"
              aria-label="Filter bulan"
            />
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={RefreshCw}
            onClick={() => (tab === 'mine' ? mineQuery.reload() : tab === 'queue' ? queueQuery.reload() : historyQuery.reload())}
          >
            Segarkan
          </Button>
          <Button variant="primary" size="sm" icon={FilePlus2} onClick={() => setShowLog(true)}>
            Catat jam
          </Button>
        </div>
      </div>

      {tab === 'mine' ? (
        <>
          <MetricStrip
            items={[
              { label: 'Draft', value: formatHours(summary.draft.hours), hint: `${summary.draft.entries} entri · belum dikirim`, tone: 'neutral' },
              { label: 'Submitted', value: formatHours(summary.submitted.hours), hint: `${summary.submitted.entries} entri · menunggu PM`, tone: 'warn' },
              { label: 'Approved', value: formatHours(summary.approved.hours), hint: `${summary.approved.entries} entri · masuk burn rate`, tone: 'ok' },
              { label: 'Rejected', value: formatHours(summary.rejected.hours), hint: `${summary.rejected.entries} entri · perlu perbaikan`, tone: 'bad' },
            ]}
          />
          <Panel className="overflow-hidden">
            <PanelHeader
              title="Log Timesheet Saya"
              description="Validasi 0,5–16 jam per entri. Hanya entri approved yang memengaruhi burn rate proyek."
              meta={<Badge tone="neutral">{mine.length} entri</Badge>}
            />

            {mineQuery.loading && !mineQuery.data ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 5 }).map((_, index) => (
                  <SkeletonBlock key={index} className="h-12 w-full" />
                ))}
              </div>
            ) : mine.length === 0 ? (
              <EmptyState
                icon={Clock3}
                title="Belum ada timesheet"
                description="Catat jam kerja Anda pada task yang sedang dikerjakan, lalu kirim ke PM untuk disetujui."
                action={<Button variant="primary" icon={FilePlus2} onClick={() => setShowLog(true)}>Catat jam pertama</Button>}
              />
            ) : (
              <ul className="divide-y divide-line/80">
                {mine.map((entry) => (
                  <li
                    key={entry.id}
                    className={cx(
                      'grid grid-cols-1 gap-2 px-4 py-3 md:grid-cols-[92px_minmax(0,1fr)_130px_84px_120px_110px] md:items-center',
                      entry.status === 'rejected' && 'bg-bad-50/40',
                    )}
                  >
                    <div className="text-sm tabular-nums text-ink-600">{formatDateShort(entry.work_date)}</div>

                    <div className="min-w-0">
                      <p className="truncate text-md font-medium text-ink-900">{entry.task?.title ?? '—'}</p>
                      <p className="truncate text-xs text-ink-400">
                        <span className="font-mono">{entry.task?.code}</span> · {entry.project?.code} {entry.project?.name}
                      </p>
                      {entry.status === 'rejected' && entry.rejection_note && (
                        <p className="mt-1 rounded border border-bad-100 bg-bad-50 px-1.5 py-1 text-xs leading-snug text-bad-700">
                          Alasan PM: {entry.rejection_note}
                        </p>
                      )}
                    </div>

                    <div className="text-sm text-ink-500">{entry.work_notes?.slice(0, 46) ?? '—'}</div>

                    <div className="text-right text-md font-semibold tabular-nums text-ink-900">
                      {formatHours(entry.hours_logged, false)} j
                    </div>

                    <div className="md:text-center">
                      <TimesheetPill status={entry.status} />
                    </div>

                    <div className="flex justify-end gap-1.5">
                      {(entry.status === 'draft' || entry.status === 'rejected') && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Pencil}
                            onClick={() => setEditing(entry)}
                            disabled={busyId === entry.id}
                          >
                            Revisi
                          </Button>
                          <Button variant="soft" size="sm" icon={Send} loading={busyId === entry.id} onClick={() => void submitEntry(entry)}>
                            Kirim
                          </Button>
                        </>
                      )}
                      {entry.status === 'approved' && entry.cost_snapshot ? (
                        <span className="text-xs tabular-nums text-ink-400">{formatIDR(entry.cost_snapshot)}</span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      ) : tab === 'history' ? (
        <ApprovedHistory items={history} loading={historyQuery.loading} />
      ) : (
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Antrean Persetujuan"
            description={
              hasRole('executive')
                ? 'Semua entri submitted lintas proyek. Segregation of duties: Anda tidak dapat menyetujui entri sendiri.'
                : 'Entri submitted dari proyek yang Anda kelola. Persetujuan mengunci cost snapshot dan menulis audit log.'
            }
            meta={<Badge tone={queueCount > 0 ? 'warn' : 'ok'} dot>{queueCount} menunggu</Badge>}
          />

          {queueQuery.loading && !queueQuery.data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonBlock key={index} className="h-20 w-full" />
              ))}
            </div>
          ) : (queueQuery.data ?? []).length === 0 ? (
            <EmptyState icon={Check} title="Tidak ada yang menunggu" description="Semua timesheet pada proyek Anda sudah diputuskan." />
          ) : (
            <ul className="divide-y divide-line/80">
              {(queueQuery.data ?? []).map((entry) => (
                <li key={entry.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start gap-3">
                    <Avatar name={entry.user?.name ?? 'Engineer'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-md font-medium text-ink-900">{entry.user?.name}</p>
                        <span className="font-mono text-2xs text-ink-400">{entry.task?.code}</span>
                        <span className="text-xs text-ink-400">· {entry.project?.code}</span>
                      </div>
                      <p className="mt-0.5 truncate text-sm text-ink-600">{entry.task?.title ?? '—'}</p>
                      <p className="mt-1 text-xs text-ink-400">
                        {formatDateLong(entry.work_date)} · {formatHours(entry.hours_logged, false)} jam · cost impact{' '}
                        <span className="tabular-nums text-ink-600">{formatIDR(entry.projected_cost ?? 0)}</span>
                        {entry.work_notes ? ` · “${entry.work_notes}”` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={X}
                        onClick={() => setRejecting(entry)}
                        disabled={busyId === entry.id}
                      >
                        Tolak
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Check}
                        loading={busyId === entry.id}
                        onClick={() => void approve(entry)}
                      >
                        Setujui
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <LogTimesheetModal
        open={showLog}
        onClose={() => setShowLog(false)}
        currentUserId={user?.id ?? 0}
        onSaved={(submitted) => {
          setShowLog(false)
          mineQuery.reload()
          if (submitted) queueQuery.reload()
          toast.push({
            tone: 'ok',
            title: submitted ? 'Timesheet dikirim ke PM' : 'Draft tersimpan',
            description: submitted ? 'Entri masuk ke antrean persetujuan.' : 'Anda dapat mengirimnya nanti dari log.',
          })
        }}
      />

      <EditTimesheetModal
        entry={editing}
        onClose={() => setEditing(null)}
        onSaved={(submitted) => {
          setEditing(null)
          mineQuery.reload()
          if (submitted) queueQuery.reload()
          toast.push({
            tone: 'ok',
            title: submitted ? 'Revisi terkirim ke PM' : 'Revisi tersimpan',
            description: submitted
              ? 'Entri kembali ke antrean persetujuan dengan jam yang sudah dikoreksi.'
              : 'Entri masih berstatus draft dan dapat dikirim nanti.',
          })
        }}
      />

      <RejectModal
        entry={rejecting}
        onClose={() => setRejecting(null)}
        onRejected={() => {
          setRejecting(null)
          queueQuery.reload()
          mineQuery.reload()
          toast.push({ tone: 'ok', title: 'Timesheet ditolak', description: 'Alasan dikirim ke member dan tercatat di audit log.' })
        }}
      />
    </div>
  )
}

function LogTimesheetModal({
  open,
  onClose,
  currentUserId,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  currentUserId: number
  onSaved: (submitted: boolean) => void
}) {
  const [projectId, setProjectId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [form, setForm] = useState({
    work_date: new Date().toISOString().slice(0, 10),
    hours_logged: 6.5,
    work_notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const projects = useQuery<Project[]>(() => (open ? api.get<Project[]>('/projects') : Promise.resolve([])), [open])
  const board = useQuery<BoardPayload | null>(
    () => (open && projectId ? api.get<BoardPayload>(`/projects/${projectId}/tasks`) : Promise.resolve(null)),
    [open, projectId],
  )

  const tasks = useMemo(() => {
    const all = board.data?.tasks ?? []
    const mineTasks = all.filter((task) => task.assignee_id === currentUserId)
    return mineTasks.length > 0 ? mineTasks : all
  }, [board.data, currentUserId])

  async function save(submit: boolean) {
    if (!taskId) {
      setError('Pilih task yang dikerjakan terlebih dahulu.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await api.post('/timesheets', {
        task_id: Number(taskId),
        work_date: form.work_date,
        hours_logged: form.hours_logged,
        work_notes: form.work_notes || null,
        submit,
      })
      setForm((current) => ({ ...current, work_notes: '' }))
      onSaved(submit)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat jam kerja"
      description="Satu entri per task per tanggal. Durasi 0,5–16 jam; tanggal tidak boleh melewati hari ini."
      width={580}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="secondary" onClick={() => void save(false)} loading={saving} disabled={saving}>
            Simpan draft
          </Button>
          <Button variant="primary" icon={Send} onClick={() => void save(true)} loading={saving} disabled={saving}>
            Kirim ke PM
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}

        <FormGrid>
          <Field label="Proyek" required>
            <Select
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value)
                setTaskId('')
              }}
            >
              <option value="">Pilih proyek…</option>
              {(projects.data ?? []).map((project) => (
                <option key={project.id} value={project.id}>
                  {project.code} — {project.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Task" required hint={board.loading ? 'Memuat task…' : `${tasks.length} task tersedia`}>
            <Select value={taskId} onChange={(event) => setTaskId(event.target.value)} disabled={!projectId || board.loading}>
              <option value="">Pilih task…</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.code} — {task.title}
                </option>
              ))}
            </Select>
          </Field>
        </FormGrid>

        <FormGrid>
          <Field label="Tanggal kerja" required>
            <Input
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={form.work_date}
              onChange={(event) => setForm({ ...form, work_date: event.target.value })}
            />
          </Field>
          <Field label="Durasi" required hint="Maksimal 16 jam per entri">
            <Input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={form.hours_logged}
              onChange={(event) => setForm({ ...form, hours_logged: Number(event.target.value) })}
              suffix="jam"
            />
          </Field>
        </FormGrid>

        <Field label="Catatan pekerjaan" hint="Opsional, tetapi membantu PM memutuskan.">
          <Textarea
            value={form.work_notes}
            onChange={(event) => setForm({ ...form, work_notes: event.target.value })}
            placeholder="Contoh: Implementasi endpoint transfer + unit test idempotency."
          />
        </Field>

        {board.data && (
          <p className="flex items-start gap-1.5 rounded-lg bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-500">
            <CircleSlash className="mt-0.5 size-3 shrink-0" />
            Entri berstatus draft dapat diedit; setelah dikirim, hanya PM yang dapat menyetujui atau menolak.
          </p>
        )}
      </div>
    </Modal>
  )
}

function ApprovedHistory({ items, loading }: { items: Timesheet[]; loading: boolean }) {
  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title="Approved History"
        description="Entri yang sudah dikunci lewat DB transaction — cost snapshot tidak berubah walau tarif engineer diperbarui."
        meta={<Badge tone="ok" dot>{items.length} entri</Badge>}
      />
      {loading && items.length === 0 ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-11 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Check} title="Belum ada entri approved" description="Setujui timesheet dari antrean untuk melihat riwayatnya di sini." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-surface-muted/50">
                {['Engineer', 'Proyek & task', 'Tanggal', 'Jam', 'Cost impact', 'Disetujui'].map((header) => (
                  <th key={header} className="whitespace-nowrap px-3 py-2 text-2xs font-medium uppercase tracking-[0.08em] text-ink-400">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {items.map((entry) => (
                <tr key={entry.id} className="row-hover">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Avatar name={entry.user?.name ?? 'Engineer'} size="xs" />
                      <span className="truncate text-sm font-medium text-ink-800">{entry.user?.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="truncate text-sm text-ink-800">
                      <span className="font-mono text-2xs text-ink-400">{entry.project?.code}</span> {entry.task?.title}
                    </p>
                    <p className="font-mono text-2xs text-ink-400">{entry.task?.code}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums text-ink-500">{formatDateShort(entry.work_date)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-sm tabular-nums text-ink-700">{formatHours(entry.hours_logged, false)} j</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-sm tabular-nums text-ink-700">
                    {formatIDR(entry.cost_snapshot ?? entry.projected_cost ?? 0)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-ink-500">
                    {entry.approver?.name ?? '—'}
                    <span className="block text-2xs text-ink-400">{entry.approved_at ? formatDateShort(entry.approved_at) : ''}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}

function EditTimesheetModal({
  entry,
  onClose,
  onSaved,
}: {
  entry: Timesheet | null
  onClose: () => void
  onSaved: (submitted: boolean) => void
}) {
  const [hours, setHours] = useState(0)
  const [workDate, setWorkDate] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const key = entry?.id ?? 0
  const [loadedKey, setLoadedKey] = useState(0)
  if (entry && key !== loadedKey) {
    setLoadedKey(key)
    setHours(entry.hours_logged)
    setWorkDate(entry.work_date)
    setNotes(entry.work_notes ?? '')
    setError(null)
  }

  async function save(submit: boolean) {
    if (!entry) return

    if (hours < 0.5 || hours > 16) {
      setError('Durasi harus antara 0,5 dan 16 jam per entri.')
      return
    }
    if (workDate > new Date().toISOString().slice(0, 10)) {
      setError('Tanggal kerja tidak boleh melewati hari ini.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await api.patch(`/timesheets/${entry.id}`, {
        hours_logged: hours,
        work_date: workDate,
        work_notes: notes || null,
      })
      if (submit) {
        await api.post(`/timesheets/${entry.id}/submit`)
      }
      onSaved(submit)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={Boolean(entry)}
      onClose={onClose}
      title="Revisi entri timesheet"
      description="Perbaiki durasi, tanggal, atau catatan lalu kirim ulang ke PM untuk disetujui."
      width={520}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="secondary" onClick={() => void save(false)} loading={saving}>
            Simpan draft
          </Button>
          <Button variant="primary" icon={Send} onClick={() => void save(true)} loading={saving}>
            Simpan &amp; kirim
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        {entry && (
          <div className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm leading-relaxed text-ink-600">
            <span className="font-mono">{entry.task?.code}</span> · {entry.task?.title}
            <span className="mt-0.5 block text-xs text-ink-400">
              {entry.project?.code} · status saat ini {entry.status}
              {entry.rejection_note ? ` · alasan PM: ${entry.rejection_note}` : ''}
            </span>
          </div>
        )}

        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}

        <FormGrid>
          <Field label="Tanggal kerja" required>
            <Input
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={workDate}
              onChange={(event) => setWorkDate(event.target.value)}
            />
          </Field>
          <Field label="Durasi" required hint="0,5–16 jam per entri">
            <Input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
              suffix="jam"
            />
          </Field>
        </FormGrid>

        <Field label="Catatan pekerjaan">
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Apa yang dikerjakan pada entri ini?" />
        </Field>

        <p className="flex items-start gap-1.5 rounded-lg bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-500">
          <CircleSlash className="mt-0.5 size-3 shrink-0" />
          Setelah dikirim, entri terkunci dari perubahan sampai PM memutuskan (approve / reject).
        </p>
      </div>
    </Modal>
  )
}

function RejectModal({
  entry,
  onClose,
  onRejected,
}: {
  entry: Timesheet | null
  onClose: () => void
  onRejected: () => void
}) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = note.trim().length >= 10

  async function reject() {
    if (!entry) return
    if (!valid) {
      // Mirrors the API's HTTP 422 branch from activity diagram 2.
      setError('Alasan penolakan wajib diisi minimal 10 karakter.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await api.post(`/timesheets/${entry.id}/reject`, { rejection_note: note.trim() })
      setNote('')
      onRejected()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={Boolean(entry)}
      onClose={onClose}
      title="Tolak timesheet"
      description="Alasan penolakan wajib diisi minimal 10 karakter dan akan tampil pada log member."
      width={520}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="danger" onClick={reject} loading={saving}>
            Tolak entri
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {entry && (
          <div className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm leading-relaxed text-ink-600">
            <span className="font-medium text-ink-800">{entry.user?.name}</span> · {entry.task?.code} ·{' '}
            {formatDateShort(entry.work_date)} · {formatHours(entry.hours_logged, false)} jam
            {entry.work_notes ? <span className="block text-ink-400">“{entry.work_notes}”</span> : null}
          </div>
        )}

        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}

        <Field
          label="Alasan penolakan"
          required
          hint={
            <span className={cx(note.trim().length < 10 ? 'text-ink-400' : 'text-ok-600')}>
              {note.trim().length}/10 karakter minimum
            </span>
          }
        >
          <Textarea
            value={note}
            invalid={note.length > 0 && !valid}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Contoh: Durasi melebihi batas harian 8 jam; mohon dipecah per sub-task."
          />
        </Field>

        <div className="flex items-start gap-2 rounded-lg bg-canvas px-3 py-2">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-ink-400" />
          <p className="text-xs leading-relaxed text-ink-500">
            Reject tidak menghapus entri: status berubah menjadi <span className="font-medium text-ink-700">rejected</span>,
            member dapat memperbaiki lalu mengirim ulang.
          </p>
        </div>
      </div>
    </Modal>
  )
}
