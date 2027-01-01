import { Area, Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface Mark { key: string; name: string; type: 'line' | 'dots' | 'bar' | 'area'; tone: string }

const label = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
const tick = { fill: 'var(--muted)', fontSize: 12 }

/** Null values are not joined up, so a day with no data shows as a gap. */
export default function Plot({ rows, marks, fit }: { rows: object[]; marks: Mark[]; fit: boolean }) {
  const bars = marks.some((m) => m.type === 'bar')
  return (
    <div data-testid="plot">
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="date" tickFormatter={label} tick={tick} stroke="var(--line)" minTickGap={24} />
          <YAxis domain={fit ? ['dataMin', 'dataMax'] : bars ? [0, 'auto'] : ['auto', 'auto']} allowDataOverflow={false} tickFormatter={(v) => String(Math.round(v))} tick={tick} stroke="var(--line)" />
          <Tooltip labelFormatter={(v) => label(String(v))} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)' }} itemStyle={{ color: 'var(--text)' }} />
          <Legend formatter={(v) => <span style={{ color: 'var(--text)' }}>{v}</span>} />
          {marks.map((m) => m.type === 'area'
            ? <Area key={m.key} dataKey={m.key} name={m.name} fill={`var(--${m.tone})`} fillOpacity={0.18} stroke="none" isAnimationActive={false} />
            : m.type === 'bar'
              ? <Bar key={m.key} dataKey={m.key} name={m.name} fill={`var(--${m.tone})`} isAnimationActive={false} />
              : <Line key={m.key} dataKey={m.key} name={m.name} stroke={m.type === 'dots' ? 'none' : `var(--${m.tone})`} strokeWidth={2}
                dot={m.type === 'dots' ? { fill: `var(--${m.tone})`, r: 3 } : rows.length < 15 ? { r: 2 } : false} isAnimationActive={false} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
