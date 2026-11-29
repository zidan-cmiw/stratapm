import { useId } from 'react'
import { formatIDR } from '../../lib/format'
import type { TrendPoint } from '../../lib/types'

/**
 * Six-week cost burn velocity. One series, an accurate baseline, and the latest point
 * called out — a chart someone can read in two seconds from across the room.
 */
export function TrendChart({ points, height = 96 }: { points: TrendPoint[]; height?: number }) {
  const gradientId = useId()

  if (points.length === 0) {
    return <div className="h-24 rounded-lg bg-canvas" aria-hidden="true" />
  }

  const width = 320
  const padding = { top: 8, right: 6, bottom: 16, left: 6 }
  const innerWidth = width - padding.left - padding.right
  const innerHeight = height - padding.top - padding.bottom

  const max = Math.max(...points.map((point) => point.cost), 1)
  const step = points.length > 1 ? innerWidth / (points.length - 1) : innerWidth

  const coords = points.map((point, index) => ({
    x: padding.left + index * step,
    y: padding.top + innerHeight - (point.cost / max) * innerHeight,
    point,
  }))

  const line = coords
    .map((coord, index) => `${index === 0 ? 'M' : 'L'}${coord.x.toFixed(2)},${coord.y.toFixed(2)}`)
    .join(' ')
  const area = `${line} L${coords[coords.length - 1].x.toFixed(2)},${padding.top + innerHeight} L${coords[0].x.toFixed(2)},${padding.top + innerHeight} Z`
  const last = coords[coords.length - 1]

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Tren biaya burn enam minggu terakhir">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          stroke="#E4E8F0"
          strokeWidth="1"
        />

        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="#4F46E5" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />

        {coords.map((coord) => (
          <circle key={coord.point.week_start} cx={coord.x} cy={coord.y} r="2" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="1.5" />
        ))}

        <circle cx={last.x} cy={last.y} r="4" fill="#4F46E5" fillOpacity="0.12" />
        <circle cx={last.x} cy={last.y} r="2.5" fill="#4F46E5" />

        {coords.map((coord, index) => (
          <text
            key={`label-${coord.point.week_start}`}
            x={coord.x}
            y={height - 3}
            textAnchor={index === 0 ? 'start' : index === coords.length - 1 ? 'end' : 'middle'}
            className="fill-ink-400"
            style={{ fontSize: 7.5, fontFamily: 'inherit' }}
          >
            {coord.point.label}
          </text>
        ))}
      </svg>

      <div className="mt-1 flex items-baseline justify-between">
        <span className="text-xs text-ink-400">Minggu terakhir</span>
        <span className="text-md font-semibold tabular-nums text-ink-900">{formatIDR(last.point.cost, { compact: true })}</span>
      </div>
    </div>
  )
}
