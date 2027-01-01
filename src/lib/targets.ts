// The target in force on a day: the newest program or typed target that had started by then.
import { weekStart } from './time'
import { dayNumber } from './nutrition/dates'
import type { Program, Target } from './types'

export const weekday = (date: string) => dayNumber(date) - dayNumber(weekStart(date)) // 0 is Monday

export function programOn(programs: Program[], date: string): Program | undefined {
  return programs.filter((p) => p.effective_date <= date).sort((a, b) => b.effective_date.localeCompare(a.effective_date))[0]
}

export function targetOn(data: { programs: Program[]; targets: Target[] }, date: string): Target | undefined {
  const program = programOn(data.programs, date)
  const typed = data.targets.filter((t) => t.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (program && (!typed || program.effective_date >= typed.date)) return { date: program.effective_date, ...program.days[weekday(date)] }
  return typed
}
