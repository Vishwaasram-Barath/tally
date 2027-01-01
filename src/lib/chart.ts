// Grouping and summaries shared by every detail chart. A day without a value stays a gap.
import { addDays, dayNumber } from './nutrition/dates'
import { mean, type Point } from './series'
import { weekStart } from './time'

export const SPANS = { '1W': 7, '1M': 30, '3M': 91, '6M': 182, '1Y': 365, All: 0 } as const
export type Span = keyof typeof SPANS
export type Group = 'day' | 'week' | 'month'

export function spanDates(span: Span, today: string, earliest: string | undefined): string[] {
  const count = SPANS[span] || Math.max(1, dayNumber(today) - dayNumber(earliest ?? today) + 1)
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1))
}

const bucket = (date: string, group: Group) => (group === 'day' ? date : group === 'week' ? weekStart(date) : `${date.slice(0, 7)}-01`)

/** One row per bucket with the average of each series, or null where it has no value. */
export function rows(list: string[], group: Group, series: Record<string, Point[]>): ({ date: string } & Record<string, number | null | string>)[] {
  const keys = [...new Set(list.map((d) => bucket(d, group)))]
  const inRange = new Set(list)
  const by = Object.entries(series).map(([name, points]) => {
    const values = new Map<string, number[]>()
    for (const p of points) {
      if (!inRange.has(p.date)) continue
      const b = bucket(p.date, group)
      values.set(b, [...(values.get(b) ?? []), p.value])
    }
    return [name, values] as const
  })
  return keys.map((date) => Object.assign({ date }, Object.fromEntries(by.map(([name, values]) => {
    const v = mean(values.get(date) ?? [])
    return [name, v == null ? null : Math.round(v * 100) / 100]
  }))) as { date: string } & Record<string, number | null | string>)
}

/** Average of the days that have a value, and last minus first. */
export function stats(points: Point[], list: string[]) {
  const inRange = new Set(list)
  const values = points.filter((p) => inRange.has(p.date)).sort((a, b) => a.date.localeCompare(b.date)).map((p) => p.value)
  return { average: mean(values), difference: values.length ? values[values.length - 1] - values[0] : null, count: values.length }
}

/** How far each estimate may be off, judged by how much it moved over the two weeks before. */
export function flux(points: Point[]): [number, number][] {
  return points.map((p, i) => {
    const recent = points.slice(Math.max(0, i - 13), i + 1).map((x) => x.value)
    const m = mean(recent)!
    const half = Math.max(25, Math.sqrt(mean(recent.map((v) => (v - m) ** 2))!))
    return [Math.round(p.value - half), Math.round(p.value + half)]
  })
}
