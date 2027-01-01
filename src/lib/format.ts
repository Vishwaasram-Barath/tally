// Values are always stored in kg, kcal, cm and 24-hour time. These only change how they are shown and typed.
export interface Units { weight: 'kg' | 'lb'; energy: 'kcal' | 'kJ'; length: 'cm' | 'in'; height: 'cm' | 'ft'; clock: 24 | 12; distance: 'km' | 'miles' }
export const DEFAULT_UNITS: Units = { weight: 'kg', energy: 'kcal', length: 'cm', height: 'cm', clock: 24, distance: 'km' }

const LB = 2.20462262
const KJ = 4.184
const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits

export function formats(units: Units) {
  const energy = (kcal: number) => Math.round(units.energy === 'kJ' ? kcal * KJ : kcal)
  const weight = (kg: number, digits = 1) => round(units.weight === 'lb' ? kg * LB : kg, digits)
  return {
    units, energy, weight,
    eu: units.energy, wu: units.weight,
    /** A typed weight back in kg. */
    toKg: (shown: number) => (units.weight === 'lb' ? round(shown / LB, 3) : shown),
    toKcal: (shown: number) => (units.energy === 'kJ' ? round(shown / KJ, 1) : shown),
    /** A submitted field in kg or kcal. An untouched field keeps the stored value, so reading it back adds no rounding. */
    keptKg: (shown: number, stored?: number | null) => (stored != null && shown === weight(stored, 2) ? Number(stored) : units.weight === 'lb' ? round(shown / LB, 3) : shown),
    keptKcal: (shown: number, stored?: number | null) => (stored != null && shown === energy(stored) ? Number(stored) : units.energy === 'kJ' ? round(shown / KJ, 1) : shown),
    /** An amount per kg of body weight, such as protein. */
    perWeight: (grams: number) => (units.weight === 'lb' ? `${round(grams / LB, 2)} g per lb` : `${grams} g per kg`),
    time: (hhmm: string) => {
      if (units.clock === 24) return hhmm.slice(0, 5)
      const h = Number(hhmm.slice(0, 2))
      return `${h % 12 || 12}:${hhmm.slice(3, 5)} ${h < 12 ? 'am' : 'pm'}`
    },
  }
}
