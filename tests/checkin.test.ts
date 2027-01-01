import { describe, expect, it } from 'vitest'
import { checkinDue, checkinSettings, partialDays, proposal } from '../src/lib/checkin'
import { currentExpenditure, type Data } from '../src/lib/expenditure'
import { addDays } from '../src/lib/nutrition/dates'
import { targetOn } from '../src/lib/targets'
import type { Entry, Program, Tables } from '../src/lib/types'

const TABLES: (keyof Tables)[] = ['profiles', 'foods', 'diary_entries', 'recipes', 'recipe_items', 'weights', 'days', 'targets',
  'day_totals', 'goals', 'programs', 'notes', 'body_metrics', 'photos', 'preferences', 'favourites']
const empty = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data
const entry = (date: string, kcal: number): Entry => ({ id: date, date, kcal, meal: 'lunch', name: 'x', grams: null, source: 'quick', created_at: '', protein: 0, carbs: 0, fat: 0, fiber: 0 })
const old: Program = { id: 'p', effective_date: '2026-12-07', diet: 'balanced', protein_level: 'moderate', settings: { expenditure: 2000 }, days: Array(7).fill({ kcal: 2000, protein: 100, carbs: 250, fat: 60 }) }
const today = '2027-01-04' // a Monday

/** Four weeks of steady eating and weight. */
function month(kcal: number): Data {
  const data = { ...empty(), programs: [old] }
  for (let i = 1; i <= 28; i++) {
    data.diary_entries.push(entry(addDays(today, -i), kcal))
    data.weights.push({ date: addDays(today, -i), kg: 52 })
  }
  return data
}

describe('check-in', () => {
  it('is due on the chosen day until done', () => {
    const s = checkinSettings(empty())
    expect(checkinDue(s, [old], today)).toEqual({ due: true, daysLeft: 0 })
    expect(checkinDue({ ...s, last: today }, [old], today)).toEqual({ due: false, daysLeft: 7 })
    expect(checkinDue({ ...s, day: 2, last: '2026-12-30' }, [old], today)).toEqual({ due: false, daysLeft: 2 })
    expect(checkinDue(s, [], today).due).toBe(false)
  })
  it('goes by the total typed by hand, not the log it replaces', () => {
    const data = month(2200)
    data.diary_entries[2] = entry(addDays(today, -3), 400)
    data.day_totals.push({ date: addDays(today, -3), kcal: 2100, protein: null, carbs: null, fat: null })
    expect(partialDays(data, today)).toEqual([])
  })
  it('lists days far below the usual intake', () => {
    const data = month(2200)
    data.diary_entries[2] = entry(addDays(today, -3), 400)
    expect(partialDays(data, today)).toEqual([{ date: '2027-01-01', kcal: 400, usual: 2200 }])
    expect(partialDays({ ...data, days: [{ date: '2027-01-01', incomplete: true }] }, today)).toEqual([])
  })
  it('only proposes: targets change after accept, and past weeks keep the old ones', () => {
    const data = month(2300)
    const next = proposal(data, today)!
    expect(next).toMatchObject({ expenditure: 2300, previousExpenditure: 2000, average: 2300, previousAverage: 2000 })
    expect(targetOn(data, today)?.kcal).toBe(2000)
    const accepted = { ...data, programs: [old, { ...next.program, id: 'q' }] }
    expect(targetOn(accepted, today)?.kcal).toBe(2300)
    expect(targetOn(accepted, '2027-01-03')?.kcal).toBe(2000)
  })
  it('never moves a fixed expenditure', () => {
    const fixed = (data: Data) => ({ ...data, preferences: [{ data: { expenditure: { mode: 'fixed', fixed: 2100 } } }] })
    for (const kcal of [1500, 3500]) expect(currentExpenditure(fixed(month(kcal)), today).kcal).toBe(2100)
    expect(proposal(fixed(month(3500)), today)!.expenditure).toBe(2100)
  })
})
