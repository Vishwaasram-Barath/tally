import { describe, expect, it } from 'vitest'
import { parseLabel } from '../src/lib/parseLabel'

describe('label text', () => {
  it('reads a US label', () => {
    const r = parseLabel(`Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Calories 230
Total Fat 8g 10%
Saturated Fat 1g 5%
Trans Fat Og
Cholesterol 0mg 0%
Sodium 160mg 7%
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Includes 10g Added Sugars 20%
Protein 3g`)
    expect(r).toMatchObject({ layout: 'us', per: 'serving', serving: 55 })
    expect(r.values).toMatchObject({ kcal: '230', fat: '8', saturated_g: '1', trans_g: '0', sodium_mg: '160', carbs: '37', fiber: '4', sugars_g: '12', protein: '3' })
  })

  it('reads a European label with both energy units and decimal commas', () => {
    const r = parseLabel(`Typical values per 100g
Energy 1550 kJ / 367 kcal
Fat 1,8 g
of which saturates 0,4 g
Carbohydrate 72 g
of which sugars 3,5 g
Fibre 9,1 g
Protein 11 g
Salt 0,05 g`)
    expect(r).toMatchObject({ layout: 'eu', per: '100g' })
    expect(r.values).toEqual({ kcal: '367', fat: '1.8', saturated_g: '0.4', carbs: '72', sugars_g: '3.5', fiber: '9.1', protein: '11', salt_g: '0.05' })
  })

  it('takes the first column of an Indian label and leaves what is not printed', () => {
    const r = parseLabel(`NUTRITIONAL INFORMATION (Approx.)
Per 100 g   Per serve (30 g)
Energy (kcal) 462 139
Protein (g) 7.5 2.3
Carbohydrate (g) 68.0 20.4
Total Sugars (g) 22.0 6.6
Total Fat (g) 17.8 5.3`)
    expect(r).toMatchObject({ per: '100g' })
    expect(r.values).toEqual({ kcal: '462', protein: '7.5', carbs: '68.0', sugars_g: '22.0', fat: '17.8' })
  })

  it('finds nothing in unrelated text', () => {
    expect(parseLabel('Best before June\nStore in a cool dry place').values).toEqual({})
  })
})
