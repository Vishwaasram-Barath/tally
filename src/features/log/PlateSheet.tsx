import { marked, markOf } from '../../lib/nutrients'
import { targetOn } from '../../lib/targets'
import { useUnits } from '../../lib/useUnits'
import { useState } from 'react'
import { sum } from '../../lib/nutrition/macros'
import { NutrientList } from '../nutrition/NutrientList'
import { plateTotal, toValues, type PlateItem } from '../../lib/plate'
import { useStore } from '../../lib/sync/store'
import { Sheet } from '../Field'
import { AmountInput } from './AmountInput'

export function PlateSheet({ items, date, onChange, onLog, onClose }: {
  items: PlateItem[]; date: string; onChange: (items: PlateItem[]) => void; onLog: () => void; onClose: () => void
}) {
  const { data } = useStore()
  const [wholeDay, setWholeDay] = useState(false)
  const f = useUnits()
  const plate = plateTotal(items)
  const [all, setAll] = useState(false)
  const target = targetOn(data, date)
  const foods = wholeDay ? [...data.diary_entries.filter((e) => e.date === date), ...items.map(toValues)] : items.map(toValues)
  const total = wholeDay ? sum(foods) : plate
  const update = (next: PlateItem) => onChange(items.map((i) => (i.key === next.key ? next : i)))
  return (
    <Sheet title="Your Plate" onClose={onClose}>
      {items.length === 0 && (
        <div className="card row between"><span><b>Your plate is empty</b><br /><span className="muted small">Add foods using Search, Scan or the Library.</span></span><button onClick={onClose}>Add</button></div>
      )}
      {items.map((item) => (
        <div className="card" key={item.key}>
          <div className="row between">
            <b>{item.name}</b>
            <button className="round" aria-label={`Remove ${item.name}`} onClick={() => onChange(items.filter((i) => i.key !== item.key))}>×</button>
          </div>
          <AmountInput item={item} onChange={update} />
          <span className="muted small">{f.energy(toValues(item).kcal)} {f.eu}</span>
        </div>
      ))}
      <div className="row between">
        <h2>Nutrition</h2>
        <div className="segmented">
          <button className={wholeDay ? '' : 'active'} aria-pressed={!wholeDay} onClick={() => setWholeDay(false)}>Plate</button>
          <button className={wholeDay ? 'active' : ''} aria-pressed={wholeDay} onClick={() => setWholeDay(true)}>Day</button>
        </div>
      </div>
      <div className="grid" aria-label="Nutrition">
        {([['kcal', 'Calories', f.eu], ['protein', 'Protein', 'g'], ['fat', 'Fat', 'g'], ['carbs', 'Carbs', 'g']] as const).map(([key, label, unit]) => {
          const show = (v: number) => (key === 'kcal' && f.units.energy === 'kJ' ? f.energy(v) : v)
          const goal = wholeDay ? target?.[key] : undefined
          const mark = markOf(foods, key)
          return (
            <div className="card" key={key}>
              <b>{label}</b>
              <span className="muted small">{goal ? `${marked(mark, show(total[key]))} / ${show(goal)} ${unit}` : `${marked(mark, show(total[key]))} ${unit}${wholeDay ? '' : ' in plate'}`}</span>
              <div className="track"><div className={`fill ${key}`} style={{ width: `${goal ? Math.min(100, (total[key] / goal) * 100) : 0}%` }} /></div>
            </div>
          )
        })}
      </div>
      <button className="menurow" role="switch" aria-checked={all} onClick={() => setAll(!all)}><span>Show all nutrients</span><span className="switch" /></button>
      {all && <NutrientList items={foods} />}
      <button className="primary" disabled={!items.length} onClick={onLog}>Log Foods</button>
    </Sheet>
  )
}
