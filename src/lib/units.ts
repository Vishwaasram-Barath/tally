import type { Food } from './types'

/** size is how many base units (g or ml) one of this unit is. */
export interface Unit { id: string; label: string; size: number }

const MASS: Unit[] = [{ id: 'g', label: 'g', size: 1 }, { id: 'oz', label: 'oz', size: 28.3495 }, { id: 'lb', label: 'lb', size: 453.592 }]
const VOLUME: Unit[] = [{ id: 'ml', label: 'ml', size: 1 }, { id: 'cup', label: 'cup', size: 240 }, { id: 'tbsp', label: 'tbsp', size: 15 }, { id: 'tsp', label: 'tsp', size: 5 }]

/**
 * Liquids (basis ml) get volume units. Solids get weight units: turning a cup of a solid into grams needs
 * its density, which is only known when the food's own portion is a cup or spoon.
 */
export function foodUnits(food: Pick<Food, 'basis' | 'serving_g' | 'serving_label' | 'portion_name' | 'portion_count'>): Unit[] {
  const units = [...(food.basis === 'ml' ? VOLUME : MASS)]
  const serving = Number(food.serving_g) || 0
  if (!serving) return units
  units.push({ id: 'serving', label: 'serving', size: serving })
  const name = food.portion_name?.trim().toLowerCase()
  const count = Number(food.portion_count) || 0
  if (name && count) {
    const size = serving / count
    const same = units.findIndex((u) => u.id === name || u.id === name.replace(/s$/, ''))
    if (same >= 0) units[same] = { ...units[same], size }
    else units.push({ id: 'piece', label: name.replace(/s$/, ''), size })
  }
  return units
}

const FRACTIONS: Record<string, string> = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8' }

/** Reads "2", "1.5", "1/2", "1 1/2" or "1½". Returns null for anything else. */
export function parseAmount(text: string): number | null {
  const s = text.replace(/[½⅓⅔¼¾⅛]/g, (c) => ` ${FRACTIONS[c]}`).replace(',', '.').trim()
  const m = /^(?:(\d+(?:\.\d+)?)(?:\s+|$))?(?:(\d+)\s*\/\s*(\d+))?$/.exec(s) ?? /^(\d*\.?\d+)$/.exec(s)
  if (!s || !m || (m[3] !== undefined && !Number(m[3]))) return null
  const value = (m[1] ? Number(m[1]) : 0) + (m[2] ? Number(m[2]) / Number(m[3]) : 0)
  // Far beyond any real amount of food: a typing slip.
  return Number.isFinite(value) && value <= 100_000 ? value : null
}

/** The same weight expressed in another unit. */
export const convert = (amount: number, from: Unit, to: Unit) => Math.round((amount * from.size / to.size) * 1000) / 1000

interface Held { amount: number; unit: string }
/**
 * Switches unit from the amount last typed rather than from the rounded figure on screen, so that
 * going through several units and back gives exactly what was there.
 */
export function switchUnit(last: { from: Held; fromUnit: Unit; shown: Held } | null, now: Held & { units: Unit[] }, to: Unit) {
  const untouched = last && last.shown.amount === now.amount && last.shown.unit === now.unit
  const fromUnit = untouched ? last.fromUnit : now.units.find((u) => u.id === now.unit)!
  const from = untouched ? last.from : { amount: now.amount, unit: now.unit }
  return { from, fromUnit, shown: { amount: convert(from.amount, fromUnit, to), unit: to.id } }
}
