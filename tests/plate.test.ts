import { describe, expect, it } from 'vitest'
import { sum } from '../src/lib/nutrition/macros'
import { fromEntry, fromFood, fromQuick, fromRecipe, plateTotal, toEntries, toValues } from '../src/lib/plate'
import type { RecipeItem } from '../src/lib/types'

const oats = { name: 'Oats', brand: null, barcode: null, source: 'custom', serving_g: 40, serving_label: null,
  kcal: 389, protein: 16.9, carbs: 66.3, fat: 6.9, fiber: 10.6, nutrients: { iron_mg: 4.7 } }
const item = (id: string, kcal: number, grams: number): RecipeItem => ({ id, recipe_id: 'r', name: id, grams, kcal, protein: 1, carbs: 2, fat: 3, fiber: 0 })

describe('plate', () => {
  const plate = [fromFood(oats, 33, 'g'), fromFood(oats), fromQuick('tea', { kcal: 45.5, protein: 1, carbs: 5, fat: 1.5, fiber: 0 }),
    fromRecipe({ id: 'r', name: 'Bowl', servings: 2 }, [item('a', 200, 100), item('b', 101, 50)])]

  it('totals exactly what it logs, on the chosen day and time', () => {
    const entries = toEntries(plate, '2026-12-30', '14:00')
    expect(sum(entries)).toEqual(plateTotal(plate))
    for (const e of entries) expect(e).toMatchObject({ date: '2026-12-30', eaten_at: '14:00', meal: 'lunch' })
    expect(new Set(entries.map((e) => e.id)).size).toBe(4)
  })

  it('scales foods and recipes by amount', () => {
    expect(toValues(plate[1])).toMatchObject({ grams: 40, kcal: 155.6, nutrients: { iron_mg: 1.88 } })
    expect(toValues(plate[3])).toMatchObject({ grams: 75, kcal: 150.5 })
    expect(toValues({ ...plate[3], unit: 'g', amount: 150 })).toMatchObject({ grams: 150, kcal: 301 })
  })

  it('logs an earlier entry again unchanged, with unknown nutrients still missing', () => {
    const [entry] = toEntries([plate[2]], '2026-12-30', '08:00')
    expect(toValues(fromEntry(entry))).toMatchObject({ kcal: 45.5, grams: null, nutrients: {} })
    const [food] = toEntries([plate[0]], '2026-12-30', '08:00')
    expect(toValues(fromEntry(food))).toMatchObject({ kcal: food.kcal, grams: 33 })
  })
})
