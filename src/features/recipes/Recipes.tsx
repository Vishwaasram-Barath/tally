import { useUnits } from '../../lib/useUnits'
import { useState } from 'react'
import { recipeNutrition } from '../../lib/recipe'
import { useStore } from '../../lib/sync/store'
import { Sheet } from '../Field'
import { RecipeForm } from './RecipeForm'
import { RecipeWizard } from './RecipeWizard'

export function Recipes() {
  const { data } = useStore()
  const f = useUnits()
  const [editing, setEditing] = useState<string | null>(null)
  const recipe = data.recipes.find((r) => r.id === editing)

  const [creating, setCreating] = useState(false)

  return (
    <>
      <button className="primary" onClick={() => setCreating(true)}>Create recipe</button>
      {data.recipes.length === 0 && <p className="muted">No recipes yet.</p>}
      {[...data.recipes].sort((a, b) => a.name.localeCompare(b.name)).map((r) => {
        const { serving } = recipeNutrition(r, data.recipe_items.filter((i) => i.recipe_id === r.id))
        return (
          <button className="link item" key={r.id} onClick={() => setEditing(r.id)}>
            <span>{r.icon} {r.name}</span>
            <span className="muted small">{f.energy(serving.kcal)} {f.eu} · P {Math.round(serving.protein)} · F {Math.round(serving.fat)} · C {Math.round(serving.carbs)} per serving</span>
          </button>
        )
      })}
      {creating && <RecipeWizard onClose={() => setCreating(false)} onCreated={() => setCreating(false)} />}
      {recipe && (
        <Sheet title="Recipe" onClose={() => setEditing(null)} full>
          <RecipeForm key={recipe.id} recipe={recipe} onDone={() => setEditing(null)} />
        </Sheet>
      )}
    </>
  )
}
