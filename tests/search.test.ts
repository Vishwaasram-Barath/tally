import { describe, expect, it } from 'vitest'
import { again, frequent, picks, recent } from '../src/lib/search'
import type { Entry } from '../src/lib/types'

let n = 0
const log = (name: string, eaten_at: string | null): Entry => ({
  id: String(++n), name, eaten_at, date: '2027-01-01', meal: 'lunch', grams: null, source: 'quick',
  created_at: `2027-01-01T00:00:${String(n).padStart(2, '0')}Z`, kcal: 1, protein: 0, carbs: 0, fat: 0, fiber: 0,
})
const entries = [log('midnight snack', '02:00:00'), log('dal', '13:00'), log('dal', '13:30'), log('tea', '08:00'), log('old', null)]
const names = (list: Entry[]) => list.map((e) => e.name)

describe('suggestions', () => {
  it('offers a food again at the hour it was logged', () => {
    expect(names(picks(entries, '02:00'))).toEqual(['midnight snack'])
    expect(names(picks(entries, '13:00'))).toEqual(['dal'])
    expect(names(picks(entries, '18:00'))).toEqual([])
    expect(names(picks([log('late', '23:40')], '00:20'))).toEqual(['late'])
  })
  it('puts the last logged first and counts the frequent', () => {
    expect(names(recent(entries))).toEqual(['old', 'tea', 'dal', 'midnight snack'])
    expect(names(frequent(entries))).toEqual(['dal'])
  })
})

describe('logging a food again', () => {
  it('uses millilitres for a liquid', () => {
    const milk = { id: 'm', name: 'milk', brand: null, barcode: null, source: 'custom', serving_g: null, serving_label: null, basis: 'ml' as const, kcal: 60, protein: 3, carbs: 5, fat: 3, fiber: 0 }
    const item = again({ ...log('milk', '08:00'), source: 'food', grams: 360 }, [milk])
    expect(item).toMatchObject({ unit: 'ml', amount: 360 })
    expect(item.units.some((u) => u.id === item.unit)).toBe(true)
  })
})
