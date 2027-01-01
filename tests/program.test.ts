import { describe, expect, it } from 'vitest'
import { eta, progress } from '../src/lib/goals'
import { budget, DEFAULT_CHOICES, macros, week } from '../src/lib/program'
import { targetOn } from '../src/lib/targets'
import type { Diet, Program, ProteinLevel } from '../src/lib/types'

const KG = 51.8
const within2 = (got: number, want: number) => expect(Math.abs(got - want), `${got} vs ${want}`).toBeLessThanOrEqual(2)

describe('the reference program', () => {
  it('has a target of 2374 = 2088 + 286', () => {
    expect(budget(2088, 0.005 * 52, 1500)).toEqual({ kcal: 2374, held: false })
    expect(budget(2088, 0, 1500).kcal + 286).toBe(2374)
  })
  const table: [Diet, ProteinLevel, number, number, number][] = [
    ['balanced', 'low', 77, 79, 337], ['balanced', 'moderate', 104, 79, 311], ['balanced', 'high', 121, 79, 293],
    ['low_carb', 'moderate', 104, 129, 199], ['keto', 'moderate', 104, 198, 42], ['low_fat', 'extra_high', 136, 52, 338],
  ]
  it.each(table)('%s with %s protein matches within 2 g', (diet, level, p, f, c) => {
    const day = macros(2374, KG, diet, level)
    within2(day.protein, p); within2(day.fat, f); within2(day.carbs, c)
  })
  it('keeps the weekly average with high days, and holds the floor', () => {
    const days = week(2374, KG, { ...DEFAULT_CHOICES, highDays: [5, 6] })
    expect(days[5].kcal).toBeGreaterThan(days[0].kcal)
    within2(days.reduce((s, d) => s + d.kcal, 0) / 7, 2374)
    expect(budget(1400, -0.5, 1500)).toEqual({ kcal: 1500, held: true })
  })
})

describe('targets over time', () => {
  const program = (effective_date: string, kcal: number): Program => ({
    id: effective_date, effective_date, diet: 'balanced', protein_level: 'moderate', settings: {},
    days: Array.from({ length: 7 }, (_, i) => ({ kcal: kcal + i, protein: 1, carbs: 1, fat: 1 })),
  })
  const data = { programs: [program('2027-01-01', 2000), program('2027-01-11', 2500)], targets: [{ date: '2026-12-01', kcal: 1800, protein: 1, carbs: 1, fat: 1 }] }
  it('keeps the old targets for past weeks and picks the weekday', () => {
    expect(targetOn(data, '2026-12-31')?.kcal).toBe(1800)
    expect(targetOn(data, '2027-01-04')?.kcal).toBe(2000) // a Monday
    expect(targetOn(data, '2027-01-10')?.kcal).toBe(2006) // Sunday of that week
    expect(targetOn(data, '2027-01-11')?.kcal).toBe(2500)
  })
})

describe('goal', () => {
  it('gives ETA 10 May 2027 and about 15% after 23 days', () => {
    expect(eta(52, 57, 0.5, '2027-01-01')).toBe('2027-05-10')
    const goal = { id: 'g', kind: 'gain' as const, start_date: '2026-12-09', end_date: null, start_kg: 52, target_kg: 57, percent_per_week: 0.5 }
    expect(progress(goal, 52, '2027-01-01')).toMatchObject({ spent: 23, left: 129, percent: 15 })
    expect(eta(52, 57, -0.5, '2027-01-01')).toBeNull()
  })
})
