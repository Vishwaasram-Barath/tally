import { NUTRIENTS, valueOf } from './nutrients'
import { addDays } from './nutrition/dates'
import type { Entry, Target } from './types'

export const RANGES = { today: 1, week: 7, month: 30, quarter: 90, year: 365 } as const
export type Range = keyof typeof RANGES
export const inRange = (entries: Entry[], range: Range, end: string) => {
  const from = addDays(end, 1 - RANGES[range])
  return entries.filter((e) => e.date >= from && e.date <= end)
}

export interface Row { key: string; label: string; unit: string; group: string }
export const ROWS: Row[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal', group: 'Energy and macros' },
  { key: 'protein', label: 'Protein', unit: 'g', group: 'Energy and macros' },
  { key: 'fat', label: 'Fat', unit: 'g', group: 'Energy and macros' },
  { key: 'carbs', label: 'Carbs', unit: 'g', group: 'Energy and macros' },
  { key: 'net_carbs', label: 'Net carbs', unit: 'g', group: 'Energy and macros' },
  ...NUTRIENTS,
]

/** Daily target for a row, or null when there is none. */
export function targetFor(key: string, target: Target | undefined): number | null {
  if (key === 'kcal' || key === 'protein' || key === 'fat' || key === 'carbs') return target ? Number(target[key]) : null
  // 14 g of fibre per 1,000 kcal, which gives 33.2 g at 2,374 kcal.
  if (key === 'fiber_g') return target ? Math.round(Number(target.kcal) * 1.4) / 100 : null
  return NUTRIENTS.find((n) => n.key === key)?.target ?? null
}

export interface Summary {
  total: number; have: number; of: number
  /** Days with anything logged; the average is over these only. */
  days: number; average: number
  /** The three foods giving most, with their totals, and what all the others give. */
  top: { name: string; amount: number }[]; other: number
}

export function summarise(entries: Entry[], key: string): Summary {
  const byName = new Map<string, number>()
  let total = 0
  let have = 0
  for (const e of entries) {
    const v = valueOf(e, key)
    if (v == null) continue
    have++
    total += v
    byName.set(e.name, (byName.get(e.name) ?? 0) + v)
  }
  const ranked = [...byName].map(([name, amount]) => ({ name, amount })).filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount)
  const days = new Set(entries.map((e) => e.date)).size
  return {
    total, have, of: entries.length, days, average: days ? total / days : 0,
    top: ranked.slice(0, 3), other: ranked.slice(3).reduce((s, x) => s + x.amount, 0),
  }
}
