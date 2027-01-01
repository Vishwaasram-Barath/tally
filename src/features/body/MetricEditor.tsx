import { useState, type ChangeEvent, type FormEvent } from 'react'
import { fromShownLength, stepsFromCsv, toShownLength } from '../../lib/body'
import { localDate } from '../../lib/nutrition/dates'
import { usePref } from '../../lib/prefs'
import { put, remove, useStore } from '../../lib/sync/store'
import type { Units } from '../../lib/format'
import { DEFAULT_UNITS } from '../../lib/format'
import { Num } from '../Field'
import { BodyShape, FAT_LEVELS, fatRange } from '../onboarding/BodyShape'

/** Add, change and delete the entries of one metric. */
export function MetricEditor({ metric, label }: { metric: string; label: string }) {
  const { data } = useStore()
  const [units, setUnits] = usePref<Units>('units', DEFAULT_UNITS)
  const [date, setDate] = useState(localDate())
  const [value, setValue] = useState('')
  const [message, setMessage] = useState('')
  const length = metric.endsWith('_cm')
  const show = (v: number) => (length ? toShownLength(v, units.length) : v)
  const unit = length ? units.length : metric === 'steps' ? 'steps' : '%'
  const entries = data.body_metrics.filter((m) => m.metric === metric).sort((a, b) => b.date.localeCompare(a.date))

  const save = (day: string, v: number) =>
    put('body_metrics', { id: data.body_metrics.find((m) => m.date === day && m.metric === metric)?.id ?? crypto.randomUUID(), date: day, metric, value: v })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (value === '' || !(Number(value) >= 0)) return
    save(date, length ? fromShownLength(Number(value), units.length) : Number(value))
    setValue('')
  }

  async function importSteps(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const rows = stepsFromCsv(await file.text())
      for (const r of rows) save(r.date, r.value)
      setMessage(`Days imported: ${rows.length}.`)
    } catch (err) { setMessage((err as Error).message) }
  }

  return (
    <div className="card" aria-label={`${label} entries`}>
      {length && <div className="row tabs">{(['cm', 'in'] as const).map((u) => <button key={u} className={units.length === u ? 'active' : ''} onClick={() => setUnits({ ...units, length: u })}>{u}</button>)}</div>}
      <form className="stack" onSubmit={submit}>
        <label>Day<input type="date" name="date" value={date} max={localDate()} onChange={(e) => setDate(e.target.value)} required /></label>
        {metric === 'body_fat_percent' && (
          <div className="shapes">
            {FAT_LEVELS.map(([range, middle], i) => (
              <button type="button" key={range} className={Number(value) === middle ? 'active' : ''} aria-pressed={Number(value) === middle} onClick={() => setValue(String(middle))}><BodyShape level={i} female={data.profiles[0]?.sex === 'female'} />{range}</button>
            ))}
          </div>
        )}
        <Num label={`${label} (${unit})`} name="value" value={value} onChange={(e) => setValue(e.target.value)} required />
        <button className="primary">Save entry</button>
      </form>
      {metric === 'steps' && <label>Import from CSV (date, steps)<input type="file" accept=".csv,text/csv" onChange={importSteps} /></label>}
      {message && <p className="muted">{message}</p>}
      {entries.map((m) => (
        <div className="item" key={m.id}>
          <button className="link" onClick={() => { setDate(m.date); setValue(String(show(Number(m.value)))) }}><span>{m.date}</span><span className="muted small">tap to edit</span></button>
          <span>{metric === 'body_fat_percent' ? fatRange(Number(m.value)) : `${show(Number(m.value))} ${unit}`}</span>
          <button aria-label={`Delete ${label} on ${m.date}`} onClick={() => confirm(`Delete ${label} of ${m.date}?`) && remove('body_metrics', m.id)}>×</button>
        </div>
      ))}
    </div>
  )
}
