// How each source's nutrient names map onto Nibbledger's keys. A nutrient a source does not list stays missing.
import type { Nutrients } from '../types'

const round3 = (n: number) => Math.round(n * 1000) / 1000
const isNumber = (v: unknown): boolean => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0

/** FoodData Central nutrient ids; their units already match Nibbledger's. */
const USDA: Record<string, number[]> = {
  alcohol_g: [1018], caffeine_mg: [1057], cholesterol_mg: [1253], choline_mg: [1180], water_g: [1051], fiber_g: [1079],
  sugars_g: [2000, 1063], added_sugars_g: [1235], starch_g: [1009], saturated_g: [1258], trans_g: [1257], mono_g: [1292], poly_g: [1293],
  ala_g: [1404], epa_g: [1278], dha_g: [1272], omega6_g: [1269], cysteine_g: [1216], histidine_g: [1221], isoleucine_g: [1212],
  leucine_g: [1213], lysine_g: [1214], methionine_g: [1215], phenylalanine_g: [1217], threonine_g: [1211], tryptophan_g: [1210],
  tyrosine_g: [1218], valine_g: [1219], vitamin_a_mcg: [1106], b1_mg: [1165], b2_mg: [1166], b3_mg: [1167], b5_mg: [1170], b6_mg: [1175],
  b12_mcg: [1178], folate_mcg: [1177], vitamin_c_mg: [1162], vitamin_d_mcg: [1114], vitamin_e_mg: [1109], vitamin_k_mcg: [1185],
  calcium_mg: [1087], copper_mg: [1098], iron_mg: [1089], magnesium_mg: [1090], manganese_mg: [1101], phosphorus_mg: [1091],
  potassium_mg: [1092], selenium_mcg: [1103], sodium_mg: [1093], zinc_mg: [1095],
}

export function usdaNutrients(list: { nutrientId: number; value: number }[]): Nutrients {
  const out: Nutrients = {}
  for (const [key, ids] of Object.entries(USDA)) {
    const hit = ids.map((id) => list.find((n) => n.nutrientId === id)?.value).find(isNumber)
    if (hit != null) out[key] = round3(Number(hit))
  }
  return out
}

/** Open Food Facts gives every weight in grams per 100 g, so each is converted to Nibbledger's unit. */
const OFF: Record<string, [string, number]> = {
  fiber_g: ['fiber', 1], sugars_g: ['sugars', 1], added_sugars_g: ['added-sugars', 1], starch_g: ['starch', 1],
  saturated_g: ['saturated-fat', 1], trans_g: ['trans-fat', 1], mono_g: ['monounsaturated-fat', 1], poly_g: ['polyunsaturated-fat', 1],
  omega3_g: ['omega-3-fat', 1], omega6_g: ['omega-6-fat', 1], cholesterol_mg: ['cholesterol', 1e3], sodium_mg: ['sodium', 1e3],
  calcium_mg: ['calcium', 1e3], iron_mg: ['iron', 1e3], potassium_mg: ['potassium', 1e3], magnesium_mg: ['magnesium', 1e3], zinc_mg: ['zinc', 1e3],
  vitamin_a_mcg: ['vitamin-a', 1e6], vitamin_c_mg: ['vitamin-c', 1e3], vitamin_d_mcg: ['vitamin-d', 1e6], b12_mcg: ['vitamin-b12', 1e6],
  caffeine_mg: ['caffeine', 1e3],
}

export function offNutrients(n: Record<string, unknown>): Nutrients {
  const out: Nutrients = {}
  for (const [key, [name, factor]] of Object.entries(OFF)) {
    const v = n[`${name}_100g`]
    if (isNumber(v)) out[key] = round3(Number(v) * factor)
  }
  return out
}

/** INDB column names (and close spellings), each with what to multiply by. Several columns for one key are added. */
const CSV: Record<string, [string, number][]> = {
  fiber_g: [['fibre_g', 1], ['fiber_g', 1], ['fiber', 1], ['fibre', 1]], sugars_g: [['sugar_g', 1], ['sugars_g', 1]], added_sugars_g: [['freesugar_g', 1]],
  saturated_g: [['sfa_mg', 0.001]], mono_g: [['mufa_mg', 0.001]], poly_g: [['pufa_mg', 0.001]], cholesterol_mg: [['cholesterol_mg', 1]],
  calcium_mg: [['calcium_mg', 1]], phosphorus_mg: [['phosphorus_mg', 1]], magnesium_mg: [['magnesium_mg', 1]], sodium_mg: [['sodium_mg', 1]],
  potassium_mg: [['potassium_mg', 1]], iron_mg: [['iron_mg', 1]], copper_mg: [['copper_mg', 1]], selenium_mcg: [['selenium_ug', 1]],
  manganese_mg: [['manganese_mg', 1]], zinc_mg: [['zinc_mg', 1]], vitamin_a_mcg: [['vita_ug', 1]], vitamin_e_mg: [['vite_mg', 1]],
  vitamin_d_mcg: [['vitd2_ug', 1], ['vitd3_ug', 1]], vitamin_k_mcg: [['vitk1_ug', 1], ['vitk2_ug', 1]], folate_mcg: [['folate_ug', 1]],
  b1_mg: [['vitb1_mg', 1]], b2_mg: [['vitb2_mg', 1]], b3_mg: [['vitb3_mg', 1]], b5_mg: [['vitb5_mg', 1]], b6_mg: [['vitb6_mg', 1]],
  b12_mcg: [['vitb12_ug', 1]], vitamin_c_mg: [['vitc_mg', 1]],
}

export function csvNutrients(cell: (header: string) => string | undefined): Nutrients {
  const out: Nutrients = {}
  for (const [key, columns] of Object.entries(CSV)) {
    for (const [header, factor] of columns) {
      const raw = cell(header)?.trim()
      if (raw && isNumber(raw)) out[key] = round3((out[key] ?? 0) + Number(raw) * factor)
      // Alternative spellings of one column must not be counted twice.
      if (key === 'fiber_g' && out[key] != null) break
    }
  }
  return out
}

/** Marks for the macros a source did not list. */
export const missingMacros = (values: { protein: unknown; carbs: unknown; fat: unknown }): Nutrients =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => !isNumber(v)).map(([k]) => [`missing_${k}`, 1]))
