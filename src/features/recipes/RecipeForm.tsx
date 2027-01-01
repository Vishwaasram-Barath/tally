import { useUnits } from '../../lib/useUnits'
import { rescale } from '../../lib/nutrients'
import { useState, type FormEvent } from 'react'
import { ingredientGrams, recipeNutrition } from '../../lib/recipe'
import { put, remove, useStore } from '../../lib/sync/store'
import type { Recipe, RecipeItem } from '../../lib/types'
import { Confirm, Num, Sheet } from '../Field'
import { Logger } from '../log/Logger'
import { RECIPE_ICONS } from './RecipeWizard'


export function RecipeForm({ recipe, onDone }: { recipe: Recipe; onDone: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const [adding, setAdding] = useState(false)
  const [changing, setChanging] = useState<RecipeItem | null>(null)
  const [whole, setWhole] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [saved, setSaved] = useState(false)
  const [icon, setIcon] = useState(recipe.icon ?? RECIPE_ICONS[0])
  const items = data.recipe_items.filter((i) => i.recipe_id === recipe.id)
  const nutrition = recipeNutrition(recipe, items)
  const v = whole ? nutrition.total : nutrition.serving

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (n: string) => String(f.get(n) ?? '').trim()
    const num = (n: string) => (text(n) === '' ? null : Number(text(n)))
    put('recipes', {
      ...recipe, icon, name: text('name') || recipe.name, servings: num('servings') || 1, cooked_grams: num('cooked_grams') || null,
      prep_minutes: num('prep_minutes'), cook_minutes: num('cook_minutes'), link: text('link') || null,
      description: text('description') || null, steps: text('steps').split('\n').map((s) => s.trim()).filter(Boolean),
    })
    setSaved(true)
  }

  const link = recipe.link && /^https?:\/\//i.test(recipe.link) ? recipe.link : null

  return (
    <div className="stack">
      <form className="stack" onSubmit={save} onChange={() => setSaved(false)}>
        <div className="row units" role="group" aria-label="Icon">
          {RECIPE_ICONS.map((i) => <button type="button" key={i} className={i === icon ? 'active' : ''} aria-pressed={i === icon} onClick={() => { setIcon(i); setSaved(false) }}>{i}</button>)}
        </div>
        <label>Name<input name="name" defaultValue={recipe.name} required /></label>
        <div className="grid">
          <Num label="Servings" name="servings" min="0.25" defaultValue={recipe.servings} required />
          <Num label="Cooked weight (g)" name="cooked_grams" defaultValue={recipe.cooked_grams ?? ''} />
          <Num label="Prep time (min)" name="prep_minutes" step="1" defaultValue={recipe.prep_minutes ?? ''} />
          <Num label="Cook time (min)" name="cook_minutes" step="1" defaultValue={recipe.cook_minutes ?? ''} />
        </div>
        <label>Link<input name="link" type="url" placeholder="https://" defaultValue={recipe.link ?? ''} /></label>
        {link && <a href={link} target="_blank" rel="noreferrer">Open the link</a>}
        <label>Description<textarea name="description" rows={2} maxLength={1500} defaultValue={recipe.description ?? ''} /></label>
        <label>Steps, one per line<textarea name="steps" rows={4} defaultValue={(recipe.steps ?? []).join('\n')} /></label>
        <button className="primary">Save recipe</button>
        {saved && <p className="muted" role="status">Saved.</p>}
      </form>

      <section className="card">
        <div className="row between"><h2>Ingredients</h2><button onClick={() => setAdding(true)}>Add ingredient</button></div>
        <p className="muted small">Ingredients weigh {Math.round(ingredientGrams(items))} g</p>
        {items.map((i) => (
          <div className="item" key={i.id}>
            <button className="link" aria-label={`Change ${i.name}`} onClick={() => setChanging(i)}><span>{i.name}</span><span className="muted small">{i.grams ? `${Math.round(i.grams)} g · ` : ''}tap to change</span></button>
            <span>{f.energy(i.kcal)}</span>
            <button aria-label={`Remove ${i.name}`} onClick={() => remove('recipe_items', i.id)}>×</button>
          </div>
        ))}
      </section>

      <section className="card" aria-label="Recipe nutrition">
        <div className="row tabs">
          <button className={whole ? '' : 'active'} onClick={() => setWhole(false)}>Per serving</button>
          <button className={whole ? 'active' : ''} onClick={() => setWhole(true)}>Whole recipe</button>
        </div>
        <p><b>{f.energy(v.kcal)} {f.eu}</b> · P {Math.round(v.protein)} g · F {Math.round(v.fat)} g · C {Math.round(v.carbs)} g</p>
      </section>

      <button onClick={() => setDeleting(true)}>Delete recipe</button>
      {deleting && <Confirm title="Delete recipe?" body={`"${recipe.name}" will be removed. Food already logged stays.`} no="Keep" yes="Delete" onNo={() => setDeleting(false)} onYes={() => { remove('recipes', recipe.id); onDone() }} />}
      {changing && (
        <Sheet title={changing.name} onClose={() => setChanging(null)}>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault()
            const value = Number(new FormData(e.currentTarget).get('amount'))
            if (!(value > 0)) return
            put('recipe_items', rescale(changing, changing.grams ? value / changing.grams : value))
            setChanging(null)
          }}>
            <Num label={changing.grams ? 'Grams' : 'How many times this amount'} name="amount" defaultValue={changing.grams ?? 1} required />
            <button className="primary">Save amount</button>
          </form>
        </Sheet>
      )}
      {adding && (
        <Logger date="" time="12:00" onClose={() => setAdding(false)}
          onPick={(item) => put('recipe_items', { ...item, id: crypto.randomUUID(), recipe_id: recipe.id })} />
      )}
    </div>
  )
}
