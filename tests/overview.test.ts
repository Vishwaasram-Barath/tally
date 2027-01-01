import { describe, expect, it } from 'vitest'
import { inRange, summarise, targetFor } from '../src/lib/overview'
import type { Entry } from '../src/lib/types'

const e = (name: string, date: string, kcal: number, fiber?: number): Entry => ({
  id: `${name}${date}${kcal}`, name, date, meal: 'lunch', grams: null, source: 'quick', created_at: '', kcal, protein: 0, carbs: 20, fat: 0, fiber: 0,
  nutrients: fiber == null ? {} : { fiber_g: fiber },
})
const entries = [e('dal', '2027-01-01', 200, 5), e('rice', '2027-01-01', 300, 1), e('dal', '2026-12-31', 210.5), e('tea', '2027-01-01', 40), e('roti', '2027-01-01', 120), e('old', '2026-11-01', 999)]

describe('overview', () => {
  it('has contributors that add up to the total', () => {
    for (const key of ['kcal', 'carbs', 'fiber_g', 'net_carbs']) {
      const s = summarise(entries, key)
      expect(s.top.reduce((a, x) => a + x.amount, s.other)).toBeCloseTo(s.total, 6)
    }
    expect(summarise(entries, 'kcal').top.map((x) => x.name)).toEqual(['old', 'dal', 'rice'])
  })
  it('limits to the range and averages over logged days', () => {
    const week = inRange(entries, 'week', '2027-01-01')
    expect(summarise(week, 'kcal')).toMatchObject({ days: 2, total: 870.5, average: 435.25 })
    expect(inRange(entries, 'today', '2027-01-01')).toHaveLength(4)
    expect(inRange(entries, 'quarter', '2027-01-01')).toHaveLength(6)
  })
  it('works out net carbs only where fibre is known', () => {
    expect(summarise(entries, 'net_carbs')).toMatchObject({ have: 2, of: 6, total: 34 })
  })
  it('takes targets from the plan table and the day target', () => {
    const t = { date: '', kcal: 2374, protein: 104, carbs: 311, fat: 79 }
    expect(targetFor('fiber_g', t)).toBeCloseTo(33.2, 1)
    expect([targetFor('iron_mg', t), targetFor('sugars_g', t), targetFor('kcal', t)]).toEqual([11, null, 2374])
  })
})
