import type { HealthStatus, Role, TaskPriority, TaskStatus, TimesheetStatus } from '../lib/types'
import {
  HEALTH_META,
  PRIORITY_LABEL,
  ROLE_LABEL,
  TASK_STATUS_LABEL,
  TIMESHEET_STATUS_LABEL,
} from '../lib/format'
import { Badge } from './ui/core'

export function HealthPill({ status }: { status: HealthStatus }) {
  const meta = HEALTH_META[status]
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  )
}

const PRIORITY_TONE: Record<TaskPriority, 'bad' | 'warn' | 'neutral'> = {
  critical: 'bad',
  high: 'warn',
  medium: 'neutral',
  low: 'neutral',
}

export function PriorityPill({ priority }: { priority: TaskPriority }) {
  return (
    <Badge tone={PRIORITY_TONE[priority]} dot={priority === 'critical'}>
      {PRIORITY_LABEL[priority]}
    </Badge>
  )
}

const TIMESHEET_TONE: Record<TimesheetStatus, 'neutral' | 'warn' | 'ok' | 'bad'> = {
  draft: 'neutral',
  submitted: 'warn',
  approved: 'ok',
  rejected: 'bad',
}

export function TimesheetPill({ status }: { status: TimesheetStatus }) {
  return (
    <Badge tone={TIMESHEET_TONE[status]} dot>
      {TIMESHEET_STATUS_LABEL[status]}
    </Badge>
  )
}

const TASK_TONE: Record<TaskStatus, 'neutral' | 'brand' | 'warn' | 'ok'> = {
  todo: 'neutral',
  in_progress: 'brand',
  in_review: 'warn',
  done: 'ok',
}

export function TaskStatusPill({ status }: { status: TaskStatus }) {
  return (
    <Badge tone={TASK_TONE[status]} dot>
      {TASK_STATUS_LABEL[status]}
    </Badge>
  )
}

const ROLE_TONE: Record<Role, 'brand' | 'neutral' | 'ok'> = {
  executive: 'brand',
  pm: 'neutral',
  member: 'ok',
}

export function RolePill({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONE[role]}>{ROLE_LABEL[role]}</Badge>
}

export function OverAllocationTag({ excess }: { excess: number }) {
  return (
    <Badge tone="bad" dot>
      +{excess.toFixed(1)} j over
    </Badge>
  )
}
