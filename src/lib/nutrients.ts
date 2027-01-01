// Nutrients beyond the five macros, stored by key. A missing key means unknown, not zero.
import type { Nutrients } from './types'

const round3 = (n: number) => Math.round(n * 1000) / 1000

export const scaleNutrients = (n: Nutrients | undefined, factor: number): Nutrients =>
  Object.fromEntries(Object.entries(n ?? {}).map(([k, v]) => [k, round3(Number(v) * factor)]))

/** An entry or ingredient made bigger or smaller: every value and the weight together. */
export function rescale<T extends { kcal: number; protein: number; carbs: number; fat: number; fiber: number; grams: number | null; nutrients?: Nutrients }>(item: T, factor: number): T {
  const r = (v: number) => Math.round(Number(v) * factor * 10) / 10
  return {
    ...item, kcal: r(item.kcal), protein: r(item.protein), carbs: r(item.carbs), fat: r(item.fat), fiber: r(item.fiber),
    grams: item.grams == null ? null : r(item.grams), nutrients: scaleNutrients(item.nutrients, factor),
  }
}

/** Adds the known values; a key nobody has stays missing. */
export function sumNutrients(items: { nutrients?: Nutrients }[]): Nutrients {
  const out: Nutrients = {}
  for (const i of items) for (const [k, v] of Object.entries(i.nutrients ?? {})) out[k] = round3((out[k] ?? 0) + Number(v))
  return out
}

export interface NutrientInfo { key: string; label: string; unit: string; group: string; target: number | null }
/** Everything stored beyond energy, protein, fat and carbs. Targets are the ones in the feature plan. */
export const NUTRIENTS: NutrientInfo[] = [
  { key: 'alcohol_g', label: 'Alcohol', unit: 'g', group: 'General', target: null },
  { key: 'caffeine_mg', label: 'Caffeine', unit: 'mg', group: 'General', target: null },
  { key: 'cholesterol_mg', label: 'Cholesterol', unit: 'mg', group: 'General', target: null },
  { key: 'choline_mg', label: 'Choline', unit: 'mg', group: 'General', target: 550 },
  { key: 'water_g', label: 'Water', unit: 'g', group: 'General', target: 3700 },
  { key: 'fiber_g', label: 'Fibre', unit: 'g', group: 'Carbs', target: null },
  { key: 'sugars_g', label: 'Sugars', unit: 'g', group: 'Carbs', target: null },
  { key: 'added_sugars_g', label: 'Added sugars', unit: 'g', group: 'Carbs', target: null },
  { key: 'starch_g', label: 'Starch', unit: 'g', group: 'Carbs', target: null },
  { key: 'saturated_g', label: 'Saturated', unit: 'g', group: 'Fats', target: null },
  { key: 'trans_g', label: 'Trans', unit: 'g', group: 'Fats', target: null },
  { key: 'mono_g', label: 'Monounsaturated', unit: 'g', group: 'Fats', target: null },
  { key: 'poly_g', label: 'Polyunsaturated', unit: 'g', group: 'Fats', target: null },
  { key: 'omega3_g', label: 'Omega-3', unit: 'g', group: 'Fats', target: 1.9 },
  { key: 'ala_g', label: 'ALA', unit: 'g', group: 'Fats', target: 1.6 },
  { key: 'epa_g', label: 'EPA', unit: 'g', group: 'Fats', target: 0.1 },
  { key: 'dha_g', label: 'DHA', unit: 'g', group: 'Fats', target: 0.1 },
  { key: 'omega6_g', label: 'Omega-6', unit: 'g', group: 'Fats', target: 17 },
  { key: 'cysteine_g', label: 'Cysteine', unit: 'g', group: 'Amino acids', target: 0.4 },
  { key: 'histidine_g', label: 'Histidine', unit: 'g', group: 'Amino acids', target: 0.9 },
  { key: 'isoleucine_g', label: 'Isoleucine', unit: 'g', group: 'Amino acids', target: 1.3 },
  { key: 'leucine_g', label: 'Leucine', unit: 'g', group: 'Amino acids', target: 2.9 },
  { key: 'lysine_g', label: 'Lysine', unit: 'g', group: 'Amino acids', target: 2.7 },
  { key: 'methionine_g', label: 'Methionine', unit: 'g', group: 'Amino acids', target: 0.9 },
  { key: 'phenylalanine_g', label: 'Phenylalanine', unit: 'g', group: 'Amino acids', target: 1.3 },
  { key: 'threonine_g', label: 'Threonine', unit: 'g', group: 'Amino acids', target: 1.4 },
  { key: 'tryptophan_g', label: 'Tryptophan', unit: 'g', group: 'Amino acids', target: 0.4 },
  { key: 'tyrosine_g', label: 'Tyrosine', unit: 'g', group: 'Amino acids', target: 1 },
  { key: 'valine_g', label: 'Valine', unit: 'g', group: 'Amino acids', target: 1.6 },
  { key: 'vitamin_a_mcg', label: 'Vitamin A', unit: 'mcg', group: 'Vitamins', target: 900 },
  { key: 'b1_mg', label: 'B1 (thiamine)', unit: 'mg', group: 'Vitamins', target: 1.2 },
  { key: 'b2_mg', label: 'B2 (riboflavin)', unit: 'mg', group: 'Vitamins', target: 1.6 },
  { key: 'b3_mg', label: 'B3 (niacin)', unit: 'mg', group: 'Vitamins', target: 16 },
  { key: 'b5_mg', label: 'B5', unit: 'mg', group: 'Vitamins', target: 5 },
  { key: 'b6_mg', label: 'B6', unit: 'mg', group: 'Vitamins', target: 1.7 },
  { key: 'b12_mcg', label: 'B12', unit: 'mcg', group: 'Vitamins', target: 4 },
  { key: 'folate_mcg', label: 'Folate', unit: 'mcg', group: 'Vitamins', target: 400 },
  { key: 'vitamin_c_mg', label: 'Vitamin C', unit: 'mg', group: 'Vitamins', target: 110 },
  { key: 'vitamin_d_mcg', label: 'Vitamin D', unit: 'mcg', group: 'Vitamins', target: 15 },
  { key: 'vitamin_e_mg', label: 'Vitamin E', unit: 'mg', group: 'Vitamins', target: 15 },
  { key: 'vitamin_k_mcg', label: 'Vitamin K', unit: 'mcg', group: 'Vitamins', target: 120 },
  { key: 'calcium_mg', label: 'Calcium', unit: 'mg', group: 'Minerals', target: 1000 },
  { key: 'copper_mg', label: 'Copper', unit: 'mg', group: 'Minerals', target: 1.6 },
  { key: 'iron_mg', label: 'Iron', unit: 'mg', group: 'Minerals', target: 11 },
  { key: 'magnesium_mg', label: 'Magnesium', unit: 'mg', group: 'Minerals', target: 420 },
  { key: 'manganese_mg', label: 'Manganese', unit: 'mg', group: 'Minerals', target: 3 },
  { key: 'phosphorus_mg', label: 'Phosphorus', unit: 'mg', group: 'Minerals', target: 700 },
  { key: 'potassium_mg', label: 'Potassium', unit: 'mg', group: 'Minerals', target: 3500 },
  { key: 'selenium_mcg', label: 'Selenium', unit: 'mcg', group: 'Minerals', target: 70 },
  { key: 'sodium_mg', label: 'Sodium', unit: 'mg', group: 'Minerals', target: 2000 },
  { key: 'zinc_mg', label: 'Zinc', unit: 'mg', group: 'Minerals', target: 11 },
]

export type MacroKey = 'kcal' | 'protein' | 'fat' | 'carbs'
interface Valued { kcal: number; protein: number; fat: number; carbs: number; fiber: number; nutrients?: Nutrients }

/**
 * One food's value for a macro or nutrient, or undefined when it is unknown. Macro columns cannot be empty in
 * the database, so a macro its source did not list is marked with a `missing_` key.
 */
export function valueOf(item: Valued, key: string): number | undefined {
  if (key === 'kcal' || key === 'protein' || key === 'fat' || key === 'carbs') return item.nutrients?.[`missing_${key}`] ? undefined : Number(item[key])
  if (key === 'net_carbs') {
    const carbs = valueOf(item, 'carbs'), fiber = valueOf(item, 'fiber_g')
    return carbs == null || fiber == null ? undefined : Math.max(0, carbs - fiber)
  }
  const known = item.nutrients?.[key]
  if (known != null) return Number(known)
  // Older rows only have the fibre column, where 0 may mean either none or unknown.
  return key === 'fiber_g' && Number(item.fiber) > 0 ? Number(item.fiber) : undefined
}

export interface Total { total: number; have: number; of: number }

/** The sum of the known values, and how many of the foods have one. */
export function totalOf(items: Valued[], key: string): Total {
  const known = items.map((i) => valueOf(i, key)).filter((v): v is number => v != null)
  return { total: round3(known.reduce((s, v) => s + v, 0)), have: known.length, of: items.length }
}

/** How far a total can be trusted: exact (''), a lower bound because some foods lack the value, or unknown. */
export type Mark = '' | '≥' | '–'
export function markOf(items: Valued[], key: string): Mark {
  const { have, of } = totalOf(items, key)
  return have === of ? '' : have ? '≥' : '–'
}
export const marked = <T extends string | number>(mark: Mark, text: T): T | string => (mark === '–' ? '–' : mark ? `${mark}${text}` : text)
/** What is left of a target is at most this much when what was eaten is at least something. */
export const markedLeft = <T extends string | number>(mark: Mark, text: T) => (mark === '≥' ? `≤${text}` : marked(mark, text))

/** True when the stated energy is far from what the macros add up to. */
export function energyMismatch(f: Pick<Valued, 'kcal' | 'protein' | 'fat' | 'carbs' | 'nutrients'>): boolean {
  // Without all three macros there is nothing to compare with.
  if (f.nutrients?.missing_protein || f.nutrients?.missing_carbs || f.nutrients?.missing_fat) return false
  const fromMacros = 4 * f.protein + 4 * f.carbs + 9 * f.fat + 7 * (f.nutrients?.alcohol_g ?? 0)
  return Math.abs(fromMacros - f.kcal) > Math.max(25, f.kcal * 0.2)
}

/** Drops the "missing" mark of each macro that now has a typed value. */
export function filled(nutrients: Nutrients | undefined, typed: Partial<Record<'protein' | 'carbs' | 'fat', string>>): Nutrients {
  const out = { ...nutrients }
  for (const k of ['protein', 'carbs', 'fat'] as const) if (typed[k]?.trim()) delete out[`missing_${k}`]
  return out
}
