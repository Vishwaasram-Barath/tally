// Turns an expenditure estimate, a rate of change and a few choices into seven days of targets.
import { KCAL_PER_KG } from './nutrition/coach'
import type { DayPlan, Diet, ProteinLevel } from './types'

/** Grams of protein per kg, from the reference results. */
export const PROTEIN_PER_KG: Record<ProteinLevel, number> = { low: 1.49, moderate: 2.0, high: 2.34, extra_high: 2.63 }
/** Share of calories from fat. Keto fixes carbs instead. */
const FAT_SHARE: Record<Exclude<Diet, 'keto'>, number> = { balanced: 0.3, low_fat: 0.2, low_carb: 0.49 }
export const KETO_CARBS = 42
const HIGH_DAY = 1.1

export type Floor = 'standard' | 'low'
export type Training = 'none' | 'lifting' | 'cardio' | 'both'
export interface Choices { diet: Diet; protein: ProteinLevel; floor: Floor; training: Training; highDays: number[] } // 0 is Monday
export const DEFAULT_CHOICES: Choices = { diet: 'balanced', protein: 'moderate', floor: 'standard', training: 'lifting', highDays: [] }

export const floorKcal = (floor: Floor) => (floor === 'low' ? 800 : 1200)

/** Average daily target: expenditure plus the energy of the planned weekly change. */
export function budget(expenditure: number, kgPerWeek: number, floor: number): { kcal: number; held: boolean } {
  const kcal = Math.round(expenditure + (kgPerWeek * KCAL_PER_KG) / 7)
  return kcal < floor ? { kcal: floor, held: true } : { kcal, held: false }
}

export function macros(kcal: number, kg: number, diet: Diet, level: ProteinLevel): DayPlan {
  const protein = Math.round(Math.min(kg * PROTEIN_PER_KG[level], (kcal * 0.4) / 4))
  if (diet === 'keto') {
    const fat = Math.max(0, Math.round((kcal - protein * 4 - KETO_CARBS * 4) / 9))
    return { kcal, protein, fat, carbs: KETO_CARBS }
  }
  const fat = Math.round((kcal * FAT_SHARE[diet]) / 9)
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) }
}

/** Seven days, Monday first. High days get 10% more and the others less, so the weekly average is unchanged. */
export function week(average: number, kg: number, choices: Choices): DayPlan[] {
  const high = new Set(choices.highDays)
  const n = high.size > 0 && high.size < 7 ? high.size : 0
  const highKcal = Math.round(average * HIGH_DAY)
  const otherKcal = n ? Math.round((average * 7 - highKcal * n) / (7 - n)) : average
  return Array.from({ length: 7 }, (_, d) => macros(n && high.has(d) ? highKcal : otherKcal, kg, choices.diet, choices.protein))
}
