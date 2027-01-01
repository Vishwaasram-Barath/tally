// Leap days and year ends, which calendar sums tend to get wrong.
import { describe, expect, it } from 'vitest'
import type { Data } from '../src/lib/expenditure'
import { dayMark, dayValue } from '../src/lib/series'
import { energyMismatch, marked, markedLeft } from '../src/lib/nutrients'
import { streak } from '../src/lib/series'
import { eta } from '../src/lib/goals'
import { addDays, dayNumber } from '../src/lib/nutrition/dates'
import { weekday } from '../src/lib/targets'
import { addMonths, monthGrid, weekStart } from '../src/lib/time'

describe('calendar boundaries', () => {
  it('steps through leap days and year ends', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(dayNumber('2029-01-01') - dayNumber('2028-01-01')).toBe(366)
  })
  it('keeps weeks and months whole across them', () => {
    expect([weekStart('2027-01-03'), weekday('2027-01-01'), weekday('2028-02-29')]).toEqual(['2026-12-28', 4, 1])
    const february = monthGrid('2028-02')
    expect(february).toContain('2028-02-29')
    expect(february.length % 7).toBe(0)
    expect([addMonths('2026-12', 1), addMonths('2027-01', -1)]).toEqual(['2027-01', '2026-12'])
  })
  it('counts a streak and a finish date through them', () => {
    expect(streak(new Set(['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01']), '2028-03-01')).toBe(4)
    expect(eta(52, 52.26, 0.5, '2028-02-28')).toBe('2028-03-06')
  })
})

describe('a food saved with calories only', () => {
  it('is not warned that its macros do not add up', () => {
    const food = { kcal: 120, protein: 0, carbs: 0, fat: 0 }
    expect(energyMismatch({ ...food, nutrients: { missing_protein: 1, missing_carbs: 1, missing_fat: 1 } })).toBe(false)
    expect(energyMismatch(food)).toBe(true)
  })
})

describe('totals that include unknown values', () => {
  const entry = (date: string, protein: number, missing?: boolean) => ({
    date, name: 'x', kcal: 100, protein, carbs: 0, fat: 0, fiber: 0, nutrients: missing ? { missing_protein: 1 } : { fiber_g: 0 },
  })
  const data = { diary_entries: [entry('2027-01-01', 10), entry('2027-01-01', 0, true), entry('2027-01-02', 0, true)], day_totals: [{ date: '2027-01-03', kcal: 2000, protein: null }], days: [] } as unknown as Data
  it('are marked as at least, or unknown', () => {
    expect(['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => dayMark(data, d, 'protein'))).toEqual(['≥', '–', '–'])
    expect([dayMark(data, '2027-01-01', 'fiber_g'), dayMark(data, '2027-01-01', 'kcal'), dayMark(data, '2027-01-04', 'protein')]).toEqual(['≥', '', ''])
    expect([marked('≥', 10), marked('–', 0), markedLeft('≥', 94)]).toEqual(['≥10', '–', '≤94'])
  })
  it('leave the numbers used for expenditure as they were', () => {
    expect([dayValue(data, '2027-01-01', 'kcal'), dayValue(data, '2027-01-01', 'protein'), dayValue(data, '2027-01-02', 'kcal')]).toEqual([200, 10, 100])
  })
})
