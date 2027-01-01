/** A small line with no axes, a marker on each of the latest values. One value is shown as a single marker. */
export function Spark({ values, tone, band }: { values: number[]; tone: string; band?: boolean }) {
  const last = values.slice(-7)
  const min = Math.min(...last), span = Math.max(...last) - min
  const y = (v: number) => (span ? 34 - ((v - min) / span) * 28 : 20)
  const x = (i: number) => (last.length === 1 ? 92 : 4 + (i / (last.length - 1)) * 112)
  return (
    <svg className="spark" viewBox="0 0 120 40" aria-hidden="true">
      {band && last.length > 1 && <polyline points={last.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={`var(--${tone})`} strokeWidth="10" opacity=".3" />}
      {last.length > 1 && <polyline points={last.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={`var(--${tone})`} strokeWidth="1.5" />}
      {last.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="var(--card)" stroke={`var(--${tone})`} strokeWidth="1.5" />)}
    </svg>
  )
}
