import { CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { dayNumber } from '../../lib/nutrition/dates'

const label = (day: number) => new Date(day * 86_400_000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function WeightChart({ points, unit }: { points: { date: string; kg: number; trend: number }[]; unit: string }) {
  const rows = points.map((p) => ({ day: dayNumber(p.date), 'Weigh-in': p.kg, Trend: Math.round(p.trend * 100) / 100 }))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="day" type="number" allowDecimals={false} domain={['dataMin', 'dataMax']} tickFormatter={label} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--line)" />
        <YAxis domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(v) => String(Math.round(v))} allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--line)" />
        <Tooltip labelFormatter={(v) => label(Number(v))} formatter={(v) => `${v} ${unit}`}
          contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)' }} itemStyle={{ color: 'var(--text)' }} />
        <Legend formatter={(v) => <span style={{ color: 'var(--text)' }}>{v}</span>} />
        <Scatter dataKey="Weigh-in" fill="var(--muted)" isAnimationActive={false} />
        <Line dataKey="Trend" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
