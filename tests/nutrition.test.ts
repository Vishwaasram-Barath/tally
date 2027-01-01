import { describe, expect, it } from 'vitest'
import { expenditure, formulaExpenditure, suggestTargets, trendWeight } from '../src/lib/nutrition/coach'
import { addDays, localDate } from '../src/lib/nutrition/dates'
import { scale, sum } from '../src/lib/nutrition/macros'
import type { Entry, Profile, Weight } from '../src/lib/types'

const today = '2027-03-01'
const profile: Profile = { sex: 'male', birth_year: 2000, height_cm: 175, activity: 1.5, goal_rate_kg_per_week: -0.5, protein_g_per_kg: 1.8, usda_api_key: null }
const macros = { protein: 0, carbs: 0, fat: 0, fiber: 0 }

/** A made-up history where the true expenditure is known. */
function history(tdee: number, eaten: number, days = 30) {
  const entries: Entry[] = []
  const weights: Weight[] = []
  for (let i = days; i >= 1; i--) {
    const date = addDays(today, -i)
    entries.push({ ...macros, id: date, date, meal: 'lunch', name: 'x', grams: null, kcal: eaten, source: 'quick', created_at: date })
    weights.push({ date, kg: 80 + ((eaten - tdee) / 7700) * (days - i) })
  }
  return { entries, weights }
}

describe('expenditure', () => {
  it.each([[2500, 2000], [2200, 2600], [2400, 2400]])('recovers %i kcal when eating %i', (tdee, eaten) => {
    const { entries, weights } = history(tdee, eaten)
    expect(expenditure(entries, weights, [], today)!.kcal).toBe(tdee)
  })
  it('leaves out days marked incomplete', () => {
    const { entries, weights } = history(2500, 2000)
    const bad = addDays(today, -3)
    entries.find((e) => e.date === bad)!.kcal = 100
    expect(expenditure(entries, weights, [{ date: bad, incomplete: true }], today)!.kcal).toBe(2500)
  })
  it('returns null without enough data', () => {
    const { entries, weights } = history(2500, 2000, 10)
    expect(expenditure(entries, weights, [], today)).toBeNull()
  })
})

describe('targets', () => {
  it('applies the goal deficit and balances the macros', () => {
    const t = suggestTargets(profile, 2500, 80, today)
    expect(t.kcal).toBe(1950)
    expect(t.protein).toBe(144)
    expect(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal)).toBeLessThan(10)
  })
  it('limits aggressive goals', () => {
    const t = suggestTargets({ ...profile, goal_rate_kg_per_week: -2 }, 1900, 60, today)
    expect(t.kcal).toBe(1500)
    expect(t.notes).toHaveLength(2)
  })
  it('estimates from the formula', () => {
    expect(formulaExpenditure(profile, 70, today)).toBe(Math.round((700 + 1093.75 - 135 + 5) * 1.5))
    expect(formulaExpenditure({ ...profile, sex: null }, 70, today)).toBeNull()
  })
})

describe('helpers', () => {
  it('smooths weight and catches up after gaps', () => {
    const t = trendWeight([{ date: '2027-01-01', kg: 70 }, { date: '2027-01-02', kg: 71 }, { date: '2027-02-01', kg: 72 }])
    expect(t[1].trend).toBeCloseTo(70.1)
    expect(t[2].trend).toBeGreaterThan(71.9)
  })
  it('adds and scales macros', () => {
    const m = { kcal: 100, protein: 10, carbs: 5, fat: 2, fiber: 1 }
    expect(sum([m, scale(m, 0.5)]).kcal).toBe(150)
  })
  it('handles dates across month ends', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(localDate(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
  })
})
