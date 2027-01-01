import { describe, expect, it } from 'vitest'
import { mealFor, monthGrid, addMonths, timeline, weekStart } from '../src/lib/time'
import type { Entry } from '../src/lib/types'

const entry = (id: string, eaten_at?: string | null): Entry => ({
  id, eaten_at, date: '2027-01-01', meal: 'lunch', name: id, grams: null, source: 'quick', created_at: id,
  kcal: 1, protein: 0, carbs: 0, fat: 0, fiber: 0,
})

describe('timeline', () => {
  it('puts an entry under its hour and keeps old entries without a time', () => {
    const t = timeline([entry('a', '13:40:00'), entry('old'), entry('b', '02:05'), entry('c', null)])
    expect(t.untimed.map((e) => e.id)).toEqual(['c', 'old'])
    expect(t.hours.find((h) => h.hour === 13)!.entries.map((e) => e.id)).toEqual(['a'])
    expect(t.hours[0]).toMatchObject({ hour: 2 })
    expect(t.hours).toHaveLength(18)
  })
})

describe('calendar', () => {
  it('starts weeks on Monday', () => {
    expect(weekStart('2027-01-01')).toBe('2026-12-28')
    expect(weekStart('2027-01-03')).toBe('2026-12-28')
    expect(weekStart('2027-01-04')).toBe('2027-01-04')
  })
  it('covers whole months', () => {
    const jan = monthGrid('2027-01')
    expect(jan[0]).toBe('2026-12-28')
    expect(jan).toContain('2027-01-31')
    expect(jan.length % 7).toBe(0)
    expect(monthGrid('2028-02')).toContain('2028-02-29')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
  })
  it('maps times to the meals the connector uses', () => {
    expect(['07:00', '12:00', '19:00', '23:00'].map(mealFor)).toEqual(['breakfast', 'lunch', 'dinner', 'snacks'])
  })
})
