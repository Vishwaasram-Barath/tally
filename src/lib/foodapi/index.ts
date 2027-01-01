import type { Food } from '../types'
import { missingMacros, offNutrients, usdaNutrients } from './map'

export type FoundFood = Omit<Food, 'id'>
const num = (v: unknown) => Math.max(0, Math.round((Number(v) || 0) * 10) / 10)

/** Open Food Facts lookup. Returns null when the product or its energy value is missing. */
export async function lookupBarcode(code: string): Promise<FoundFood | null> {
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,serving_quantity,serving_size`,
  )
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Open Food Facts returned ${res.status}`)
  const { product: p, status } = await res.json()
  return status && p ? fromOff(p, code) : null
}

interface OffProduct { product_name?: string; brands?: string; nutriments?: Record<string, number>; serving_quantity?: number; serving_size?: string }

function fromOff(p: OffProduct, code: string): FoundFood | null {
  const n = p.nutriments
  const kcal = n?.['energy-kcal_100g'] ?? (n?.energy_100g != null ? n.energy_100g / 4.184 : null)
  if (!n || kcal == null) return null
  return {
    name: p.product_name || `Product ${code}`, brand: p.brands || null, barcode: code || null, source: 'openfoodfacts',
    kcal: num(kcal), protein: num(n.proteins_100g), carbs: num(n.carbohydrates_100g), fat: num(n.fat_100g), fiber: num(n.fiber_100g),
    serving_g: Number(p.serving_quantity) > 0 ? Number(p.serving_quantity) : null, serving_label: p.serving_size || null,
    nutrients: { ...offNutrients(n), ...missingMacros({ protein: n.proteins_100g, carbs: n.carbohydrates_100g, fat: n.fat_100g }) },
  }
}

interface UsdaNutrient { nutrientId: number; value: number }

/** Open Food Facts name search. Only on a button press: they allow 10 searches a minute. */
export async function searchOff(query: string): Promise<FoundFood[]> {
  const params = new URLSearchParams({
    search_terms: query, search_simple: '1', action: 'process', json: '1', page_size: '20',
    fields: 'code,product_name,brands,nutriments,serving_quantity,serving_size',
  })
  const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`)
  if (!res.ok) throw new Error(`Open Food Facts returned ${res.status}`)
  const { products } = await res.json()
  return (products ?? []).flatMap((p: OffProduct & { code?: string }) => fromOff(p, p.code ?? '') ?? [])
}

/** USDA FoodData Central, values per 100 g. */
export async function searchUsda(query: string, apiKey: string, branded = false): Promise<FoundFood[]> {
  const params = new URLSearchParams({ api_key: apiKey, query, pageSize: '20', dataType: `Foundation,SR Legacy${branded ? ',Branded' : ''}` })
  const res = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?${params}`)
  if (!res.ok) throw new Error(res.status === 403 ? 'USDA rejected the API key.' : `USDA returned ${res.status}`)
  const { foods } = await res.json()
  return (foods ?? []).flatMap((f: { description: string; foodNutrients: UsdaNutrient[] }) => {
    const get = (...ids: number[]) => ids.map((id) => f.foodNutrients.find((n) => n.nutrientId === id)?.value).find((v) => v != null)
    const kcal = get(1008, 2047, 2048)
    if (kcal == null) return []
    return [{
      name: f.description, brand: null, barcode: null, source: 'usda', serving_g: null, serving_label: null,
      kcal: num(kcal), protein: num(get(1003)), carbs: num(get(1005)), fat: num(get(1004)), fiber: num(get(1079)),
      nutrients: { ...usdaNutrients(f.foodNutrients), ...missingMacros({ protein: get(1003), carbs: get(1005), fat: get(1004) }) },
    }]
  })
}
