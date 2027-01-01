// A new recipe in three steps. Nothing is stored until Create, so backing out leaves nothing behind.
import { useState } from 'react'
import { localDate } from '../../lib/nutrition/dates'
import { fromRecipe, toEntries } from '../../lib/plate'
import { ingredientGrams, recipeNutrition } from '../../lib/recipe'
import { put } from '../../lib/sync/store'
import { timeNow } from '../../lib/time'
import type { Recipe, RecipeItem } from '../../lib/types'
import { useUnits } from '../../lib/useUnits'
import { Confirm, Num, Typed } from '../Field'
import { Logger } from '../log/Logger'
import { AiHelp } from '../nav/AiHelp'
import { Options, StepSheet, type Step } from '../Pickers'

export const RECIPE_ICONS = ['🍲', '🥣', '🥗', '🍛', '🍚', '🥪', '🍳', '🥞', '🍜', '🍕', '🥤', '🍰']

export function RecipeWizard({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const f = useUnits()
  const [recipe, setRecipe] = useState<Recipe>(() => ({ id: crypto.randomUUID(), name: '', servings: 1, icon: RECIPE_ICONS[0] }))
  const [items, setItems] = useState<RecipeItem[]>([])
  const [how, setHow] = useState<'scratch' | 'claude'>('scratch')
  const [whole, setWhole] = useState(false)
  const [adding, setAdding] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const set = (change: Partial<Recipe>) => setRecipe((r) => ({ ...r, ...change }))
  const nutrition = recipeNutrition(recipe, items)
  const v = whole ? nutrition.total : nutrition.serving

  function create(add: boolean) {
    const done = { ...recipe, name: recipe.name.trim(), steps: (recipe.steps ?? []).map((s) => s.trim()).filter(Boolean) }
    put('recipes', done)
    put('recipe_items', ...items)
    if (add) put('diary_entries', ...toEntries([fromRecipe(done, items)], localDate(), timeNow()))
    onCreated(done.id)
  }

  const number = (label: string, key: 'prep_minutes' | 'cook_minutes') => (
    <label>{label}<Typed name={key} step="1" min="0" value={recipe[key] ?? ''} onValue={(n) => set({ [key]: n || null })} /></label>
  )

  const steps: Step[] = [
    { title: 'How would you like to build your recipe?', done: how === 'scratch', body: <>
      <Options value={how} onPick={setHow} options={[
        ['scratch', 'Build from scratch', 'Enter each ingredient and the preparation.', 'edit'], ['claude', 'Import from a link or photo', 'Claude reads it and saves the recipe.', 'ai']]} />
      {how === 'claude' && <AiHelp />}
    </> },
    { title: 'Build your recipe', done: !!recipe.name.trim() && Number(recipe.servings) > 0 && items.length > 0, body: <>
      <label>Recipe name<input name="name" value={recipe.name} onChange={(e) => set({ name: e.target.value })} /></label>
      <Num label="Servings" name="servings" min="0.25" value={recipe.servings || ''} onChange={(e) => set({ servings: Number(e.target.value) })} />
      <label>Total weight after preparation (g, optional)<Typed name="cooked_grams" min="0" value={recipe.cooked_grams ?? ''} onValue={(n) => set({ cooked_grams: n || null })} /></label>
      <div className="row between"><h2>Ingredients</h2><button type="button" onClick={() => setAdding(true)}>Add ingredient</button></div>
      <p className="muted small">Ingredients weigh {Math.round(ingredientGrams(items))} g</p>
      {items.map((i) => (
        <div className="item" key={i.id}>
          <span>{i.name}{i.grams ? <span className="muted small"> · {Math.round(i.grams)} g</span> : null}</span>
          <span>{f.energy(i.kcal)}</span>
          <button type="button" className="round" aria-label={`Remove ${i.name}`} onClick={() => setItems(items.filter((x) => x.id !== i.id))}>×</button>
        </div>
      ))}
      {!items.length && <p className="card">Add ingredients to continue.</p>}
      <div className="segmented start">
        <button type="button" className={whole ? '' : 'active'} aria-pressed={!whole} onClick={() => setWhole(false)}>Serving</button>
        <button type="button" className={whole ? 'active' : ''} aria-pressed={whole} onClick={() => setWhole(true)}>Recipe</button>
      </div>
      <p className="card" aria-label="Recipe nutrition"><b>{f.energy(v.kcal)} {f.eu}</b> · P {Math.round(v.protein)} g · F {Math.round(v.fat)} g · C {Math.round(v.carbs)} g</p>
    </> },
    { title: 'Preparation (optional)', body: <>
      <div className="row units" role="group" aria-label="Icon">
        {RECIPE_ICONS.map((i) => <button type="button" key={i} className={i === recipe.icon ? 'active' : ''} aria-pressed={i === recipe.icon} onClick={() => set({ icon: i })}>{i}</button>)}
      </div>
      <div className="grid">{number('Preparation time (min)', 'prep_minutes')}{number('Cooking time (min)', 'cook_minutes')}</div>
      <label>Link<input name="link" type="url" placeholder="https://" value={recipe.link ?? ''} onChange={(e) => set({ link: e.target.value || null })} /></label>
      <label>Description<textarea name="description" rows={2} maxLength={1500} value={recipe.description ?? ''} onChange={(e) => set({ description: e.target.value || null })} /></label>
      <label>Steps, one per line<textarea name="steps" rows={4} value={(recipe.steps ?? []).join('\n')} onChange={(e) => set({ steps: e.target.value.split('\n') })} /></label>
    </> },
  ]

  return (
    <>
      <StepSheet title="Create Recipe" steps={steps} finish="Create" onFinish={() => create(false)} also={['Create & Add', () => create(true)]}
        onClose={() => { if (!items.length && !recipe.name) return onClose(); setLeaving(true); return false }} />
      {adding && <Logger date="" time="12:00" onClose={() => setAdding(false)}
        onPick={(item) => setItems((list) => [...list, { ...item, id: crypto.randomUUID(), recipe_id: recipe.id }])} />}
      {leaving && <Confirm title="Discard this recipe?" body="It has not been saved." no="Keep editing" yes="Discard" onNo={() => setLeaving(false)} onYes={onClose} />}
    </>
  )
}
