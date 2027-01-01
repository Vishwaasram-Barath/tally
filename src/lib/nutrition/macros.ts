import type { Macros } from '../types'

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
const KEYS = Object.keys(ZERO) as (keyof Macros)[]
const round1 = (n: number) => Math.round(n * 10) / 10

export function sum(items: Macros[]): Macros {
  const out = { ...ZERO }
  for (const i of items) for (const k of KEYS) out[k] += Number(i[k]) || 0
  for (const k of KEYS) out[k] = round1(out[k])
  return out
}

export function scale(m: Macros, factor: number): Macros {
  const out = { ...ZERO }
  for (const k of KEYS) out[k] = round1((Number(m[k]) || 0) * factor)
  return out
}
