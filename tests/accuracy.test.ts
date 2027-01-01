// Six weeks of made-up logs from a person whose true expenditure is known, checked against sums done here.
import { describe, expect, it } from 'vitest'
import { rows, stats } from '../src/lib/chart'
import { proposal } from '../src/lib/checkin'
import { CARDS } from '../src/features/dashboard/cards'
import { currentExpenditure, type Data } from '../src/lib/expenditure'
import { formats, DEFAULT_UNITS } from '../src/lib/format'
import { eta, progress } from '../src/lib/goals'
import { dates, energyBalance, expenditureSeries, intake, weightTrend } from '../src/lib/series'
import type { Entry, Tables } from '../src/lib/types'

const TRUE_TDEE = 2300
const today = '2027-01-01'
const day = (back: number) => new Date(Date.UTC(2027, 0, 1 - back)).toISOString().slice(0, 10)

const TABLES: (keyof Tables)[] = ['profiles', 'foods', 'diary_entries', 'recipes', 'recipe_items', 'weights', 'days', 'targets',
  'day_totals', 'goals', 'programs', 'notes', 'body_metrics', 'photos', 'preferences', 'favourites']
const entry = (date: string, kcal: number, n: number): Entry => ({ id: `${date}-${n}`, date, kcal, meal: 'lunch', name: 'x', grams: null, source: 'quick', created_at: '', protein: kcal / 20, carbs: kcal / 8, fat: kcal / 36, fiber: 0 })

/** Days before today: forgotten, half logged (and marked so), and fasted. */
const MISSED = [4, 11, 30], HALF = [6, 17], FAST = [9]

function person(noise: number) {
  const data = Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data
  const eaten = new Map<number, number>()
  let kg = 60
  for (let back = 42; back >= 0; back--) {
    const date = day(back)
    // Weighed in the morning, before the day's food; every fourth day is skipped.
    if (back % 4 !== 3) data.weights.push({ date, kg: Math.round((kg + noise * Math.sin(back * 2.3)) * 100) / 100 })
    const ate = FAST.includes(back) ? 0 : 2600 + 150 * Math.sin(back)
    eaten.set(back, ate)
    if (back === 0) break
    kg += (ate - TRUE_TDEE) / 7700
    if (MISSED.includes(back)) continue
    if (FAST.includes(back)) data.days.push({ date, fasting: true, incomplete: false })
    else if (HALF.includes(back)) { data.days.push({ date, fasting: false, incomplete: true }); data.diary_entries.push(entry(date, ate / 2, 0)) }
    else data.diary_entries.push(entry(date, ate / 2, 0), entry(date, ate / 2, 1))
  }
  data.profiles.push({ sex: 'male', birth_year: 2000, height_cm: 170, activity: 1.4, goal_rate_kg_per_week: 0, protein_g_per_kg: 1.8, usda_api_key: null })
  data.targets.push({ date: day(42), kcal: 2500, protein: 120, carbs: 300, fat: 80 })
  return { data, eaten, kg }
}
const average = (list: number[]) => list.reduce((s, v) => s + v, 0) / list.length
/** Mean of the food days in the window and the slope of the weights against it. */
function byHand(data: Data, eaten: Map<number, number>, now: number) {
  const window = Array.from({ length: 21 }, (_, i) => now + i + 1)
  const food = window.filter((b) => b <= 42 && !MISSED.includes(b) && !HALF.includes(b)).map((b) => eaten.get(b)!)
  const points = data.weights.flatMap((w) => { const back = Math.round((Date.parse(today) - Date.parse(w.date)) / 864e5); return window.includes(back) ? [[-back, w.kg]] : [] })
  const mx = average(points.map((p) => p[0])), my = average(points.map((p) => p[1]))
  const slope = points.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / points.reduce((s, [x]) => s + (x - mx) ** 2, 0)
  return Math.round(average(food) - slope * 7700)
}

describe('expenditure against the truth', () => {
  it('matches the sum done by hand, and comes close to the true figure', () => {
    for (const [noise, within] of [[0, 120], [0.3, 250]]) {
      const { data, eaten } = person(noise)
      const now = currentExpenditure(data, today)
      expect(now.source).toBe('measured')
      expect(now.kcal).toBe(byHand(data, eaten, 0))
      expect(Math.abs(now.kcal! - TRUE_TDEE)).toBeLessThan(within)
    }
  })
  it('was worked out the same way on each past day, and held before there was enough data', () => {
    const { data, eaten } = person(0)
    const series = expenditureSeries(data, dates(today, 42))
    for (const back of [0, 7, 14]) expect(series.find((p) => p.date === day(back))!.value).toBe(byHand(data, eaten, back))
    expect(series.find((p) => p.date === day(35))!.held).toBe(true)
  })
})

describe('trend, balance, goal and check-in', () => {
  const { data, eaten } = person(0.3)
  const sorted = [...data.weights].sort((a, b) => a.date.localeCompare(b.date))
  // A tenth of the gap is closed for every day that passes.
  let trend = sorted[0].kg, last = sorted[0].date
  for (const w of sorted.slice(1)) {
    for (let i = 0; i < (Date.parse(w.date) - Date.parse(last)) / 864e5; i++) trend += 0.1 * (w.kg - trend)
    last = w.date
  }
  const tdee = currentExpenditure(data, today).kcal!

  it('smooths the weight', () => {
    expect(weightTrend(data).at(-1)!.value).toBeCloseTo(trend, 6)
  })
  it('balances the complete logged days, leaving half-logged and forgotten ones out', () => {
    for (const count of [7, 30]) {
      const used = Array.from({ length: count }, (_, b) => b).filter((b) => b > 0 && !MISSED.includes(b) && !HALF.includes(b)).map((b) => eaten.get(b)!)
      const b = energyBalance(data, today, count)
      expect(b.days).toBe(used.length)
      expect(b.expenditure).toBe(Math.round(average(used) - tdee))
      expect(b.target).toBe(Math.round(average(used) - 2500))
    }
  })
  it('estimates when the goal is reached', () => {
    // Week by week at 0.25% of the weight at the time.
    let kg = trend, weeks = 0
    while (kg * 1.0025 < 65) { kg *= 1.0025; weeks++ }
    weeks += Math.log(65 / kg) / Math.log(1.0025)
    const expected = new Date(Date.UTC(2027, 0, 1 + Math.ceil(weeks * 7))).toISOString().slice(0, 10)
    expect(eta(trend, 65, 0.25, today)).toBe(expected)
    const p = progress({ id: 'g', kind: 'gain', start_date: day(20), end_date: null, start_kg: 60, target_kg: 65, percent_per_week: 0.25 }, trend, today)
    expect([p.spent, p.finish]).toEqual([20, expected])
  })
  it('proposes expenditure plus the planned weekly change at the check-in', () => {
    const with_ = { ...data,
      goals: [{ id: 'g', kind: 'gain' as const, start_date: day(20), end_date: null, start_kg: 60, target_kg: 65, percent_per_week: 0.25 }],
      programs: [{ id: 'p', effective_date: day(14), diet: 'balanced' as const, protein_level: 'moderate' as const, settings: {}, days: Array(7).fill({ kcal: 2500, protein: 120, carbs: 300, fat: 80 }) }] }
    const offer = proposal(with_, today)!
    const kcal = Math.round(tdee + (0.0025 * trend * 7700) / 7)
    expect(offer.average).toBe(kcal)
    expect(offer.program.days[0].protein).toBe(Math.round(Math.min(trend * 2, (kcal * 0.4) / 4)))
    expect(offer.program.days[0].fat).toBe(Math.round((kcal * 0.3) / 9))
  })
  it('shows the same figures on the dashboard cards', () => {
    const f = formats(DEFAULT_UNITS)
    const card = (id: string) => CARDS.find((c) => c.id === id)!.body(data, today, f)
    expect(card('expenditure').value).toBe(tdee)
    expect(card('trend').value).toBe(trend.toFixed(1))
    expect(card('scale').value).toBe(sorted.at(-1)!.kg.toFixed(1))
    expect(card('kcal').value).toBe(0)
    const week = (done: (back: number) => boolean) => [0, 1, 2, 3, 4].filter(done).length // 28 December was a Monday
    expect(card('logging').value).toBe(`${week((b) => b > 0 && !MISSED.includes(b))}/7`)
    expect(card('weighin').value).toBe(`${week((b) => b % 4 !== 3)}/7`)
    expect(Math.abs(card('balance').value as number)).toBe(Math.abs(energyBalance(data, today).expenditure!))
  })
  it('averages the detail charts over the days that have a value', () => {
    const list = dates(today, 30)
    const used = Array.from({ length: 30 }, (_, b) => b).filter((b) => b > 0 && !MISSED.includes(b))
    const points = intake(data, list, 'kcal')
    const value = (b: number) => Math.round((HALF.includes(b) ? eaten.get(b)! / 2 : eaten.get(b)!) * 10) / 10
    expect(points).toHaveLength(used.length)
    expect(stats(points, list).average).toBeCloseTo(average(used.map(value)), 0)
    const weekly = rows(list, 'week', { kcal: points }).find((r) => r.date === '2026-12-14')!
    expect(weekly.kcal as number).toBeCloseTo(average(used.filter((b) => b >= 12 && b <= 18).map(value)), 0)
  })
})
