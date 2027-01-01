import type { ReactNode } from 'react'
import { Icon } from '../nav/Icon'
import { Pages } from '../Field'
import { useUnits } from '../../lib/useUnits'
import { targetOn } from '../../lib/targets'
import { marked, markedLeft, type Mark } from '../../lib/nutrients'
import { dayMark, type FoodKey } from '../../lib/series'
import { sum } from '../../lib/nutrition/macros'
import { useLogSettings } from '../../lib/prefs'
import { useStore } from '../../lib/sync/store'

/** The day's totals against the targets. Swipe for the second page. */
export function TotalsHeader({ date }: { date: string }) {
  const { data } = useStore()
  const [{ overages }] = useLogSettings()
  const entries = data.diary_entries.filter((e) => e.date === date)
  const logged = sum(entries)
  const typed = data.day_totals.find((d) => d.date === date)
  const total = typed ? { ...logged, kcal: Number(typed.kcal), protein: Number(typed.protein ?? 0), carbs: Number(typed.carbs ?? 0), fat: Number(typed.fat ?? 0) } : logged
  const f = useUnits()
  const target = targetOn(data, date)
  const cell = (label: ReactNode, value: number, goal: number | undefined, tone: string, mark: Mark = '') => (
    <div>
      <div className="small"><b>{label}</b> {marked(mark, Math.round(value))}{goal != null && ` / ${Math.round(goal)}`}</div>
      <div className="track"><div className={`fill ${tone}`} style={{ width: `${goal ? Math.min(100, (value / goal) * 100) : 0}%` }} /></div>
    </div>
  )
  const left = (label: ReactNode, value: number, goal: number | undefined, mark: Mark = '') => (
    <div className="small"><b>{label}</b><br />{goal == null ? 'no target' : mark === '–' ? 'unknown' : value > goal && overages ? `${marked(mark, Math.round(value - goal))} over` : `${markedLeft(mark, Math.max(0, Math.round(goal - value)))} left`}</div>
  )
  const mark = (key: FoodKey | 'fiber_g') => dayMark(data, date, key)
  return (
    <Pages label="Day totals">
      <div className="page">
        {cell(<span role="img" aria-label={f.eu}><Icon name="flame" /></span>, f.energy(total.kcal), target && f.energy(target.kcal), 'kcal')}{cell('P', total.protein, target?.protein, 'protein', mark('protein'))}
        {cell('F', total.fat, target?.fat, 'fat', mark('fat'))}{cell('C', total.carbs, target?.carbs, 'carbs', mark('carbs'))}
      </div>
      <div className="page">
        {left(f.eu, f.energy(total.kcal), target && f.energy(target.kcal))}{left('Protein', total.protein, target?.protein, mark('protein'))}
        <div className="small"><b>Fibre</b><br />{mark('fiber_g') === '–' ? 'unknown' : `${marked(mark('fiber_g'), total.fiber)} g`}</div>
        <div className="small"><b>Foods</b><br />{entries.length}{typed && ' · typed total'}</div>
      </div>
    </Pages>
  )
}
