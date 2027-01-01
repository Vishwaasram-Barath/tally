import type { Entry, Meal } from './types'
import { addDays, dayNumber } from './nutrition/dates'

const pad = (n: number) => String(n).padStart(2, '0')
export const hourTime = (hour: number) => `${pad(hour)}:00`
export const timeNow = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Meals are kept for the connector; the app itself goes by time. */
export const mealFor = (time: string): Meal => {
  const hour = Number(time.slice(0, 2))
  return hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : hour < 22 ? 'dinner' : 'snacks'
}

export const hourOf = (e: Entry): number | null => (e.eaten_at ? Number(e.eaten_at.slice(0, 2)) : null)

const order = (e: Entry) => `${e.eaten_at ?? ''}|${e.created_at}`
export const byTime = (a: Entry, b: Entry) => order(a).localeCompare(order(b))

/** Timeline rows: every hour in the chosen range, plus any outside hour that has an entry. */
export function timeline(entries: Entry[], first = 7, last = 23) {
  const sorted = [...entries].sort(byTime)
  const hours = new Set<number>()
  for (let h = first; h <= last; h++) hours.add(h)
  for (const e of sorted) { const h = hourOf(e); if (h != null) hours.add(h) }
  return {
    untimed: sorted.filter((e) => hourOf(e) == null),
    hours: [...hours].sort((a, b) => a - b).map((hour) => ({ hour, entries: sorted.filter((e) => hourOf(e) === hour) })),
  }
}

/** Monday of the week that holds `date`. 1 January 1970 was a Thursday. */
export const weekStart = (date: string) => addDays(date, -(((dayNumber(date) + 3) % 7 + 7) % 7))

/** Whole weeks covering a month given as YYYY-MM. */
export function monthGrid(month: string): string[] {
  const out: string[] = []
  for (let d = weekStart(`${month}-01`); d.slice(0, 7) <= month || out.length % 7; d = addDays(d, 1)) out.push(d)
  return out
}
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}
