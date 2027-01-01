import { missingMacros } from '../../lib/foodapi/map'
import { useUnits } from '../../lib/useUnits'
import { useState, type FormEvent } from 'react'
import { macroKcal } from '../../lib/label'
import { fromQuick, type PlateItem } from '../../lib/plate'

export function QuickAdd({ onAdd }: { onAdd: (i: PlateItem) => void }) {
  const f = useUnits()
  const [v, setV] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<'kcal' | 'kJ'>(f.eu)
  const n = (k: string) => Number(v[k]) || 0
  const fromMacros = Math.round(macroKcal(n('protein'), n('carbs'), n('fat'), n('alcohol')))

  function submit(e: FormEvent) {
    e.preventDefault()
    const kcal = v.kcal ? (unit === 'kJ' ? Math.round((n('kcal') / 4.184) * 10) / 10 : n('kcal')) : fromMacros
    if (!(kcal > 0) && !v.kcal) return
    onAdd(fromQuick(name.trim(), { kcal, protein: n('protein'), carbs: n('carbs'), fat: n('fat'), fiber: n('fiber') }, {
      ...(v.alcohol ? { alcohol_g: n('alcohol') } : {}), ...(v.fiber ? { fiber_g: n('fiber') } : {}),
      ...missingMacros({ protein: v.protein, carbs: v.carbs, fat: v.fat }),
    }))
    setV({})
    setName('')
  }

  const field = (k: string, label: string, suffix = 'g') => (
    <label key={k}>{label}<span className="suffixed"><input type="number" inputMode="decimal" step="any" min="0" max="100000" name={k} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /><span>{suffix}</span></span></label>
  )
  return (
    <form className="stack" onSubmit={submit}>
      <div className="energyrow">
        <label>Energy<input type="number" inputMode="decimal" step="any" min="0" max="100000" name="kcal" value={v.kcal ?? ''} onChange={(e) => setV({ ...v, kcal: e.target.value })} /></label>
        <select aria-label="Energy unit" value={unit} onChange={(e) => setUnit(e.target.value as 'kcal' | 'kJ')}><option>kcal</option><option>kJ</option></select>
      </div>
      <p className="muted small" aria-label="Macro sum">Macro sum is {unit === 'kJ' ? Math.round(fromMacros * 4.184) : fromMacros} {unit}. Leave energy blank to use it.</p>
      <div className="three">{field('protein', 'Protein')}{field('fat', 'Fat')}{field('carbs', 'Carbs')}</div>
      <div className="grid">{field('fiber', 'Fibre')}{field('alcohol', 'Alcohol')}</div>
      <label>Name<input name="name" placeholder="Quick entry" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <button className="wide">Quick Add</button>
    </form>
  )
}
