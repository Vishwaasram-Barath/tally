import { filled } from '../src/lib/nutrients'
import { describe, expect, it } from 'vitest'
import { foodsFromCsv } from '../src/lib/foodapi/csv'
import { missingMacros, offNutrients, usdaNutrients } from '../src/lib/foodapi/map'
import { energyMismatch, sumNutrients, totalOf, valueOf } from '../src/lib/nutrients'
import { fromFood, toEntries } from '../src/lib/plate'

const food = (nutrients: Record<string, number>) => ({ name: 'x', brand: null, barcode: null, source: 'custom', serving_g: null, serving_label: null,
  kcal: 100, protein: 5, carbs: 10, fat: 4, fiber: 0, nutrients })

describe('unknown nutrients', () => {
  const entries = toEntries([fromFood(food({ iron_mg: 2 }), 100, 'g'), fromFood(food({ iron_mg: 0 }), 100, 'g'), fromFood(food({}), 100, 'g')], '2027-01-01', '12:00')

  it('stay missing and are counted', () => {
    expect(totalOf(entries, 'iron_mg')).toEqual({ total: 2, have: 2, of: 3 })
    expect(totalOf(entries, 'zinc_mg')).toEqual({ total: 0, have: 0, of: 3 })
    expect(sumNutrients(entries)).toEqual({ iron_mg: 2 })
    expect(valueOf(entries[2], 'iron_mg')).toBeUndefined()
  })
  it('include macros a source left out', () => {
    const marks = missingMacros({ protein: undefined, carbs: 3, fat: '' })
    expect(marks).toEqual({ missing_protein: 1, missing_fat: 1 })
    expect(totalOf([...entries, { ...entries[0], nutrients: marks }], 'protein')).toMatchObject({ have: 3, of: 4 })
  })
  it('are a snapshot: editing the food later leaves the entry alone', () => {
    const f = food({ iron_mg: 2 })
    const [entry] = toEntries([fromFood(f, 100, 'g')], '2027-01-01', '12:00')
    f.nutrients.iron_mg = 99
    f.kcal = 999
    expect(entry).toMatchObject({ kcal: 100, nutrients: { iron_mg: 2 } })
  })
})

describe('sources', () => {
  it('reads INDB columns, converting units and skipping blanks', () => {
    const [f] = foodsFromCsv('food_code,food_name,energy_kcal,carb_g,protein_g,fat_g,fibre_g,sfa_mg,iron_mg,zinc_mg,vitd2_ug,vitd3_ug,servings_unit,unit_serving_energy_kcal\nA1,Dal,100,15,6,2,3,500,1.5,,0.2,0.3,bowl,150')
    expect(f.source).toBe('indb')
    expect(f.nutrients).toEqual({ fiber_g: 3, saturated_g: 0.5, iron_mg: 1.5, vitamin_d_mcg: 0.5 })
    expect(f).toMatchObject({ serving_g: 150, portion_name: 'bowl' })
  })
  it('accepts the same columns spelled as headings, and says what it found otherwise', () => {
    const [f] = foodsFromCsv('Food Code,Food Name,Energy (kcal),Carbohydrate (g),Protein (g),Fat (g),Iron (mg),Vitamin B12 (µg),vitb12 (µg),Servings Unit,Unit Serving Energy (kcal)\nA1,Dal,100,15,6,2,1.5,,0.4,bowl,150')
    expect(f).toMatchObject({ source: 'indb', name: 'Dal', kcal: 100, carbs: 15, protein: 6, fat: 2, serving_g: 150, nutrients: { iron_mg: 1.5, b12_mcg: 0.4 } })
    expect(() => foodsFromCsv('Dish,Energy\nDal,100')).toThrow('Its columns are: Dish, Energy.')
  })
  it('maps USDA ids and Open Food Facts grams', () => {
    expect(usdaNutrients([{ nutrientId: 1089, value: 2.5 }, { nutrientId: 1093, value: 40 }])).toEqual({ iron_mg: 2.5, sodium_mg: 40 })
    expect(offNutrients({ sodium_100g: 0.4, 'vitamin-b12_100g': 0.000002, sugars_100g: 0 })).toEqual({ sodium_mg: 400, b12_mcg: 2, sugars_g: 0 })
  })
  it('flags energy that does not fit the macros', () => {
    expect(energyMismatch(food({}))).toBe(false)
    expect(energyMismatch({ ...food({}), kcal: 400 })).toBe(true)
  })
})

describe('rescale and usual units', () => {
  it('scales every value together and keeps unknown ones unknown', async () => {
    const { rescale } = await import('../src/lib/nutrients')
    expect(rescale({ kcal: 100, protein: 5, carbs: 10, fat: 4, fiber: 1, grams: null, nutrients: { iron_mg: 2 } }, 1.5))
      .toMatchObject({ kcal: 150, protein: 7.5, grams: null, nutrients: { iron_mg: 3 } })
  })
  it('offers a food in its usual unit', async () => {
    const { inUsualUnit } = await import('../src/lib/plate')
    const item = fromFood(food({}), 30, 'g')
    expect(inUsualUnit(item, { x: 'oz' })).toMatchObject({ unit: 'oz', amount: 1 })
    expect(inUsualUnit(item, { x: 'cup' })).toBe(item)
  })
})

describe('typed values in other units', () => {
  it('stores kg and kcal, and leaves an untouched field exactly as it was', async () => {
    const { DEFAULT_UNITS, formats } = await import('../src/lib/format')
    const f = formats({ ...DEFAULT_UNITS, weight: 'lb', energy: 'kJ' })
    expect(f.keptKg(f.weight(72.3, 2), 72.3)).toBe(72.3)
    expect(f.keptKcal(f.energy(481), 481)).toBe(481)
    expect(f.keptKg(150, 72.3)).toBeCloseTo(68.039, 3)
    expect(f.keptKcal(2000)).toBeCloseTo(478, 0)
    expect(formats(DEFAULT_UNITS).keptKcal(481.5, 100)).toBe(481.5)
  })
})

describe('a missing macro typed in later', () => {
  it('stops being missing, even when the value is 0', () => {
    expect(filled({ missing_protein: 1, missing_fat: 1, iron_mg: 2 }, { protein: '0', fat: ' ', carbs: '3' })).toEqual({ missing_fat: 1, iron_mg: 2 })
  })
})
