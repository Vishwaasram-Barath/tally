import { describe, expect, it } from 'vitest'
import { fromFood, toValues } from '../src/lib/plate'
import { convert, foodUnits, parseAmount } from '../src/lib/units'

const milk = { name: 'Milk', brand: null, barcode: null, source: 'custom', serving_g: null, serving_label: null,
  basis: 'ml' as const, kcal: 60, protein: 3, carbs: 5, fat: 3, fiber: 0 }

describe('amounts', () => {
  it('reads fractions and mixed numbers', () => {
    expect(['1 1/2', '1½', '1.5', '3/2', '1,5'].map(parseAmount)).toEqual([1.5, 1.5, 1.5, 1.5, 1.5])
    expect([parseAmount('.5'), parseAmount('¾'), parseAmount('250')]).toEqual([0.5, 0.75, 250])
    expect(['', 'abc', '1/0', '1 2', '-3'].map(parseAmount)).toEqual([null, null, null, null, null])
  })
  it('gives 1.5 times one cup for "1 1/2" cup', () => {
    const one = toValues(fromFood(milk, 1, 'cup'))
    const oneHalf = toValues(fromFood(milk, parseAmount('1 1/2')!, 'cup'))
    expect(one.grams).toBe(240)
    expect(oneHalf).toMatchObject({ grams: 360, kcal: one.kcal * 1.5 })
  })
  it('keeps the same amount when the unit changes', () => {
    const units = foodUnits(milk)
    const unit = (id: string) => units.find((u) => u.id === id)!
    const inTbsp = convert(1.5, unit('cup'), unit('tbsp'))
    expect(inTbsp).toBe(24)
    expect(toValues(fromFood(milk, inTbsp, 'tbsp')).kcal).toBe(toValues(fromFood(milk, 1.5, 'cup')).kcal)
  })
  it('offers cups for a solid only when its own portion says what a cup weighs', () => {
    expect(foodUnits({ serving_g: null, serving_label: null }).map((u) => u.id)).toEqual(['g', 'oz', 'lb'])
    const rice = foodUnits({ serving_g: 160, serving_label: null, portion_name: 'cup', portion_count: 1 })
    expect(rice.find((u) => u.label === 'cup')?.size).toBe(160)
    const biscuits = foodUnits({ serving_g: 40, serving_label: null, portion_name: 'pieces', portion_count: 4 })
    expect(biscuits.find((u) => u.id === 'piece')).toEqual({ id: 'piece', label: 'piece', size: 10 })
  })
})
