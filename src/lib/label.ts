import { missingMacros } from './foodapi/map'
// Turns what is printed on a pack into the values stored per 100 g or 100 ml.
import type { Food, Nutrients } from './types'

export type Layout = 'us' | 'eu' | 'full'
export interface LabelInput {
  layout: Layout
  /** What the typed values refer to. */
  per: 'serving' | '100'
  basis: 'g' | 'ml'
  /** Weight or volume of one serving. */
  serving: number | null
  portionName: string
  portionCount: number | null
  energyUnit: 'kcal' | 'kJ'
  /** Typed values by key: kcal, protein, carbs, fat, fiber, salt_g and any nutrient key. Blank ones are unknown. */
  values: Record<string, number | undefined>
}

const round2 = (n: number) => Math.round(n * 100) / 100
export const KJ_PER_KCAL = 4.184

export type LabelFood = Pick<Food, 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'serving_g' | 'basis' | 'portion_name' | 'portion_count'> & { nutrients: Nutrients }

export function fromLabel(input: LabelInput): LabelFood {
  if (input.per === 'serving' && !(Number(input.serving) > 0)) throw new Error('Enter how much one serving weighs, so the values can be worked out per 100.')
  const factor = input.per === 'serving' ? 100 / input.serving! : 1
  const { kcal = 0, protein = 0, carbs = 0, fat = 0, fiber, salt_g, ...rest } = input.values
  const missing = missingMacros({ protein: input.values.protein, carbs: input.values.carbs, fat: input.values.fat })
  const known = Object.entries(rest).filter((e): e is [string, number] => e[1] != null)
  const nutrients: Nutrients = { ...Object.fromEntries(known.map(([k, v]) => [k, round2(v * factor)])), ...missing }
  if (fiber != null) nutrients.fiber_g = round2(fiber * factor)
  if (salt_g != null && nutrients.sodium_mg == null) nutrients.sodium_mg = round2(salt_g * 400 * factor)
  return {
    kcal: round2((input.energyUnit === 'kJ' ? kcal / KJ_PER_KCAL : kcal) * factor),
    protein: round2(protein * factor),
    // Labels outside the US list carbohydrate without fibre; Nibbledger stores the total, as USDA and INDB do.
    carbs: round2((carbs + (input.layout === 'eu' ? fiber ?? 0 : 0)) * factor),
    fat: round2(fat * factor),
    fiber: round2((fiber ?? 0) * factor),
    serving_g: input.serving || null,
    basis: input.basis,
    portion_name: input.portionName.trim() || null,
    portion_count: input.portionCount || null,
    nutrients,
  }
}

export const macroKcal = (protein: number, carbs: number, fat: number, alcohol: number) => 4 * protein + 4 * carbs + 9 * fat + 7 * alcohol
