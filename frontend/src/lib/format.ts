import type {
  CapacityBand,
  HealthStatus,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
  TimesheetStatus,
} from './types'

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const MONTHS_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value.length <= 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value: string | null | undefined): string {
  const date = toDate(value)
  if (!date) return '—'
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`
}

export function formatDateShort(value: string | null | undefined): string {
  const date = toDate(value)
  if (!date) return '—'
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

export function formatDateLong(value: string | null | undefined): string {
  const date = toDate(value)
  if (!date) return '—'
  return `${DAYS_SHORT[date.getDay()]}, ${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`
}

export function formatDateTime(value: string | null | undefined): string {
  const date = toDate(value)
  if (!date) return '—'
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()} · ${time}`
}

export function relativeTime(value: string | null | undefined): string {
  const date = toDate(value)
  if (!date) return '—'
  const diff = Date.now() - date.getTime()
  const minutes = Math.round(diff / 60000)

  if (minutes < 1) return 'baru saja'
  if (minutes < 60) return `${minutes} menit lalu`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} jam lalu`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} hari lalu`
  return formatDate(value)
}

export function daysUntil(value: string | null | undefined): number | null {
  const date = toDate(value)
  if (!date) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((date.getTime() - today.getTime()) / 86400000)
}

/** Rp 480.000.000 / Rp 480,0 jt / Rp 1,47 M */
export function formatIDR(value: number | null | undefined, options: { compact?: boolean } = {}): string {
  const amount = Number(value ?? 0)

  if (options.compact) {
    if (Math.abs(amount) >= 1_000_000_000) return `Rp ${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} M`
    if (Math.abs(amount) >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`
    if (Math.abs(amount) >= 1_000) return `Rp ${(amount / 1_000).toFixed(0)} rb`
  }

  return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount)}`
}

export function formatHours(value: number | null | undefined, withUnit = true): string {
  const hours = Number(value ?? 0)
  const rounded = Math.round(hours * 10) / 10
  const text = new Intl.NumberFormat('id-ID', { minimumFractionDigits: Number.isInteger(rounded) ? 0 : 1, maximumFractionDigits: 1 }).format(rounded)
  return withUnit ? `${text} j` : text
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  return new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value ?? 0))
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  return `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value ?? 0))}%`
}

export function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, value))
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((part) => part.charAt(0).toUpperCase()).join('') || '??'
}

export const ROLE_LABEL: Record<Role, string> = {
  executive: 'Executive',
  pm: 'Project Manager',
  member: 'Team Member',
}

export const ROLE_SHORT: Record<Role, string> = {
  executive: 'EXEC',
  pm: 'PM',
  member: 'MBR',
}

export const HEALTH_META: Record<HealthStatus, { label: string; tone: 'ok' | 'warn' | 'bad'; swatch: string }> = {
  on_track: { label: 'On Track', tone: 'ok', swatch: 'bg-ok-500' },
  at_risk: { label: 'At Risk', tone: 'warn', swatch: 'bg-warn-500' },
  over_budget: { label: 'Over Budget', tone: 'bad', swatch: 'bg-bad-500' },
}

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
}

export const TASK_STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done']

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
}

export const TIMESHEET_STATUS_LABEL: Record<TimesheetStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
}

export const CAPACITY_META: Record<CapacityBand, { label: string; tone: 'ok' | 'warn' | 'bad' }> = {
  under_utilized: { label: 'Under-utilized', tone: 'ok' },
  optimal: { label: 'Optimal', tone: 'ok' },
  over_allocated: { label: 'Over-allocated', tone: 'bad' },
}

/** ISO week (Mon–Sun) containing the given date, as yyyy-mm-dd. */
export function startOfWeek(date = new Date()): string {
  const copy = new Date(date)
  const day = copy.getDay()
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  copy.setHours(0, 0, 0, 0)
  return copy.toISOString().slice(0, 10)
}

export function addWeeks(isoDate: string, weeks: number): string {
  const date = new Date(`${isoDate}T00:00:00`)
  date.setDate(date.getDate() + weeks * 7)
  return date.toISOString().slice(0, 10)
}

export function actionLabel(action: string): string {
  const map: Record<string, string> = {
    'allocation.created': 'Alokasi dibuat',
    'allocation.over_allocation_override': 'Override over-allocation',
    'allocation.deleted': 'Alokasi dihapus',
    'project.created': 'Proyek dibuat',
    'project.updated': 'Proyek diperbarui',
    'milestone.created': 'Milestone dibuat',
    'milestone.updated': 'Milestone diperbarui',
    'task.created': 'Task dibuat',
    'task.status_changed': 'Status task berubah',
    'timesheet.submitted': 'Timesheet dikirim',
    'timesheet.approved': 'Timesheet disetujui',
    'timesheet.rejected': 'Timesheet ditolak',
    'user.created': 'Pengguna dibuat',
    'user.updated': 'Pengguna diperbarui',
  }
  return map[action] ?? action
}

export function actionTone(action: string): 'ok' | 'warn' | 'bad' | 'brand' {
  if (action.includes('approved') || action.includes('created')) return 'ok'
  if (action.includes('override')) return 'warn'
  if (action.includes('rejected') || action.includes('deleted')) return 'bad'
  return 'brand'
}
