import { useUnits } from '../../lib/useUnits'
import { lazy, Suspense, type FormEvent } from 'react'
import { trendWeight } from '../../lib/nutrition/coach'
import { localDate } from '../../lib/nutrition/dates'
import { put, remove, useStore } from '../../lib/sync/store'
import { numbers } from '../Field'

const WeightChart = lazy(() => import('./WeightChart'))

export function WeightCard() {
  const { data } = useStore()
  const f = useUnits()
  const points = trendWeight(data.weights)
  const latest = points[points.length - 1]

  function logWeight(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const date = String(new FormData(e.currentTarget).get('date'))
    const kg = f.toKg(numbers(e.currentTarget, 'kg').kg)
    if (date && kg >= 20 && kg <= 400) put('weights', { date, kg })
  }

  return (
    <section className="card">
      <h2>Weight</h2>
      <form className="row" onSubmit={logWeight}>
        <input type="date" name="date" aria-label="Weigh-in date" defaultValue={localDate()} required />
        <input type="number" name="kg" aria-label={`Weight in ${f.wu}`} placeholder={f.wu} step="any" min={f.weight(20)} max={f.weight(400)} inputMode="decimal" required />
        <button className="primary">Save</button>
      </form>
      {latest && <p>Trend weight <b>{f.weight(latest.trend).toFixed(1)} {f.wu}</b></p>}
      {points.length > 1 && <Suspense fallback={<p className="muted">Loading chart…</p>}><WeightChart points={points.slice(-180).map((p) => ({ ...p, kg: f.weight(p.kg), trend: f.weight(p.trend, 2) }))} unit={f.wu} /></Suspense>}
      {points.length > 0 && (
        <details><summary>All weigh-ins</summary>
          {[...points].reverse().map((p) => (
            <div className="item" key={p.date}><span>{p.date}</span><span>{f.weight(p.kg)} {f.wu}</span>
              <button aria-label={`Delete weigh-in ${p.date}`} onClick={() => confirm(`Delete the weigh-in of ${p.date}?`) && remove('weights', p.date)}>×</button></div>
          ))}
        </details>
      )}
    </section>
  )
}
