import { useUnits } from '../../lib/useUnits'
import { useState, type FormEvent } from 'react'
import { localDate } from '../../lib/nutrition/dates'
import { dates, dayValue, type FoodKey } from '../../lib/series'
import { put, remove, useStore } from '../../lib/sync/store'
import { Num } from '../Field'

const KEYS: [FoodKey, string][] = [['kcal', 'Calories (kcal)'], ['protein', 'Protein (g)'], ['fat', 'Fat (g)'], ['carbs', 'Carbs (g)']]

/** One day's total and flags. A typed total replaces the food log's total and leaves the log itself alone. */
export function DataManager() {
  const { data } = useStore()
  const f = useUnits()
  const [date, setDate] = useState(localDate())
  const override = data.day_totals.find((d) => d.date === date)
  const day = data.days.find((d) => d.date === date)
  const logged = data.diary_entries.filter((e) => e.date === date)
  const flag = (change: { incomplete?: boolean; fasting?: boolean }) => put('days', { incomplete: false, fasting: false, ...day, date, ...change })

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const num = (k: string) => (String(fields.get(k)).trim() === '' ? null : Number(fields.get(k)))
    put('day_totals', { date, kcal: f.keptKcal(num('kcal')!, override?.kcal), protein: num('protein'), carbs: num('carbs'), fat: num('fat') })
  }

  return (
    <div className="stack">
      <label>Day<input type="date" value={date} max={localDate()} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
      <p aria-label="Day total">Total used: <b>{dayValue(data, date, 'kcal') == null ? 'nothing' : f.energy(dayValue(data, date, 'kcal')!)}</b> {f.eu} · food log: {logged.length} item(s), {f.energy(logged.reduce((s, e) => s + Number(e.kcal), 0))} {f.eu}{override && ' · overridden by hand'}</p>
      <label className="check"><input type="checkbox" checked={!!day?.fasting} onChange={(e) => flag({ fasting: e.target.checked })} />Fasting day (counts as no energy eaten when nothing is logged)</label>
      <label className="check"><input type="checkbox" checked={!!day?.incomplete} onChange={(e) => flag({ incomplete: e.target.checked })} />Incomplete day (left out of expenditure)</label>
      <form className="card stack" onSubmit={save} key={`${date}-${JSON.stringify(override)}`}>
        <h3>Add or override by hand</h3>
        <div className="grid">{KEYS.map(([k, label]) => <Num key={k} name={k} label={k === 'kcal' ? `Calories (${f.eu})` : label} defaultValue={k === 'kcal' && override ? f.energy(override.kcal) : override?.[k] ?? ''} required={k === 'kcal'} />)}</div>
        <div className="row">
          <button className="primary">Save total</button>
          {override && <button type="button" onClick={() => remove('day_totals', date)}>Remove override</button>}
        </div>
      </form>
      <h3>Last 14 days</h3>
      {dates(localDate(), 14).reverse().map((d) => (
        <button className="link item" key={d} onClick={() => setDate(d)}>
          <span>{d}{d === date && ' ←'}</span>
          <span className="muted small">{dayValue(data, d, 'kcal') == null ? '–' : f.energy(dayValue(data, d, 'kcal')!)} {f.eu}{data.day_totals.some((x) => x.date === d) ? ' · typed' : ''}
            {data.days.find((x) => x.date === d)?.fasting ? ' · fasting' : ''}{data.days.find((x) => x.date === d)?.incomplete ? ' · incomplete' : ''}</span>
        </button>
      ))}
    </div>
  )
}
