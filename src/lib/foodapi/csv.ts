import type { FoundFood } from '.'
import { csvNutrients, missingMacros } from './map'

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row) }
  return rows
}

// Header spellings accepted for each field. All nutrient values must be per 100 g.
const ALIASES = {
  name: ['name', 'food_name', 'food', 'description'],
  kcal: ['kcal', 'energy_kcal', 'calories'],
  protein: ['protein', 'protein_g'],
  carbs: ['carbs', 'carbs_g', 'carb_g', 'carbohydrate', 'carbohydrate_g', 'carbohydrates', 'carbohydrates_g'],
  fat: ['fat', 'fat_g'],
  fiber: ['fiber', 'fibre', 'fibre_g', 'fiber_g'],
}

/** "Energy (kcal)", "energy_kcal" and "Energy kcal" are all the same column. */
const normal = (h: string) => h.toLowerCase().replace(/[µμ]/g, 'u').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

export function foodsFromCsv(text: string): FoundFood[] {
  const [head = [], ...rows] = parseCsv(text)
  const headers = head.map(normal)
  const col = (field: keyof typeof ALIASES) => headers.findIndex((h) => ALIASES[field].includes(h))
  if (col('name') < 0 || col('kcal') < 0) throw new Error(`The file needs a name column (name or food_name) and a calorie column (kcal or energy_kcal). Its columns are: ${head.join(', ').slice(0, 300) || 'none'}. An Excel file must first be saved as CSV.`)
  return rows.flatMap((r) => {
    const name = r[col('name')]?.trim()
    const raw = r[col('kcal')]?.trim()
    if (!name || !raw || !Number.isFinite(Number(raw))) return []
    const val = (f: keyof typeof ALIASES) => Math.max(0, Math.round((Number(r[col(f)]) || 0) * 10) / 10)
    const cell = (h: string) => (headers.includes(h) ? r[headers.indexOf(h)] : undefined)
    // INDB gives the energy of its usual serving, from which that serving's weight follows.
    const unit = cell('servings_unit')?.trim() || null
    const unitKcal = Number(cell('unit_serving_energy_kcal'))
    const serving = unit && unitKcal > 0 && Number(raw) > 0 ? Math.round((unitKcal / Number(raw)) * 1000) / 10 : null
    const source = headers.includes('food_code') ? 'indb' : 'import'
    const listed = (f: keyof typeof ALIASES) => r[col(f)]?.trim()
    return [{
      name, brand: null, barcode: null, source, serving_g: serving, serving_label: null,
      portion_name: serving ? unit : null, portion_count: serving ? 1 : null,
      nutrients: { ...csvNutrients(cell), ...missingMacros({ protein: listed('protein'), carbs: listed('carbs'), fat: listed('fat') }) },
      kcal: val('kcal'), protein: val('protein'), carbs: val('carbs'), fat: val('fat'), fiber: val('fiber'),
    }]
  })
}
