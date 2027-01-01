import { describe, expect, it } from 'vitest'
import { fromLabel, macroKcal, type LabelInput } from '../src/lib/label'
import { fromFood, toValues } from '../src/lib/plate'

const base: LabelInput = { layout: 'us', per: 'serving', basis: 'g', serving: 50, portionName: 'pieces', portionCount: 4, energyUnit: 'kcal', values: {} }

describe('label entry', () => {
  // One food: 50 g serving, 200 kcal, 10 P, 8 F, 25 total carbs of which 5 fibre, 250 mg sodium.
  const us = fromLabel({ ...base, values: { kcal: 200, protein: 10, fat: 8, carbs: 25, fiber: 5, sodium_mg: 250 } })
  const eu = fromLabel({ ...base, layout: 'eu', per: '100', energyUnit: 'kJ', values: { kcal: 1673.6, protein: 20, fat: 16, carbs: 40, fiber: 10, salt_g: 1.25 } })
  const full = fromLabel({ ...base, layout: 'full', per: '100', values: { kcal: 400, protein: 20, fat: 16, carbs: 50, fiber: 10, sodium_mg: 500 } })

  it('stores the same values from any layout', () => {
    expect(us).toEqual(full)
    expect(eu).toEqual(full)
    expect(us).toMatchObject({ kcal: 400, carbs: 50, fiber: 10, nutrients: { sodium_mg: 500, fiber_g: 10 } })
  })

  it('gives a quarter of the serving for 1 of 4 pieces', () => {
    const food = { name: 'x', brand: null, barcode: null, source: 'custom', serving_label: null, ...us }
    expect(toValues(fromFood(food, 1, 'piece'))).toMatchObject({ grams: 12.5, kcal: 50, protein: 2.5, fat: 2 })
  })

  it('leaves blank nutrients unknown and needs a serving weight for per-serving values', () => {
    // The macro columns cannot be empty, so a blank one is marked rather than read as 0.
    expect(fromLabel({ ...base, values: { kcal: 1 } }).nutrients).toEqual({ missing_protein: 1, missing_carbs: 1, missing_fat: 1 })
    expect(fromLabel({ ...base, values: { kcal: 1, protein: 0, carbs: 0, fat: 0 } }).nutrients).toEqual({})
    expect(() => fromLabel({ ...base, serving: null, values: { kcal: 1 } })).toThrow(/serving/)
  })

  it('adds up macro energy with alcohol', () => {
    expect(macroKcal(10, 20, 5, 2)).toBe(179)
  })
})
