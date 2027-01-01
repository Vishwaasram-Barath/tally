import { describe, expect, it } from 'vitest'
import type { Data } from '../src/lib/expenditure'
import { dayValue, energyBalance, habit, intake, streak } from '../src/lib/series'
import type { Tables } from '../src/lib/types'

const TABLES: (keyof Tables)[] = ['profiles', 'foods', 'diary_entries', 'recipes', 'recipe_items', 'weights', 'days', 'targets',
  'day_totals', 'goals', 'programs', 'notes', 'body_metrics', 'photos', 'preferences', 'favourites']
const empty = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data
const entry = (date: string, kcal: number) => ({ id: date + kcal, date, kcal, meal: 'lunch' as const, name: 'x', grams: null, source: 'quick' as const, created_at: '', protein: 1, carbs: 2, fat: 3, fiber: 0 })

describe('energy balance', () => {
  const data: Data = { ...empty(), diary_entries: [entry('2027-01-01', 576)], targets: [{ date: '2027-01-01', kcal: 2374, protein: 104, carbs: 311, fat: 79 }],
    preferences: [{ data: { expenditure: { mode: 'fixed', fixed: 2088 } } }] }
  it('gives -1512 against expenditure and -1798 against the target', () => {
    expect(energyBalance(data, '2027-01-01')).toEqual({ days: 1, expenditure: -1512, target: -1798 })
  })
  it('is not available with no data', () => {
    expect(energyBalance(empty(), '2027-01-01')).toEqual({ days: 0, expenditure: null, target: null })
  })
})

describe('day values', () => {
  const data: Data = { ...empty(), diary_entries: [entry('2027-01-01', 100), entry('2027-01-01', 200)], days: [{ date: '2026-12-31', incomplete: false, fasting: true }],
    day_totals: [{ date: '2026-12-30', kcal: 1800, protein: null, carbs: null, fat: null }] }
  it('uses the override, then fasting, then the log, and leaves empty days out', () => {
    expect(dayValue(data, '2027-01-01', 'kcal')).toBe(300)
    expect(intake(data, ['2026-12-29', '2026-12-30', '2026-12-31'], 'kcal')).toEqual([{ date: '2026-12-30', value: 1800 }, { date: '2026-12-31', value: 0 }])
    expect(dayValue(data, '2026-12-30', 'protein')).toBeUndefined()
    expect(data.diary_entries).toHaveLength(2)
  })
})

describe('habits', () => {
  it('fills a square and adds one when logged today', () => {
    const before = habit(new Set(['2026-12-31']), '2027-01-01')
    const after = habit(new Set(['2026-12-31', '2027-01-01']), '2027-01-01')
    expect(after.thisWeek).toBe(before.thisWeek + 1)
    expect(after.squares.filter((s) => s.done)).toHaveLength(before.squares.filter((s) => s.done).length + 1)
    expect(after.squares).toHaveLength(30)
  })
  it('breaks a streak on a missed day, across month ends', () => {
    const done = new Set(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'])
    expect(streak(done, '2026-12-02')).toBe(4)
    expect(streak(done, '2026-12-03')).toBe(4)
    expect(streak(done, '2026-12-04')).toBe(0)
  })
})

describe('history starts with the data', () => {
  it('draws no expenditure before the first weigh-in or log, nor before the start date', async () => {
    const { expenditureSeries, expenditureFrom, since, dates } = await import('../src/lib/series')
    const empty = { diary_entries: [], day_totals: [], days: [], weights: [], preferences: [], profiles: [{ sex: 'male', birth_year: 2000, height_cm: 170, activity: 1.4 }] } as never
    expect(expenditureSeries(empty, dates('2027-01-01', 30))).toEqual([])
    const one = { ...(empty as object), weights: [{ date: '2026-12-31', kg: 52 }] } as never
    expect(expenditureSeries(one, dates('2027-01-01', 30)).map((p) => p.date)).toEqual(['2026-12-31', '2027-01-01'])
    const later = { ...(one as object), preferences: [{ data: { expenditure: { startDate: '2027-01-01' } } }] } as never
    expect(expenditureFrom(later)).toBe('2027-01-01')
    expect(since(dates('2027-01-01', 5), '2026-12-31')).toEqual(['2026-12-31', '2027-01-01'])
    expect(since(dates('2027-01-01', 5), undefined)).toEqual(['2027-01-01'])
  })
})
