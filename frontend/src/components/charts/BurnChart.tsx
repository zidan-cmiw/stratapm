import { useMemo } from 'react'
import { cx } from '../../lib/cx'
import { formatHours, formatPercent } from '../../lib/format'
import type { BurnSummary } from '../../lib/types'

const ACTUAL_TONE: Record<string, string> = {
  on_track: 'bg-brand-500',
  at_risk: 'bg-warn-500',
  over_budget: 'bg-bad-500',
}

const ACTUAL_TEXT: Record<string, string> = {
  on_track: 'text-brand-700',
  at_risk: 'text-warn-700',
  over_budget: 'text-bad-700',
}

const TICKS = [120, 100, 75, 50, 25, 0]

/**
 * Budget vs actual burn per project, drawn as grouped columns: budget ceiling, actual
 * burn, task progress. That three-series shape is the one in mockup 02, so burn
 * outrunning progress is visible without opening a table.
 */
export function BurnChart({
  projects,
  onSelect,
  activeCode,
}: {
  projects: BurnSummary[]
  onSelect?: (project: BurnSummary) => void
  activeCode?: string | null
}) {
  const rows = useMemo(() => [...projects].sort((a, b) => b.burn_rate_pct - a.burn_rate_pct), [projects])
  const scaleMax = 120
  const barArea = 208

  return (
    <div className="px-4 pb-4 pt-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-end gap-3 text-2xs text-ink-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-line-strong" aria-hidden="true" /> Budget 100%
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-brand-500" aria-hidden="true" /> Actual burn
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-ok-500" aria-hidden="true" /> Progres task
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[560px] grid-cols-[34px_minmax(0,1fr)] gap-x-2 gap-y-1">
        <span />
        <div className="flex gap-2 overflow-hidden">
          {rows.map((project) => (
            <span
              key={`value-${project.project_id}`}
              className={cx('min-w-0 flex-1 truncate text-center text-2xs font-semibold tabular-nums', ACTUAL_TEXT[project.health_status])}
              title={`${project.name} · ${formatPercent(project.burn_rate_pct)}`}
            >
              {formatPercent(project.burn_rate_pct, 0)}
            </span>
          ))}
        </div>

        <div className="flex flex-col justify-between pb-1 text-2xs tabular-nums text-ink-300" style={{ height: barArea }} aria-hidden="true">
          {TICKS.map((tick) => (
            <span key={tick}>{tick}%</span>
          ))}
        </div>

        <div className="relative" style={{ height: barArea }}>
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {TICKS.map((tick) => (
              <span
                key={tick}
                className={cx(
                  'absolute inset-x-0 border-t',
                  tick === 100 ? 'border-dashed border-ink-900/25' : tick === 0 ? 'border-line' : 'border-line/60',
                )}
                style={{ bottom: `${(tick / scaleMax) * 100}%` }}
              />
            ))}
          </div>

          <div className="relative flex h-full min-w-0 items-end gap-2">
            {rows.map((project, index) => {
              const actual = project.burn_rate_pct
              const progress = project.progress_pct
              const actualHeight = Math.min(100, (actual / scaleMax) * 100)
              const progressHeight = Math.min(100, (progress / scaleMax) * 100)
              const isActive = activeCode === project.code

              return (
                <button
                  key={project.project_id}
                  type="button"
                  onClick={() => onSelect?.(project)}
                  title={`${project.code} · burn ${formatPercent(actual)} · progres ${formatPercent(progress)} · ${formatHours(project.approved_hours, false)}/${formatHours(project.budget_hours, false)} jam`}
                  aria-label={`${project.name}: burn ${formatPercent(actual)}, progres ${formatPercent(progress)}`}
                  className={cx(
                    'group flex h-full min-w-0 flex-1 items-end justify-center gap-1 rounded-md pb-1 transition-colors duration-150',
                    onSelect && 'hover:bg-canvas/70',
                    isActive && 'bg-brand-50/60',
                  )}
                >
                  <span
                    className="bar-enter w-[8px] rounded-t-[2px] bg-line-strong"
                    style={{ height: `${(100 / scaleMax) * 100}%`, animationDelay: `${index * 45}ms` }}
                  />
                  <span
                    className={cx('bar-enter w-[14px] rounded-t-[2px]', ACTUAL_TONE[project.health_status])}
                    style={{ height: `${actualHeight}%`, animationDelay: `${index * 45 + 40}ms` }}
                  />
                  <span
                    className="bar-enter w-[8px] rounded-t-[2px] bg-ok-500/85"
                    style={{ height: `${progressHeight}%`, animationDelay: `${index * 45 + 80}ms` }}
                  />
                </button>
              )
            })}
          </div>
        </div>

        <span />
        <div className="flex gap-2 overflow-hidden">
          {rows.map((project) => (
            <span key={`label-${project.project_id}`} className="min-w-0 flex-1 text-center">
              <span className="block font-mono text-2xs text-ink-500">{project.code}</span>
              <span className="block truncate text-2xs text-ink-400">{project.name.split(' ')[0]}</span>
            </span>
          ))}
        </div>
        </div>
      </div>

      <p className="mt-2 text-2xs text-ink-300 sm:hidden">Geser ke samping untuk melihat seluruh proyek.</p>
    </div>
  )
}
