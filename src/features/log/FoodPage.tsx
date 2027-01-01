import { Icon, type IconName } from '../nav/Icon'
import { Impact, MacroHead } from './Summary'
import { usePref } from '../../lib/prefs'
import { useUnits } from '../../lib/useUnits'
import { targetOn } from '../../lib/targets'
import { useState } from 'react'
import { fromFood, toValues, type PlateItem } from '../../lib/plate'
import { put, remove, useStore } from '../../lib/sync/store'
import type { Food } from '../../lib/types'
import { energyMismatch, valueOf } from '../../lib/nutrients'
import { Confirm, Sheet } from '../Field'
import { NutrientList } from '../nutrition/NutrientList'
import { FoodForm } from '../foods/FoodForm'
import { AmountInput } from './AmountInput'

const SOURCES: Record<string, string> = { custom: 'Your own entry', indb: 'INDB', usda: 'USDA', openfoodfacts: 'Open Food Facts (crowd-sourced)', import: 'Imported file' }

export function FoodPage({ item, date, onAdd, onClose }: { item: PlateItem; date: string; onAdd: (item: PlateItem) => void; onClose: () => void }) {
  const { data } = useStore()
  const [draft, setDraft] = useState(item)
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [usual, setUsual] = usePref<Record<string, string>>('usualUnit', {})
  const unitLabel = draft.units.find((u) => u.id === draft.unit)?.label
  const v = toValues(draft)
  const f = useUnits()
  const target = targetOn(data, date)
  const food = draft.food
  const saved = food && data.foods.find((f) => f.id === food.id || (f.name === food.name && f.brand === food.brand))
  const recipe = draft.source === 'recipe' ? data.recipes.find((r) => r.name === draft.name) : undefined
  const favourite = data.favourites.find((f) => (saved && f.food_id === saved.id) || (recipe && f.recipe_id === recipe.id))
  /** An online food has to be saved before it can be starred or copied. */
  function keep(): Food {
    if (saved) return saved
    const next = { ...food!, id: crypto.randomUUID() }
    put('foods', next)
    return next
  }
  function toggleFavourite() {
    if (favourite) return remove('favourites', favourite.id)
    put('favourites', { id: crypto.randomUUID(), food_id: recipe ? null : keep().id, recipe_id: recipe?.id ?? null })
  }
  const action = (icon: IconName, label: string, run: () => void, active?: boolean) => (
    <button type="button" aria-pressed={active} className={active ? 'active' : ''} onClick={run}><span><Icon name={icon} /></span>{label}</button>
  )
  function copy() {
    const next = { ...food!, id: crypto.randomUUID(), name: `${food!.name} (copy)`, source: 'custom', barcode: null }
    put('foods', next)
    setDraft({ ...draft, name: next.name, food: next })
    setMessage('Saved as your own food.')
  }

  return (
    <Sheet title={draft.name} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (draft.amount > 0) onAdd(draft) }}>
        {food && <p className="muted small">{food.brand && `${food.brand} · `}{SOURCES[food.source] ?? food.source} · per 100 {food.basis ?? 'g'}: {f.energy(food.kcal)} {f.eu}</p>}
        <MacroHead values={v} shares />
        <p className="muted small">{v.grams != null && `${v.grams} ${food?.basis ?? 'g'} · `}Fibre {food && valueOf(food, 'fiber_g') == null ? 'unknown' : `${v.fiber} g`}</p>
        {(food || recipe) && (
          <div className="iconrow">
            {action('heart', 'Favourite', toggleFavourite, !!favourite)}
            {food && action('copy', 'Copy to my foods', copy)}
            {saved?.source === 'custom' && action('edit', 'Edit food', () => setEditing(true))}
            {saved && action('trash', 'Delete food', () => setDeleting(true))}
          </div>
        )}
        {food && energyMismatch(food) && <p className="error small">The stated calories are far from what the protein, carbs and fat add up to. Check this food.</p>}
        <AmountInput key={version} item={draft} onChange={setDraft} autoFocus />
        <div className="row units" role="group" aria-label="Quick amounts">
          {([['¼', 0.25], ['⅓', 0.333], ['½', 0.5], ['¾', 0.75], ['1', 1], ['2', 2]] as const).map(([label, amount]) => (
            <button type="button" key={label} onClick={() => { setDraft({ ...draft, amount }); setVersion(version + 1) }}>{label}</button>
          ))}
        </div>
        <button className="primary" disabled={!(draft.amount > 0)}>Add to plate</button>
        {food && (usual[draft.name] === draft.unit
          ? <p className="muted small">{unitLabel} is your usual unit for this food.</p>
          : <button type="button" onClick={() => setUsual({ ...usual, [draft.name]: draft.unit })}>Make {unitLabel} my usual unit</button>)}
        {message && <p className="muted">{message}</p>}
        {target && <Impact values={v} target={target} />}
        <details><summary>All nutrients</summary><NutrientList items={[v]} /></details>
      </form>
      {deleting && saved && <Confirm title="Delete this food?" body={`"${saved.name}" leaves your foods. Food already logged stays.`} no="Keep" yes="Delete" onNo={() => setDeleting(false)} onYes={() => { remove('foods', saved.id); onClose() }} />}
      {editing && saved && (
        <Sheet title="Edit food" onClose={() => setEditing(false)}>
          <FoodForm food={saved} onSave={(next) => { put('foods', next); setDraft({ ...fromFood(next), key: draft.key }); setVersion(version + 1); setEditing(false) }} />
        </Sheet>
      )}
    </Sheet>
  )
}
