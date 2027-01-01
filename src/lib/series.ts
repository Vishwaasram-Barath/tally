// One value per day for everything that is charted. Dashboard cards and detail charts both read from here.
import { currentExpenditure, expenditureSettings, type Data } from './expenditure'
import { trendWeight } from './nutrition/coach'
import { addDays } from './nutrition/dates'
import { markOf, type Mark } from './nutrients'
import { targetOn } from './targets'
import { weekStart } from './time'

export type FoodKey = 'kcal' | 'protein' | 'fat' | 'carbs'
export interface Point { date: string; value: number }

export const dates = (end: string, count: number) => Array.from({ length: count }, (_, i) => addDays(end, i - count + 1))

/** A day's total: the typed override if there is one, 0 for a fast, the food log otherwise; undefined when empty. */
export function dayValue(data: Data, date: string, key: FoodKey): number | undefined {
  const typed = data.day_totals.find((d) => d.date === date)
  if (typed) return typed[key] == null ? undefined : Number(typed[key])
  const entries = data.diary_entries.filter((e) => e.date === date)
  if (!entries.length) return data.days.find((d) => d.date === date)?.fasting ? 0 : undefined
  return Math.round(entries.reduce((s, e) => s + Number(e[key]), 0) * 10) / 10
}

/** The same day's mark. Fibre is never part of a typed total, so it always comes from the log. */
export function dayMark(data: Data, date: string, key: FoodKey | 'fiber_g'): Mark {
  const typed = data.day_totals.find((d) => d.date === date)
  if (typed && key !== 'fiber_g') return typed[key] == null ? '–' : ''
  return markOf(data.diary_entries.filter((e) => e.date === date), key)
}

/** Logged days only; a day without food is a gap, not a zero. */
export const intake = (data: Data, list: string[], key: FoodKey): Point[] =>
  list.flatMap((date) => { const value = dayValue(data, date, key); return value == null ? [] : [{ date, value }] })

export const mean = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null)

/** Logged days not marked incomplete: the ones whose total can be averaged. */
export function fullDays(data: Data, list: string[]): Point[] {
  const incomplete = new Set(data.days.filter((d) => d.incomplete).map((d) => d.date))
  return intake(data, list, 'kcal').filter((p) => !incomplete.has(p.date))
}

/** Average daily intake minus expenditure, and minus each day's target, over the logged days of the period. */
export function energyBalance(data: Data, today: string, count = 30) {
  const days = fullDays(data, dates(today, count))
  const expenditure = currentExpenditure(data, today).kcal
  const vsTarget = days.flatMap((d) => { const t = targetOn(data, d.date); return t ? [d.value - Number(t.kcal)] : [] })
  const round = (v: number | null) => (v == null ? null : Math.round(v))
  const eaten = mean(days.map((d) => d.value))
  return { days: days.length, expenditure: round(eaten == null || expenditure == null ? null : eaten - expenditure), target: round(mean(vsTarget)) }
}

export const scaleWeight = (data: Data): Point[] => [...data.weights].sort((a, b) => a.date.localeCompare(b.date)).map((w) => ({ date: w.date, value: Number(w.kg) }))
export const weightTrend = (data: Data): Point[] => trendWeight(data.weights).map((p) => ({ date: p.date, value: p.trend }))
export const metric = (data: Data, name: string): Point[] =>
  data.body_metrics.filter((m) => m.metric === name).sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ date: m.date, value: Number(m.value) }))

const earliestOf = (list: string[]) => list.reduce<string | undefined>((a, b) => (a == null || b < a ? b : a), undefined)

/** The first day with food logged, if any. */
export const firstFoodDate = (data: Data) => earliestOf([...data.diary_entries, ...data.day_totals, ...data.days.filter((d) => d.fasting)].map((d) => d.date))

/** Where expenditure history begins: the first logged food or weigh-in, or the chosen start date if that is later. */
export function expenditureFrom(data: Data): string | undefined {
  const first = earliestOf([firstFoodDate(data), ...data.weights.map((w) => w.date)].filter((d): d is string => !!d))
  const start = expenditureSettings(data).startDate
  return first && start && start > first ? start : first
}

/** The listed days from `from` on. Nothing is shown for the time before there was data. */
export const since = (list: string[], from: string | undefined) => {
  const kept = from ? list.filter((d) => d >= from) : []
  return kept.length ? kept : list.slice(-1)
}

/** The estimate as it stood on each day. `held` marks days with too little new data to measure. */
export function expenditureSeries(data: Data, list: string[]) {
  const from = expenditureFrom(data)
  return list.flatMap((date) => {
    if (!from || date < from) return []
    const e = currentExpenditure(data, date)
    return e.kcal == null ? [] : [{ date, value: e.kcal, held: e.source !== 'measured' && e.source !== 'fixed' }]
  })
}

/** The last 30 days as done or not, and how many days of this week are done. */
export function habit(done: Set<string>, today: string) {
  const monday = weekStart(today)
  return {
    squares: dates(today, 30).map((date) => ({ date, done: done.has(date) })),
    thisWeek: dates(today, 7).filter((d) => d >= monday && done.has(d)).length,
  }
}

export const loggedDays = (data: Data) => new Set(data.diary_entries.map((e) => e.date))
export const weighDays = (data: Data) => new Set(data.weights.map((w) => w.date))

/** Days in a row up to today; today not being done yet does not break it. */
export function streak(done: Set<string>, today: string) {
  let date = done.has(today) ? today : addDays(today, -1)
  let n = 0
  for (; done.has(date); date = addDays(date, -1)) n++
  return n
}
