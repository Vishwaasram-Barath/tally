import { sumNutrients, scaleNutrients } from './nutrients'
import { scale, sum } from './nutrition/macros'
import type { Recipe, RecipeItem } from './types'

export function recipeNutrition(recipe: Pick<Recipe, 'servings'>, items: RecipeItem[]) {
  const total = sum(items)
  const nutrients = sumNutrients(items)
  const per = 1 / (Number(recipe.servings) || 1)
  return { total: { ...total, nutrients }, serving: { ...scale(total, per), nutrients: scaleNutrients(nutrients, per) } }
}

export const ingredientGrams = (items: RecipeItem[]) => items.reduce((s, i) => s + (Number(i.grams) || 0), 0)

export type Sort = 'created' | 'name' | 'used'
/** Filtered and ordered for the library. `used` counts log entries by name. */
export function arrange<T extends { name: string; created_at?: string; brand?: string | null }>(list: T[], filter: string, sort: Sort, used: Map<string, number>): T[] {
  const q = filter.trim().toLowerCase()
  const by: Record<Sort, (a: T, b: T) => number> = {
    created: (a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    name: () => 0,
    used: (a, b) => (used.get(b.name) ?? 0) - (used.get(a.name) ?? 0),
  }
  return list.filter((x) => `${x.name} ${x.brand ?? ''}`.toLowerCase().includes(q)).sort((a, b) => by[sort](a, b) || a.name.localeCompare(b.name))
}
