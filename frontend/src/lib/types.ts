export type Role = 'executive' | 'pm' | 'member'

export type HealthStatus = 'on_track' | 'at_risk' | 'over_budget'
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed'
export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'
export type TimesheetStatus = 'draft' | 'submitted' | 'approved' | 'rejected'
export type CapacityBand = 'under_utilized' | 'optimal' | 'over_allocated'

export interface Department {
  id: number
  code: string
  name: string
  engineer_count?: number
  user_count?: number
}

export interface User {
  id: number
  name: string
  email: string
  role: Role
  initials: string
  department_id: number | null
  department?: { id: number; code: string; name: string } | null
  weekly_capacity_hours: number
  hourly_rate?: number
  is_active: boolean
  created_at?: string
}

export interface BurnSummary {
  project_id: number
  code: string
  name: string
  client_name: string
  manager_name?: string | null
  status: ProjectStatus
  start_date: string
  end_date: string
  budget_hours: number
  budget_amount: number
  approved_hours: number
  actual_cost: number
  remaining_hours: number
  remaining_amount: number
  pending_hours: number
  hours_burn_pct: number
  cost_burn_pct: number
  burn_rate_pct: number
  progress_pct: number
  total_tasks: number
  done_tasks: number
  health_status: HealthStatus
  is_over_budget: boolean
  approved_entries: number
  pending_entries: number
}

export interface Milestone {
  id: number
  project_id: number
  title: string
  due_date: string
  status: 'pending' | 'in_progress' | 'completed'
  sort_order: number
  completion_pct?: number
  task_count?: number
  done_task_count?: number
}

export interface RosterMember {
  allocation_id: number
  user_id: number
  name: string
  initials: string
  department: string | null
  allocated_hours_per_week: number
  total_allocated_hours: number
  weekly_capacity_hours: number
  utilisation: number
  status: CapacityBand
  start_date: string
  end_date: string
  is_override: boolean
}

export interface Project {
  id: number
  code: string
  name: string
  client_name: string
  manager_id: number
  manager?: { id: number; name: string; email: string } | null
  budget_hours: number
  budget_amount: number
  status: ProjectStatus
  health_status: HealthStatus
  start_date: string
  end_date: string
  burn: BurnSummary | null
  milestones?: Milestone[]
  roster?: RosterMember[]
  task_counts?: { total: number; done: number } | Record<TaskStatus, number>
  created_at?: string
}

export interface Task {
  id: number
  project_id: number
  milestone_id: number | null
  milestone?: { id: number; title: string } | null
  assignee_id: number | null
  assignee?: { id: number; name: string; initials: string | null } | null
  code: string
  title: string
  priority: TaskPriority
  status: TaskStatus
  estimated_hours: number
  logged_hours: number
  due_date: string | null
  is_overdue: boolean
  created_at?: string
}

export interface BoardPayload {
  project: { id: number; code: string; name: string }
  columns: Record<TaskStatus, Task[]>
  tasks: Task[]
}

export interface CapacityProjectSlice {
  allocation_id: number
  project_id: number
  code: string
  name: string
  hours: number
}

export interface CapacityCell {
  week_start: string
  hours: number
  utilisation: number
  status: CapacityBand
  projects: CapacityProjectSlice[]
}

export interface CapacityRow {
  user_id: number
  name: string
  role: Role
  department: { id: number; code: string; name: string } | null
  weekly_capacity_hours: number
  hourly_rate?: number
  weeks: CapacityCell[]
  total_hours: number
  peak_utilisation: number
}

export interface CapacityWeek {
  start: string
  end: string
  label: string
  iso_week: number
  is_current: boolean
}

export interface CapacityAlert {
  user_id: number
  user_name: string
  department: string | null
  week_start: string
  hours: number
  capacity: number
  utilisation: number
  excess_hours: number
}

/** Portfolio attention card used by the dashboard (mockup 02 "Team Capacity Alerts"). */
export interface CapacityAttention {
  user_id: number
  name: string
  department: string | null
  capacity_hours: number
  peak_hours: number
  peak_utilisation: number
  excess_hours: number
  weeks_over: number
  week_start: string
  projects: Array<{ code: string; name: string; hours: number }>
  suggestion: { user_id: number; name: string; available_hours: number; same_department: boolean } | null
}

export interface CapacityMatrix {
  weeks: CapacityWeek[]
  rows: CapacityRow[]
  alerts: CapacityAlert[]
  summary: {
    engineers: number
    over_allocated_engineers: number
    alerts: number
    allocated_hours: number
    capacity_hours: number
    avg_utilisation: number
  }
}

export interface GuardWeek {
  week_start: string
  week_label: string
  existing_hours: number
  requested_hours: number
  total_hours: number
  capacity_hours: number
  utilisation: number
  excess_hours: number
  status: CapacityBand
  projects: CapacityProjectSlice[]
}

export interface GuardAlternative {
  user_id: number
  name: string
  department: string | null
  same_department: boolean
  allocated_hours: number
  capacity_hours: number
  available_hours: number
  utilisation: number
  fits_request: boolean
  week_start: string
}

export interface GuardResult {
  user: { id: number; name: string; department_id: number | null; weekly_capacity_hours: number }
  requested_hours_per_week: number
  over_allocated: boolean
  excess_hours: number
  utilisation: number
  status: CapacityBand
  weeks: GuardWeek[]
  worst_week: GuardWeek | null
  alternatives: GuardAlternative[]
}

export interface Allocation {
  id: number
  project_id: number
  project: { id: number; code: string; name: string } | null
  user_id: number
  user: User | null
  allocated_hours_per_week: number
  start_date: string
  end_date: string
  is_override: boolean
  created_at?: string
}

export interface Timesheet {
  id: number
  user_id: number
  user?: { id: number; name: string; initials: string | null } | null
  project_id: number
  project?: { id: number; code: string; name: string } | null
  task_id: number
  task?: { id: number; code: string; title: string } | null
  work_date: string
  hours_logged: number
  cost_snapshot?: number | null
  /** hours × engineer rate; locked value for approved entries (PM/Executive only). */
  projected_cost?: number | null
  status: TimesheetStatus
  work_notes: string | null
  rejection_note: string | null
  approved_by: number | null
  approver?: { id: number; name: string } | null
  approved_at: string | null
  created_at?: string
}

export interface TimesheetSummaryBucket {
  entries: number
  hours: number
}

export interface AuditLog {
  id: number
  actor_id: number | null
  actor?: { id: number; name: string; role: Role } | null
  action: string
  entity_type: string
  entity_id: number
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  created_at: string
}

export interface Kpi {
  key: string
  label: string
  value: number
  unit: string
  hint: string
}

export interface TrendPoint {
  week_start: string
  label: string
  hours: number
  cost: number
}

export interface DashboardPayload {
  kpis: Kpi[]
  totals: {
    projects: number
    active_projects: number
    budget_hours: number
    budget_amount: number
    approved_hours: number
    actual_cost: number
    hours_burn_pct: number
    cost_burn_pct: number
    remaining_amount: number
    on_track: number
    at_risk: number
    over_budget: number
  }
  projects: BurnSummary[]
  capacity: {
    weeks: CapacityWeek[]
    alerts: CapacityAlert[]
    summary: CapacityMatrix['summary']
    attention: CapacityAttention[]
  }
  trend: TrendPoint[]
  recent_audit: AuditLog[]
}

export interface AuthPayload {
  token: string
  token_type: string
  user: User
  permissions: string[]
}

export interface MePayload {
  user: User
  department: { id: number; code: string; name: string } | null
  permissions: string[]
  capacity: { weekly_capacity_hours: number }
}

export interface Envelope<T> {
  data: T
  meta: Record<string, unknown>
  message: string
}

export interface ValidationErrorEnvelope {
  data: null
  message: string
  errors?: Record<string, string[]>
  guard?: GuardResult
  code?: string
}
