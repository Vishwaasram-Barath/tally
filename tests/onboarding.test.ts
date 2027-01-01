import { describe, expect, it } from 'vitest'
import { currentExpenditure, type Data } from '../src/lib/expenditure'
import { needsSetup, planFrom, profileFrom, type Answers } from '../src/lib/onboarding'
import { DEFAULT_CHOICES } from '../src/lib/program'
import type { Tables } from '../src/lib/types'

const answers: Answers = { sex: 'male', birthDate: '2000-05-01', heightCm: 170, kg: 52, activity: 'moderate', sessions: '1-3', goal: 'gain', targetKg: 57, percent: 0.5, choices: DEFAULT_CHOICES }
const TABLES: (keyof Tables)[] = ['profiles', 'foods', 'diary_entries', 'recipes', 'recipe_items', 'weights', 'days', 'targets',
  'day_totals', 'goals', 'programs', 'notes', 'body_metrics', 'photos', 'preferences', 'favourites']
const empty = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data

describe('setup', () => {
  it('is only for an account with nothing in it', () => {
    expect(needsSetup(empty())).toBe(true)
    expect(needsSetup({ ...empty(), weights: [{ date: '2027-01-01', kg: 52 }] })).toBe(false)
    expect(needsSetup({ ...empty(), profiles: [profileFrom(answers)] })).toBe(false)
    expect(needsSetup({ ...empty(), preferences: [{ data: { onboarded: true } }] })).toBe(false)
  })
  it('makes a profile, a goal and a seven-day program', () => {
    const plan = planFrom(answers, '2027-01-01')
    expect(profileFrom(answers)).toMatchObject({ sex: 'male', birth_year: 2000, height_cm: 170, activity: 1.5 })
    expect(plan.goal).toMatchObject({ kind: 'gain', start_kg: 52, target_kg: 57, percent_per_week: 0.5 })
    expect(plan.kcal).toBe(plan.expenditure + 286)
    expect(plan.program.days).toHaveLength(7)
    expect(plan.finish).toBe('2027-05-10')
  })
  it('uses a typed expenditure', () => {
    expect(planFrom({ ...answers, typedExpenditure: 2088 }, '2027-01-01').kcal).toBe(2374)
  })
})

describe('expenditure settings', () => {
  const data = (expenditure: object): Data => ({ ...empty(), profiles: [profileFrom(answers)], weights: [{ date: '2027-01-01', kg: 52 }], preferences: [{ data: { expenditure } }] })
  it('prefers fixed, then measured, then typed, then formula', () => {
    expect(currentExpenditure(data({ mode: 'fixed', fixed: 2000 }), '2027-01-01')).toMatchObject({ kcal: 2000, source: 'fixed' })
    expect(currentExpenditure(data({ start: 2100 }), '2027-01-01')).toMatchObject({ kcal: 2100, source: 'typed' })
    expect(currentExpenditure(data({}), '2027-01-01').source).toBe('formula')
    expect(currentExpenditure(data({ formula: 'cunningham', bodyFat: 15 }), '2027-01-01').kcal).toBe(Math.round((500 + 22 * 52 * 0.85) * 1.5))
  })
})
