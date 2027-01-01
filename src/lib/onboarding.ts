// Turns the setup answers into a profile, a goal and a program.
import { startingEstimate, type Data } from './expenditure'
import { eta, goalKind, kgPerWeek } from './goals'
import { budget, floorKcal, week, type Choices } from './program'
import type { Goal, Profile, Program } from './types'

export const needsSetup = (data: Data) =>
  !data.preferences[0]?.data?.onboarded &&
  !data.profiles.length && !data.weights.length && !data.diary_entries.length && !data.goals.length && !data.programs.length && !data.targets.length

/**
 * What to show first. With sync, an empty device knows nothing until the server has been read: setup or
 * typing into empty forms before then could overwrite the profile, goal or program already there.
 */
export function firstScreen(data: Data, sync: boolean, pulled: boolean): 'loading' | 'setup' | 'app' {
  if (!needsSetup(data)) return 'app'
  return sync && !pulled ? 'loading' : 'setup'
}

export interface Answers {
  sex?: 'male' | 'female'; birthDate?: string; heightCm?: number; kg?: number
  heavierBefore?: string; trend?: string; bodyFat?: number; sessions?: string; activity?: string
  lifting?: string; cardio?: string; athlete?: string
  goal?: Goal['kind']; targetKg?: number; percent?: number
  choices: Choices
  /** Set when the estimate was typed over. */
  typedExpenditure?: number
}

const DAILY: Record<string, number> = { sedentary: 1.2, moderate: 1.4, very: 1.6 }
const EXERCISE: Record<string, number> = { '0': 0, '1-3': 0.1, '4-6': 0.2, '7+': 0.3 }
const ATHLETE: Record<string, number> = { regular: 0, athlete: 0.1, pro: 0.2 }
export const activityFactor = (a: Pick<Answers, 'activity' | 'sessions' | 'athlete'>) =>
  Math.round(((DAILY[a.activity ?? ''] ?? 1.4) + (EXERCISE[a.sessions ?? ''] ?? 0) + (ATHLETE[a.athlete ?? ''] ?? 0)) * 100) / 100

export function profileFrom(a: Answers, existing?: Profile): Profile {
  return {
    goal_rate_kg_per_week: 0, protein_g_per_kg: 1.8, usda_api_key: null, ...existing,
    sex: a.sex ?? null, birth_year: a.birthDate ? Number(a.birthDate.slice(0, 4)) : null, height_cm: a.heightCm ?? null, activity: activityFactor(a),
  }
}

export const estimateFor = (a: Answers, today: string) =>
  a.typedExpenditure ?? (a.kg ? startingEstimate({ profiles: [profileFrom(a)], preferences: [] }, a.kg, today) : null)

export function planFrom(a: Answers, today: string) {
  const expenditure = estimateFor(a, today)!
  const kg = a.kg!
  const targetKg = a.goal === 'maintain' ? kg : a.targetKg ?? kg
  const kind = a.goal === 'maintain' ? 'maintain' : goalKind(kg, targetKg)
  const percent = kind === 'gain' ? a.percent ?? 0.5 : kind === 'lose' ? -(a.percent ?? 0.5) : 0
  const { kcal } = budget(expenditure, kgPerWeek(percent, kg), floorKcal(a.choices.floor))
  const goal: Omit<Goal, 'id'> = { kind, start_date: today, end_date: null, start_kg: kg, target_kg: targetKg, percent_per_week: percent }
  const { diet, protein, ...settings } = a.choices
  const program: Omit<Program, 'id'> = {
    effective_date: today, diet, protein_level: protein, settings: { ...settings, expenditure }, days: week(kcal, kg, a.choices),
  }
  return { expenditure, kcal, goal, program, finish: percent ? eta(kg, targetKg, percent, today) : null }
}
