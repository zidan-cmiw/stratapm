import { useMemo } from 'react'
import { cx } from '../../lib/cx'
import { formatHours, formatIDR, formatPercent } from '../../lib/format'
import type { BurnSummary } from '../../lib/types'

const TONE_FILL: Record<string, string> = {
  on_track: 'bg-ok-500',
  at_risk: 'bg-warn-500',
  over_budget: 'bg-bad-500',
}

const TONE_TEXT: Record<string, string> = {
  on_track: 'text-ok-700',
  at_risk: 'text-warn-700',
  over_budget: 'text-bad-700',
}

/**
 * Budget vs Actual burn per project. Bars are scaled to the worst burn so an overrun
 * visibly crosses the dashed 100% ceiling; the ink tick marks task progress, so
 * "burn leads progress" is readable without a legend lookup.
 */
export function BurnChart({
  projects,
  metric = 'hours',
  onSelect,
  activeCode,
}: {
  projects: BurnSummary[]
  metric?: 'hours' | 'cost'
  onSelect?: (project: BurnSummary) => void
  activeCode?: string | null
}) {
  const rows = useMemo(() => [...projects].sort((a, b) => b.burn_rate_pct - a.burn_rate_pct), [projects])

  const maxValue = Math.max(120, ...rows.map((project) => (metric === 'hours' ? project.hours_burn_pct : project.cost_burn_pct)))
  const scaleMax = Math.ceil(maxValue / 20) * 20
  const ceiling = (100 / scaleMax) * 100

  return (
    <div className="px-4 pb-3 pt-3.5">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="meta-label">{metric === 'hours' ? 'Jam terpakai vs anggaran' : 'Biaya aktual vs anggaran'}</span>
        <div className="flex items-center gap-3 text-2xs text-ink-400">
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-3 bg-ink-900/50" /> progres task
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-px bg-ink-900/25" /> batas 100%
          </span>
        </div>
      </div>

      <ul className="divide-y divide-line/70">
        {rows.map((project) => {
          const value = metric === 'hours' ? project.hours_burn_pct : project.cost_burn_pct
          const width = Math.min(100, (value / scaleMax) * 100)
          const progressWidth = Math.min(100, (project.progress_pct / scaleMax) * 100)
          const isActive = activeCode === project.code

          return (
            <li key={project.project_id}>
              <button
                type="button"
                onClick={() => onSelect?.(project)}
                className={cx(
                  'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-md px-1 py-2 text-left transition-colors duration-150 ease-[var(--ease-out)] sm:grid-cols-[150px_minmax(0,1fr)_96px] sm:gap-y-0 sm:py-[7px]',
                  onSelect && 'hover:bg-canvas',
                  isActive && 'bg-brand-50/60',
                )}
              >
                <span className="order-1 min-w-0">
                  <span className="block font-mono text-2xs leading-tight text-ink-400">{project.code}</span>
                  <span className="block truncate text-sm font-medium leading-tight text-ink-800" title={project.name}>
                    {project.name}
                  </span>
                </span>

                <span className="relative order-3 col-span-2 block h-[16px] sm:order-2 sm:col-span-1">
                  <span className="absolute inset-x-0 top-1/2 h-[7px] -translate-y-1/2 rounded-full bg-line/80" />
                  <span
                    className={cx('absolute left-0 top-1/2 h-[7px] -translate-y-1/2 rounded-full', TONE_FILL[project.health_status])}
                    style={{ width: `${width}%` }}
                  />
                  <span
                    className="absolute -top-0.5 bottom-[-2px] w-px border-l border-dashed border-ink-900/30"
                    style={{ left: `${ceiling}%` }}
                    aria-hidden="true"
                  />
                  <span
                    className="absolute top-1/2 h-[13px] w-[2px] -translate-y-1/2 rounded-full bg-ink-900/70"
                    style={{ left: `${progressWidth}%` }}
                    aria-hidden="true"
                  />
                </span>

                <span className="order-2 whitespace-nowrap text-right sm:order-3">
                  <span className={cx('block text-sm font-semibold leading-tight tabular-nums', TONE_TEXT[project.health_status])}>
                    {formatPercent(value)}
                  </span>
                  <span className="block text-2xs leading-tight tabular-nums text-ink-400">
                    {metric === 'hours'
                      ? `${formatHours(project.approved_hours, false)}/${formatHours(project.budget_hours, false)} j`
                      : formatIDR(project.actual_cost, { compact: true })}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="mt-1 hidden grid-cols-[150px_minmax(0,1fr)_96px] gap-3 border-t border-line/70 pt-1 sm:grid">
        <span />
        <span className="flex items-center justify-between">
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
            <span key={tick} className="text-2xs tabular-nums text-ink-300">
              {Math.round(scaleMax * tick)}%
            </span>
          ))}
        </span>
        <span />
      </div>
      <p className="mt-2 border-t border-line/70 pt-1.5 text-2xs tabular-nums text-ink-300 sm:hidden">
        Skala 0–{scaleMax}% · garis putus-putus menandai batas 100%
      </p>
    </div>
  )
}
