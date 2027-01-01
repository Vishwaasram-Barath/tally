// The plate: foods gathered before they are logged together.
import { scale, sum } from './nutrition/macros'
import { sumNutrients, scaleNutrients } from './nutrients'
import { mealFor } from './time'
import type { Entry, Food, Macros, Nutrients, Recipe, RecipeItem } from './types'
import { foodUnits, type Unit } from './units'

export interface PlateItem {
  key: string; name: string; source: Entry['source']
  /** Values for one base unit: 1 g (or ml) of a food, one serving of a recipe, or the whole of a quick entry. */
  base: Macros & { nutrients: Nutrients }
  /** Weight of one base unit, or null when unknown. */
  grams: number | null
  units: Unit[]; unit: string; amount: number
  food?: Omit<Food, 'id'> & { id?: string }
}

const round1 = (n: number) => Math.round(n * 10) / 10
const key = () => crypto.randomUUID()
const pickMacros = ({ kcal, protein, carbs, fat, fiber }: Macros): Macros => ({ kcal, protein, carbs, fat, fiber })
/** Unrounded, so that small amounts of a food do not lose their values. */
const divide = (m: Macros, n: Nutrients | undefined, by: number): PlateItem['base'] => ({
  kcal: m.kcal / by, protein: m.protein / by, carbs: m.carbs / by, fat: m.fat / by, fiber: m.fiber / by,
  nutrients: Object.fromEntries(Object.entries(n ?? {}).map(([k, v]) => [k, v / by])),
})

export function fromFood(food: NonNullable<PlateItem['food']>, amount?: number, unit?: string): PlateItem {
  const units = foodUnits(food)
  const u = unit ?? (food.serving_g ? 'serving' : units[0].id)
  return {
    key: key(), name: food.name, source: 'food', food, units, unit: u,
    amount: amount ?? (u === 'serving' || u === 'piece' ? 1 : 100), grams: 1, base: divide(pickMacros(food), food.nutrients, 100),
  }
}

export function fromRecipe(recipe: Recipe, items: RecipeItem[]): PlateItem {
  const weight = recipe.cooked_grams ?? (items.length && items.every((i) => i.grams) ? items.reduce((s, i) => s + Number(i.grams), 0) : null)
  const grams = weight ? Number(weight) / Number(recipe.servings) : null
  const units: Unit[] = [{ id: 'serving', label: 'serving', size: 1 }, ...(grams ? [{ id: 'g', label: 'g', size: 1 / grams }] : [])]
  return {
    key: key(), name: recipe.name, source: 'recipe', units, unit: 'serving', amount: 1, grams,
    base: divide(sum(items), sumNutrients(items), Number(recipe.servings)),
  }
}

/** Logs an earlier entry again, in grams when its weight is known. */
export function fromEntry(e: Entry): PlateItem {
  const g = e.grams ? Number(e.grams) : null
  return {
    key: key(), name: e.name, source: e.source,
    base: divide(pickMacros(e), e.nutrients, g ?? 1), grams: g ? 1 : null,
    units: g ? [{ id: 'g', label: 'g', size: 1 }] : [{ id: 'x', label: '×', size: 1 }],
    unit: g ? 'g' : 'x', amount: g ?? 1,
  }
}

export function fromQuick(name: string, values: Macros, nutrients: Nutrients = {}): PlateItem {
  return {
    key: key(), name: name || 'Quick entry', source: 'quick', base: { ...values, nutrients }, grams: null,
    units: [{ id: 'x', label: '×', size: 1 }], unit: 'x', amount: 1,
  }
}

/** Shows a food in the unit the user chose for it. */
export function inUsualUnit(item: PlateItem, usual: Record<string, string>): PlateItem {
  const unit = usual[item.name]
  if (!unit || !item.units.some((u) => u.id === unit)) return item
  return { ...item, unit, amount: unit === 'g' || unit === 'ml' ? 100 : 1 }
}

/** Amount in base units. */
export const quantity = (item: PlateItem) => item.amount * (item.units.find((u) => u.id === item.unit)?.size ?? 1)

export function toValues(item: PlateItem) {
  const q = quantity(item)
  return {
    name: item.name, source: item.source, grams: item.grams && q > 0 ? round1(item.grams * q) || null : null,
    ...scale(item.base, q), nutrients: scaleNutrients(item.base.nutrients, q),
  }
}

export const plateTotal = (items: PlateItem[]) => sum(items.map(toValues))

export function toEntries(items: PlateItem[], date: string, time: string, now = Date.now()): Entry[] {
  return items.map((item, i) => ({
    ...toValues(item), id: crypto.randomUUID(), date, meal: mealFor(time), eaten_at: time,
    created_at: new Date(now + i).toISOString(),
  }))
}
