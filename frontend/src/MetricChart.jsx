import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatDays } from './metrics.js'

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const { name, value, count } = payload[0].payload
  return (
    <div className="tooltip">
      <strong>{formatDays(value)}</strong>
      <div>{name}</div>
      <div>
        Average of {count} {count === 1 ? 'PR' : 'PRs'}
      </div>
    </div>
  )
}

// bars: [{ name, value, count }], with value in days
function MetricChart({ title, bars, average }) {
  const visibleBars = bars.filter((bar) => bar.value != null)

  return (
    <section className="chart">
      <h2>{title}</h2>
      {average != null && (
        <p className="chart-note">Dashed line: repo average, {formatDays(average)}</p>
      )}
      {visibleBars.length === 0 ? (
        <p className="empty">No data for this selection.</p>
      ) : (
        <ResponsiveContainer width="100%" height={visibleBars.length * 28 + 60}>
          <BarChart data={visibleBars} layout="vertical" margin={{ right: 24 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis
              type="number"
              unit=" d"
              domain={[0, 'auto']}
              stroke="var(--border)"
              tick={{ fill: 'var(--text)', fontSize: 13 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={104}
              interval={0}
              stroke="var(--border)"
              tick={{ fill: 'var(--text)', fontSize: 13 }}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
            <Bar
              dataKey="value"
              fill="var(--series)"
              barSize={16}
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            />
            {average != null && (
              <ReferenceLine
                x={average}
                stroke="var(--text)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
                ifOverflow="extendDomain"
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  )
}

export default MetricChart
