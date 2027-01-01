import { describe, expect, it } from 'vitest'
import { foodsFromCsv } from '../src/lib/foodapi/csv'

describe('CSV import', () => {
  it('reads quoted names and alternative headers, skipping unusable rows', () => {
    const foods = foodsFromCsv('\uFEFFfood_code,food_name,energy_kcal,protein_g\r\n1,"Dal, cooked",105.26,6\r\n2,No energy,,1\r\n')
    expect(foods).toHaveLength(1)
    expect(foods[0]).toMatchObject({ name: 'Dal, cooked', kcal: 105.3, protein: 6, fat: 0 })
  })
  it('explains a missing column', () => {
    expect(() => foodsFromCsv('a,b\n1,2')).toThrow(/name column/)
  })
})
