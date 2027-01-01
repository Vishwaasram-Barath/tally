// The head of a food or entry: its four figures, and how much of the day's targets they take.
import type { CSSProperties } from 'react'
import { useUnits } from '../../lib/useUnits'
import type { Macros, Nutrients, Target } from '../../lib/types'

type Values = Macros & { nutrients?: Nutrients }
const MACROS = [['protein', 'Protein'], ['fat', 'Fat'], ['carbs', 'Carbs']] as const

export function MacroHead({ values, shares }: { values: Values; shares?: boolean }) {
  const f = useUnits()
  const total = values.protein * 4 + values.fat * 9 + values.carbs * 4
  return (
    <div className="macrohead">
      <div><b>{f.energy(values.kcal)}</b><span className="muted small">{f.units.energy === 'kJ' ? 'Kilojoules' : 'Calories'}</span></div>
      {MACROS.map(([k, label]) => {
        const unknown = values.nutrients?.[`missing_${k}`]
        return (
          <div key={k}>
            {shares && <span className={`share ${k}`}>{total && !unknown ? Math.round(((values[k] * (k === 'fat' ? 9 : 4)) / total) * 100) : 0}%</span>}
            <b>{unknown ? '–' : Math.round(values[k] * 10) / 10}</b><span className="muted small">{label}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Impact({ values, target }: { values: Values; target: Target }) {
  return (
    <section className="stack" aria-label="Impact on targets">
      <h2>Impact on Targets</h2>
      <div className="rings">
        {([['kcal', 'Calories'], ...MACROS] as const).map(([k, label]) => {
          const percent = target[k] ? Math.round((values[k] / target[k]) * 100) : 0
          return <div key={k}><span className="ringbit" style={{ '--tone': `var(--${k})`, '--share': `${Math.min(100, percent)}%` } as CSSProperties}>{percent}%</span><span className="muted small">{label}</span></div>
        })}
      </div>
    </section>
  )
}
