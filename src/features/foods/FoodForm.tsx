import { useUnits } from '../../lib/useUnits'
import { useState, type FormEvent } from 'react'
import { fromLabel, type LabelInput, type Layout } from '../../lib/label'
import { NUTRIENTS } from '../../lib/nutrients'
import type { ParsedLabel } from '../../lib/parseLabel'
import type { Food } from '../../lib/types'

const ICONS = ['🍽️', '🥣', '🥛', '🍞', '🍚', '🍛', '🥗', '🥚', '🍗', '🐟', '🥩', '🧀', '🍎', '🍌', '🥦', '🥜', '🍪', '🍫', '☕', '🥤']
const LAYOUTS: Record<Layout, string> = { us: 'US label', eu: 'Non-US label', full: 'Full detail' }
type Field = [key: string, label: string]
const FIELDS: Record<Exclude<Layout, 'full'>, Field[]> = {
  us: [['kcal', 'Calories'], ['fat', 'Total fat (g)'], ['saturated_g', 'Saturated fat (g)'], ['trans_g', 'Trans fat (g)'], ['cholesterol_mg', 'Cholesterol (mg)'],
    ['sodium_mg', 'Sodium (mg)'], ['carbs', 'Total carbohydrate (g)'], ['fiber', 'Dietary fibre (g)'], ['sugars_g', 'Total sugars (g)'], ['added_sugars_g', 'Added sugars (g)'],
    ['protein', 'Protein (g)'], ['vitamin_d_mcg', 'Vitamin D (mcg)'], ['calcium_mg', 'Calcium (mg)'], ['iron_mg', 'Iron (mg)'], ['potassium_mg', 'Potassium (mg)'], ['alcohol_g', 'Alcohol (g)']],
  eu: [['kcal', 'Energy'], ['fat', 'Fat (g)'], ['saturated_g', 'of which saturates (g)'], ['carbs', 'Carbohydrate, without fibre (g)'], ['sugars_g', 'of which sugars (g)'],
    ['fiber', 'Fibre (g)'], ['protein', 'Protein (g)'], ['salt_g', 'Salt (g)'], ['alcohol_g', 'Alcohol (g)']],
}
const FULL: [string, Field[]][] = [
  ['Energy and macros', [['kcal', 'Energy'], ['protein', 'Protein (g)'], ['fat', 'Fat (g)'], ['carbs', 'Total carbohydrate (g)'], ['fiber', 'Fibre (g)']]],
  ...[...new Set(NUTRIENTS.map((n) => n.group))].map((group): [string, Field[]] =>
    [group, NUTRIENTS.filter((n) => n.group === group && n.key !== 'fiber_g').map((n): Field => [n.key, `${n.label} (${n.unit})`])]),
]

/** A saved food shown again as values per 100. */
const initialValues = (food?: Food): Record<string, string> => {
  if (!food) return {}
  const { fiber_g, missing_protein, missing_carbs, missing_fat, ...rest } = food.nutrients ?? {}
  // A macro the source did not give is shown blank, not as the 0 the database holds.
  const all = {
    kcal: food.kcal, protein: missing_protein ? undefined : food.protein, carbs: missing_carbs ? undefined : food.carbs,
    fat: missing_fat ? undefined : food.fat, fiber: fiber_g ?? (food.fiber || undefined), ...rest,
  }
  return Object.fromEntries(Object.entries(all).flatMap(([k, v]) => (v == null ? [] : [[k, String(v)]])))
}

export function FoodForm({ food, barcode, prefill, onSave }: {
  food?: Food; barcode?: string; prefill?: ParsedLabel; onSave: (food: Food) => void
}) {
  const f = useUnits()
  const [layout, setLayout] = useState<Layout>(food ? 'full' : prefill?.layout ?? 'us')
  const [per, setPer] = useState<'serving' | '100g' | '100ml'>(food ? (food.basis === 'ml' ? '100ml' : '100g') : prefill?.per ?? 'serving')
  const [basis, setBasis] = useState<'g' | 'ml'>(food?.basis ?? 'g')
  const [energyUnit, setEnergyUnit] = useState<'kcal' | 'kJ'>(food || prefill ? 'kcal' : f.units.energy)
  const [values, setValues] = useState(() => prefill?.values ?? initialValues(food))
  const [icon, setIcon] = useState(food?.icon ?? ICONS[0])
  const [error, setError] = useState('')

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const str = (n: string) => String(f.get(n) ?? '').trim()
    // Only the fields of the chosen layout count.
    const shown = (layout === 'full' ? FULL.flatMap(([, fields]) => fields) : FIELDS[layout]).map(([k]) => k)
    const input: LabelInput = {
      layout, energyUnit, per: per === 'serving' ? 'serving' : '100', basis: per === 'serving' ? basis : per === '100ml' ? 'ml' : 'g',
      serving: Number(str('serving')) || null, portionName: str('portion_name'), portionCount: Number(str('portion_count')) || null,
      values: Object.fromEntries(shown.filter((k) => values[k]?.trim()).map((k) => [k, Number(values[k])])),
    }
    try {
      onSave({
        ...food, ...fromLabel(input), id: food?.id ?? crypto.randomUUID(), name: str('name'), brand: str('brand') || null,
        barcode: str('barcode').replace(/\D/g, '') || null, source: 'custom', serving_label: null, icon,
      })
    } catch (err) { setError((err as Error).message) }
  }

  const input = ([key, label]: Field) => (
    <label key={key}>{label}
      <input name={key} type="number" inputMode="decimal" step="any" min="0" max="100000" required={key === 'kcal'}
        value={values[key] ?? ''} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
    </label>
  )

  return (
    <form className="stack" onSubmit={submit}>
      <div className="row units" role="group" aria-label="Icon">
        {ICONS.map((i) => <button type="button" key={i} className={i === icon ? 'active' : ''} aria-pressed={i === icon} onClick={() => setIcon(i)}>{i}</button>)}
      </div>
      <label>Name<input name="name" defaultValue={food?.name} required /></label>
      <label>Brand (optional)<input name="brand" defaultValue={food?.brand ?? ''} /></label>
      <label>Barcode (optional)<input name="barcode" inputMode="numeric" defaultValue={barcode ?? food?.barcode ?? ''} /></label>
      <div className="row tabs">
        {(Object.keys(LAYOUTS) as Layout[]).map((l) => (
          <button type="button" key={l} className={layout === l ? 'active' : ''} onClick={() => { setLayout(l); if (!food) setPer(l === 'us' ? 'serving' : '100g') }}>{LAYOUTS[l]}</button>
        ))}
      </div>
      <label>Values are
        <select name="per" value={per} onChange={(e) => setPer(e.target.value as typeof per)}>
          <option value="serving">per serving</option><option value="100g">per 100 g</option><option value="100ml">per 100 ml</option>
        </select>
      </label>
      <div className="grid">
        <label>One serving is{per === 'serving' ? '' : ' (optional)'}
          <input name="serving" type="number" inputMode="decimal" step="any" min="0" max="100000" required={per === 'serving'} defaultValue={food?.serving_g ?? prefill?.serving ?? ''} />
        </label>
        <label>Serving unit
          <select value={per === '100g' ? 'g' : per === '100ml' ? 'ml' : basis} disabled={per !== 'serving'} onChange={(e) => setBasis(e.target.value as 'g' | 'ml')}>
            <option value="g">g</option><option value="ml">ml</option>
          </select>
        </label>
        <label>Portion name (optional)<input name="portion_name" placeholder="pieces" defaultValue={food?.portion_name ?? ''} /></label>
        <label>How many in a serving<input name="portion_count" type="number" step="any" min="0" defaultValue={food?.portion_count ?? ''} /></label>
      </div>
      <label>Energy unit
        <select value={energyUnit} onChange={(e) => setEnergyUnit(e.target.value as 'kcal' | 'kJ')}><option>kcal</option><option>kJ</option></select>
      </label>
      {layout === 'full'
        ? FULL.map(([group, fields]) => <fieldset key={group} className="labelrows"><legend>{group}</legend>{fields.map(input)}</fieldset>)
        : <div className="labelrows">{FIELDS[layout].map(input)}</div>}
      <p className="muted small">Leave a field blank when the pack does not say. Blank means unknown, not zero.</p>
      {error && <p className="error">{error}</p>}
      <button className="primary">Save food</button>
    </form>
  )
}
