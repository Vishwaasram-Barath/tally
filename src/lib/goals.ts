import { addDays, dayNumber } from './nutrition/dates'
import type { Goal } from './types'

export const goalKind = (from: number, to: number): Goal['kind'] => (to > from + 0.25 ? 'gain' : to < from - 0.25 ? 'lose' : 'maintain')
/** Weekly change in kg for a signed percent of body weight. */
export const kgPerWeek = (percent: number, kg: number) => (percent / 100) * kg

/** The day the target is reached if the rate holds, compounding weekly; null when it cannot be. */
export function eta(current: number, target: number, percentPerWeek: number, today: string): string | null {
  if (Math.abs(target - current) < 0.05) return today
  const weeks = Math.log(target / current) / Math.log(1 + percentPerWeek / 100)
  return Number.isFinite(weeks) && weeks > 0 ? addDays(today, Math.ceil(weeks * 7)) : null
}

/** Days gone since the start as a share of all days from start to the expected finish. */
export function progress(goal: Goal, current: number, today: string) {
  const spent = Math.max(0, dayNumber(today) - dayNumber(goal.start_date))
  const finish = goal.target_kg == null ? null : eta(current, Number(goal.target_kg), Number(goal.percent_per_week), today)
  const left = finish ? dayNumber(finish) - dayNumber(today) : null
  return { spent, left, finish, percent: left == null || spent + left === 0 ? null : Math.round((spent / (spent + left)) * 100) }
}

export const currentGoal = (goals: Goal[]) => goals.filter((g) => !g.end_date).sort((a, b) => b.start_date.localeCompare(a.start_date))[0]
