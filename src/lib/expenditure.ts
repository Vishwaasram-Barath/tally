import { expenditure, formulaExpenditure, trendWeight } from './nutrition/coach'
import { addDays } from './nutrition/dates'
import type { Tables } from './types'

export type Data = { [K in keyof Tables]: Tables[K][] }

export const DEFAULT_PROFILE = {
  sex: null, birth_year: null, height_cm: null, activity: 1.4, goal_rate_kg_per_week: 0, protein_g_per_kg: 1.8, usda_api_key: null,
} as const

export const trendKg = (data: Pick<Data, 'weights'>) => trendWeight(data.weights).at(-1)?.trend ?? null

export interface ExpenditureSettings {
  mode: 'dynamic' | 'fixed'
  /** The value that never moves while the mode is fixed. */
  fixed?: number
  /** A typed starting estimate, used until there is enough logged data. */
  start?: number
  /** Logs before this day are ignored. */
  startDate?: string
  formula: 'mifflin' | 'cunningham'
  bodyFat?: number
}
export const expenditureSettings = (data: Pick<Data, 'preferences'>): ExpenditureSettings =>
  ({ mode: 'dynamic', formula: 'mifflin', ...(data.preferences[0]?.data?.expenditure as Partial<ExpenditureSettings> | undefined) })

export interface Estimate { kcal: number | null; source: 'fixed' | 'measured' | 'typed' | 'formula' | 'none'; intakeDays: number; weighIns: number }

export function currentExpenditure(data: Data, today: string): Estimate {
  const settings = expenditureSettings(data)
  const rest = { intakeDays: 0, weighIns: data.weights.length }
  if (settings.mode === 'fixed' && settings.fixed) return { kcal: settings.fixed, source: 'fixed', ...rest }
  const since = settings.startDate ?? ''
  // A typed total replaces that day's food log; a fasting day with nothing logged is a day of 0 kcal.
  const typed = new Set(data.day_totals.map((d) => d.date))
  const logged = new Set(data.diary_entries.map((e) => e.date))
  const day = (date: string, kcal: number) => ({ id: date, date, kcal, meal: 'lunch' as const, name: '', grams: null, source: 'quick' as const, created_at: '', protein: 0, carbs: 0, fat: 0, fiber: 0 })
  const intake = [
    ...data.diary_entries.filter((e) => !typed.has(e.date)),
    ...data.day_totals.filter((d) => d.date >= addDays(today, -21)).map((d) => day(d.date, Number(d.kcal))),
    ...data.days.filter((d) => d.fasting && !typed.has(d.date) && !logged.has(d.date)).map((d) => day(d.date, 0)),
  ]
  const measured = expenditure(intake.filter((e) => e.date >= since), data.weights.filter((w) => w.date >= since), data.days, today)
  if (measured) return { kcal: measured.kcal, source: 'measured', intakeDays: measured.intakeDays, weighIns: measured.weighIns }
  if (settings.start) return { kcal: settings.start, source: 'typed', ...rest }
  const kg = trendKg(data)
  const kcal = kg ? startingEstimate(data, kg, today) : null
  return { kcal, source: kcal ? 'formula' : 'none', ...rest }
}

/** Cunningham works from lean mass, so without a body fat figure Mifflin-St Jeor is used instead. */
export const formulaUsed = (s: Pick<ExpenditureSettings, 'formula' | 'bodyFat'>) => (s.formula === 'cunningham' && s.bodyFat ? 'cunningham' : 'mifflin')

/** Resting energy from the chosen formula times the activity factor. */
export function startingEstimate(data: Pick<Data, 'profiles' | 'preferences'>, kg: number, today: string): number | null {
  const profile = { ...DEFAULT_PROFILE, ...data.profiles[0] }
  const { formula, bodyFat } = expenditureSettings(data)
  if (formulaUsed({ formula, bodyFat }) === 'cunningham' && bodyFat) return Math.round((500 + 22 * kg * (1 - bodyFat / 100)) * Number(profile.activity))
  return formulaExpenditure(profile, kg, today)
}
