import type { Entry, Profile, Target, Weight, Day } from '../types'
import { addDays, dayNumber } from './dates'

export const KCAL_PER_KG = 7700
const WINDOW_DAYS = 21
const MIN_INTAKE_DAYS = 14
const MIN_WEIGH_INS = 6
const MIN_WEIGHT_SPAN = 14

/** Exponentially smoothed weight. A gap of several days gives the new reading proportionally more say. */
export function trendWeight(weights: Weight[], alpha = 0.1): { date: string; kg: number; trend: number }[] {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  let trend = 0
  return sorted.map((w, i) => {
    const kg = Number(w.kg)
    if (i === 0) trend = kg
    else trend += (1 - (1 - alpha) ** (dayNumber(w.date) - dayNumber(sorted[i - 1].date))) * (kg - trend)
    return { date: w.date, kg, trend }
  })
}

/** Least-squares change in kg per day. Unlike the difference of two smoothed values, it does not lag. */
function slopePerDay(weights: Weight[]): number {
  const xs = weights.map((w) => dayNumber(w.date))
  const ys = weights.map((w) => Number(w.kg))
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const mx = mean(xs)
  const my = mean(ys)
  const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  return den ? xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / den : 0
}

export interface Expenditure { kcal: number; intakeDays: number; weighIns: number; kgPerWeek: number }

/** Energy expenditure from the days before `today`, or null while there is not enough data. */
export function expenditure(entries: Entry[], weights: Weight[], days: Day[], today: string): Expenditure | null {
  const from = addDays(today, -WINDOW_DAYS)
  const inWindow = (d: string) => d >= from && d < today
  const skip = new Set(days.filter((d) => d.incomplete).map((d) => d.date))

  const intake = new Map<string, number>()
  for (const e of entries) {
    if (inWindow(e.date) && !skip.has(e.date)) intake.set(e.date, (intake.get(e.date) ?? 0) + Number(e.kcal))
  }
  const ws = weights.filter((w) => inWindow(w.date)).sort((a, b) => a.date.localeCompare(b.date))
  if (intake.size < MIN_INTAKE_DAYS || ws.length < MIN_WEIGH_INS) return null
  if (dayNumber(ws[ws.length - 1].date) - dayNumber(ws[0].date) < MIN_WEIGHT_SPAN) return null

  const avg = [...intake.values()].reduce((s, v) => s + v, 0) / intake.size
  const slope = slopePerDay(ws)
  return { kcal: Math.round(avg - slope * KCAL_PER_KG), intakeDays: intake.size, weighIns: ws.length, kgPerWeek: slope * 7 }
}

/** Mifflin-St Jeor times an activity factor, for use until there is enough logged data. */
export function formulaExpenditure(p: Profile, kg: number, today: string): number | null {
  if (!p.sex || !p.birth_year || !p.height_cm) return null
  const age = Number(today.slice(0, 4)) - p.birth_year
  const bmr = 10 * kg + 6.25 * Number(p.height_cm) - 5 * age + (p.sex === 'male' ? 5 : -161)
  return Math.round(bmr * Number(p.activity))
}

export interface Suggestion extends Target { notes: string[] }

export function suggestTargets(p: Profile, tdee: number, kg: number, today: string): Suggestion {
  const notes: string[] = []
  const maxRate = kg * 0.01
  let rate = Number(p.goal_rate_kg_per_week)
  if (Math.abs(rate) > maxRate) {
    rate = Math.sign(rate) * maxRate
    notes.push(`Goal rate limited to 1% of body weight a week (${maxRate.toFixed(2)} kg).`)
  }
  let kcal = tdee + (rate * KCAL_PER_KG) / 7
  const floor = p.sex === 'female' ? 1200 : 1500
  if (kcal < floor) {
    kcal = floor
    notes.push(`Calories held at a minimum of ${floor}. Your goal rate will not be reached.`)
  }
  kcal = Math.round(kcal / 10) * 10
  const protein = Math.round(Math.min(kg * Number(p.protein_g_per_kg), (kcal * 0.4) / 4))
  const fat = Math.round((kcal * 0.28) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { date: today, kcal, protein, carbs, fat, notes }
}
