// The weekly check-in: when it is due, which days look unfinished, and what program it proposes.
import { currentExpenditure, DEFAULT_PROFILE, trendKg, type Data } from './expenditure'
import { currentGoal, kgPerWeek } from './goals'
import { addDays } from './nutrition/dates'
import { budget, DEFAULT_CHOICES, floorKcal, week, type Choices } from './program'
import { programOn, weekday } from './targets'
import type { Program } from './types'

export interface CheckinSettings {
  day: number // 0 is Monday
  fast: boolean
  partial: boolean; weighIn: boolean; fasting: boolean; loggingBreak: boolean
  /** Date of the last finished or declined check-in. */
  last?: string
  introSeen?: boolean
}
export const checkinSettings = (data: Pick<Data, 'preferences'>): CheckinSettings => ({
  day: 0, fast: false, partial: true, weighIn: true, fasting: true, loggingBreak: true,
  ...(data.preferences[0]?.data?.checkin as Partial<CheckinSettings> | undefined),
})

/** Due from the chosen weekday until it is done, once there is a program at least a day old. */
export function checkinDue(s: CheckinSettings, programs: Program[], today: string) {
  const since = (weekday(today) - s.day + 7) % 7
  const lastDay = addDays(today, -since)
  const first = [...programs].sort((a, b) => a.effective_date.localeCompare(b.effective_date))[0]
  const due = !!first && first.effective_date < lastDay && (s.last ?? '') < lastDay
  return { due, daysLeft: due ? 0 : 7 - since }
}

/** Days in the last two weeks with far less logged than usual (under half the median). */
export function partialDays(data: Pick<Data, 'diary_entries' | 'days' | 'day_totals'>, today: string) {
  const recent = (date: string) => date < today && date >= addDays(today, -14)
  const totals = new Map<string, number>()
  for (const e of data.diary_entries) {
    if (recent(e.date)) totals.set(e.date, (totals.get(e.date) ?? 0) + Number(e.kcal))
  }
  // A total typed by hand stands for the whole day.
  for (const d of data.day_totals) if (recent(d.date)) totals.set(d.date, Number(d.kcal))
  const sorted = [...totals.values()].sort((a, b) => a - b)
  if (sorted.length < 4) return []
  const mid = Math.floor(sorted.length / 2)
  const usual = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const marked = new Set(data.days.filter((d) => d.incomplete || d.fasting).map((d) => d.date))
  return [...totals].filter(([date, kcal]) => kcal < usual / 2 && !marked.has(date)).map(([date, kcal]) => ({ date, kcal: Math.round(kcal), usual: Math.round(usual) }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** The program the check-in offers. Nothing changes until it is accepted. */
export function proposal(data: Data, today: string) {
  const program = programOn(data.programs, today)
  const estimate = currentExpenditure(data, today)
  const kg = trendKg(data)
  if (!program || program.settings.manual || !estimate.kcal || !kg) return null
  const choices: Choices = { ...DEFAULT_CHOICES, ...(program.settings as Partial<Choices>), diet: program.diet, protein: program.protein_level }
  const goal = currentGoal(data.goals)
  const sex = data.profiles[0]?.sex ?? DEFAULT_PROFILE.sex
  const { kcal } = budget(estimate.kcal, goal ? kgPerWeek(Number(goal.percent_per_week), kg) : 0, floorKcal(choices.floor))
  const days = week(kcal, kg, choices)
  const average = (list: { kcal: number }[]) => Math.round(list.reduce((s, d) => s + Number(d.kcal), 0) / list.length)
  const { diet, protein, ...settings } = choices
  return {
    sex, expenditure: estimate.kcal, previousExpenditure: program.settings.expenditure as number | undefined,
    average: average(days), previousAverage: average(program.days),
    program: { effective_date: today, diet, protein_level: protein, settings: { ...settings, expenditure: estimate.kcal }, days },
  }
}
