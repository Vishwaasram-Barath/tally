import type { ReactNode } from 'react'
import { Spark } from '../dashboard/Spark'
import { Icon } from '../nav/Icon'
import { useUnits } from '../../lib/useUnits'
import { fatRange } from '../onboarding/BodyShape'
import { useState } from 'react'
import { MEASUREMENTS, toShownLength } from '../../lib/body'
import { DEFAULT_UNITS, type Units } from '../../lib/format'
import { localDate } from '../../lib/nutrition/dates'
import { usePref } from '../../lib/prefs'
import { useStore } from '../../lib/sync/store'
import { Sheet } from '../Field'
import { Photos } from './Photos'

export function Metrics({ onChart }: { onChart: (id: string) => void }) {
  const { data } = useStore()
  const [units] = usePref<Units>('units', DEFAULT_UNITS)
  const [photos, setPhotos] = useState(false)
  const f = useUnits()
  const [date, setDate] = useState(localDate())
  const latest = (metric: string) => data.body_metrics.filter((m) => m.metric === metric).sort((a, b) => b.date.localeCompare(a.date))[0]
  const weight = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0]
  const fat = latest('body_fat_percent')
  const onDate = data.body_metrics.filter((m) => m.date === date)
  const dayWeight = data.weights.find((w) => w.date === date)

  const card = (id: string, title: string, period: string, values: number[], value: string, open: () => void, picture?: ReactNode) => (
    <button className="card metric" key={id} data-metric={id} onClick={open}>
      <span className="cardtitle">{title}</span>
      <span className="muted small">{period}</span>
      <span className="cardpicture">{picture ?? (values.length ? <Spark values={values} tone="carbs" /> : <span />)}</span>
      <span className="cardvalue"><b>{value}</b><Icon name="next" /></span>
    </button>
  )
  const series = (metric: string) => data.body_metrics.filter((m) => m.metric === metric).sort((a, b) => a.date.localeCompare(b.date)).map((m) => Number(m.value))
  const measure = (key: string) => {
    const [, label] = MEASUREMENTS.find(([k]) => k === key)!
    const m = latest(key)
    return card(key, label, 'Last 7 Entries', series(key), m ? `${toShownLength(Number(m.value), units.length)} ${units.length}` : `--- ${units.length}`, () => onChart(key))
  }
  const group = (title: string, keys: string[]) => (
    <>
      <h2>{title}</h2>
      <div className="cards">{keys.map(measure)}</div>
    </>
  )

  return (
    <div className="stack">
      <h2>Weight & Body Fat</h2>
      <div className="cards">
        {card('weight', 'Scale Weight', 'Last 7 Entries', [...data.weights].sort((a, b) => a.date.localeCompare(b.date)).map((w) => Number(w.kg)), weight ? `${f.weight(Number(weight.kg))} ${f.wu}` : `--- ${f.wu}`, () => onChart('trend'))}
        {card('bodyfat', 'Visual Body Fat', 'Last 7 Entries', series('body_fat_percent'), fat ? fatRange(Number(fat.value)) : '--- %', () => onChart('bodyfat'))}
      </div>
      <h2>Photos & Steps</h2>
      <div className="cards">
        {card('photos', 'Progress Photos', 'All days', [], data.photos.length ? `${data.photos.length} photo(s)` : 'No Photos', () => setPhotos(true), <span className="photoicon"><Icon name="photos" /></span>)}
        {card('steps', 'Steps', 'Last 7 Entries', series('steps'), latest('steps') ? String(latest('steps').value) : '---', () => onChart('steps'))}
      </div>
      {group('Upper Body', ['neck_cm', 'shoulders_cm', 'bust_cm', 'chest_cm', 'upper_arm_cm', 'forearm_cm'])}
      {group('Core', ['waist_cm', 'abdomen_cm', 'hips_cm'])}
      {group('Lower Body', ['thigh_cm', 'calf_cm'])}
      <section className="card" aria-label="Full body overview">
        <h2>Full Body</h2>
        <label>Day<input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        {dayWeight && <div className="row between small"><span>Weight</span><span>{f.weight(Number(dayWeight.kg))} {f.wu}</span></div>}
        {onDate.map((m) => {
          const name = MEASUREMENTS.find(([k]) => k === m.metric)?.[1]
          return <div className="row between small" key={m.id}><span>{name ?? (m.metric === 'steps' ? 'Steps' : 'Visual body fat')}</span><span>{name ? `${toShownLength(Number(m.value), units.length)} ${units.length}` : m.metric === 'steps' ? m.value : fatRange(Number(m.value))}</span></div>
        })}
        {!dayWeight && !onDate.length && <p className="muted small">Nothing recorded on this day.</p>}
      </section>
      {photos && <Sheet title="Progress Photos" onClose={() => setPhotos(false)} full><Photos /></Sheet>}
    </div>
  )
}
