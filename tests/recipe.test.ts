import { describe, expect, it } from 'vitest'
import { fromFood, fromRecipe, toValues } from '../src/lib/plate'
import { arrange, recipeNutrition } from '../src/lib/recipe'
import type { RecipeItem } from '../src/lib/types'

// Per-100 g values worked back from the ingredient figures in the reference app's recipe screen.
const food = (name: string, kcal: number, protein: number, fat: number, carbs: number) =>
  ({ name, brand: null, barcode: null, source: 'custom', serving_g: null, serving_label: null, kcal, protein, fat, carbs, fiber: 0 })
const item = (f: ReturnType<typeof food>, grams: number): RecipeItem => {
  const { source: _, ...v } = toValues(fromFood(f, grams, 'g'))
  return { id: f.name, recipe_id: 'r', ...v }
}
const bowl = { id: 'r', name: 'Yoghurt Bowl', servings: 1, cooked_grams: 300 }
const items = [item(food('Granola', 482.7, 8.2, 20.9, 57.8), 45), item(food('Greek yoghurt', 97, 9, 5.2, 4), 250)]

describe('recipes', () => {
  it('gives the Yoghurt Bowl 460 kcal, 26 P, 22 F, 36 C', () => {
    const { serving } = recipeNutrition(bowl, items)
    expect([serving.kcal, serving.protein, serving.fat, serving.carbs].map(Math.round)).toEqual([460, 26, 22, 36])
    expect(toValues(fromRecipe(bowl, items))).toMatchObject({ kcal: serving.kcal, grams: 300 })
  })
  it('splits by servings', () => {
    const r = recipeNutrition({ servings: 2 }, items)
    expect(r.serving.kcal).toBeCloseTo(r.total.kcal / 2, 0)
  })
  it('lists the newest first under Created', () => {
    const list = [{ name: 'Old', created_at: '2026-01-01' }, { name: 'New', created_at: '2027-01-01' }, { name: 'Unknown' }]
    expect(arrange(list, '', 'created', new Map()).map((x) => x.name)).toEqual(['New', 'Old', 'Unknown'])
    expect(arrange(list, 'o', 'name', new Map()).map((x) => x.name)).toEqual(['Old', 'Unknown'])
    expect(arrange(list, '', 'used', new Map([['Unknown', 3]]))[0].name).toBe('Unknown')
  })
})
