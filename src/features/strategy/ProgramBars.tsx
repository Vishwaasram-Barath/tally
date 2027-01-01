import { useUnits } from '../../lib/useUnits'
import type { DayPlan } from '../../lib/types'

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function ProgramBars({ days }: { days: DayPlan[] }) {
  const f = useUnits()
  return (
    <div className="bars" role="table" aria-label="Seven day program">
      {days.map((d, i) => (
        <div role="row" key={i} aria-label={`Day ${i + 1}: ${f.energy(d.kcal)} ${f.eu}, ${d.protein} protein, ${d.fat} fat, ${d.carbs} carbs`}>
          <span className="bar kcal">{f.energy(d.kcal)}</span>
          <span className="bar protein">{Math.round(d.protein)} P</span>
          <span className="bar fat">{Math.round(d.fat)} F</span>
          <span className="bar carbs">{Math.round(d.carbs)} C</span>
          <span className="muted">{DAYS[i]}</span>
        </div>
      ))}
    </div>
  )
}
