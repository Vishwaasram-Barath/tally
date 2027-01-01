// Reads nutrition values out of the text recognised on a food label. The user checks them before saving.
import type { Layout } from './label'

export interface ParsedLabel { layout: Layout; per: 'serving' | '100g' | '100ml'; serving: number | null; values: Record<string, string> }

// Most specific first: each line is used by the first pattern that matches it.
const ROWS: [key: string, pattern: RegExp][] = [
  ['saturated_g', /saturat/], ['trans_g', /trans\b/], ['mono_g', /mono/], ['poly_g', /poly/], ['cholesterol_mg', /cholest/],
  ['added_sugars_g', /added\s*sugar/], ['sugars_g', /sugar/], ['fiber', /fib(re|er)/], ['protein', /protein/], ['carbs', /carbo/],
  ['fat', /\bfat\b/], ['sodium_mg', /sodium/], ['salt_g', /\bsalt\b/], ['calcium_mg', /calcium/], ['iron_mg', /\biron\b/],
  ['potassium_mg', /potassium/], ['vitamin_d_mcg', /vitamin\s*d\b/],
]

/** The first amount on a line, ignoring units in brackets and percentages. */
function amount(rest: string): string | null {
  const s = rest.replace(/\([^)\d]*\)/g, ' ').replace(/\d+(\.\d+)?\s*%/g, ' ')
  const m = /(\d+(?:\.\d+)?)/.exec(s)
  return m ? m[1] : null
}

export function parseLabel(text: string): ParsedLabel {
  const clean = text.toLowerCase()
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/\bo(?=\s?(g|mg|mcg)\b)/g, '0')
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean)
  const values: Record<string, string> = {}

  const per100 = /per\s*100\s*(g|ml)\b/.exec(clean)
  const servingMatch = /(?:serving size|serve size|per serv(?:ing|e))[^\n]*?(\d+(?:\.\d+)?)\s*(g|ml)\b/.exec(clean)
  const serving = servingMatch ? Number(servingMatch[1]) : null

  for (const line of lines) {
    if (/serving|serve size|per\s*100/.test(line)) continue
    const row = ROWS.find(([, p]) => p.test(line))
    if (!row) continue
    const [key, pattern] = row
    const found = pattern.exec(line)!
    const value = amount(line.slice(found.index + found[0].length))
    if (value != null && values[key] == null) values[key] = value
  }

  // Energy can be written as kcal, kJ or "Calories", often both units on one line.
  const energyLine = lines.find((l) => /energy|calories|kcal/.test(l) && /\d/.test(l) && !/calories from|\*/.test(l))
  if (energyLine) {
    const kcal = /(\d+(?:\.\d+)?)\s*k?cal\b/.exec(energyLine)?.[1]
    const kj = /(\d+(?:\.\d+)?)\s*kj\b/.exec(energyLine)?.[1]
    const plain = amount(energyLine.slice(energyLine.search(/energy|calories|kcal/)).replace(/^[a-z]+/, ''))
    const value = kcal ?? (kj ? String(Math.round((Number(kj) / 4.184) * 10) / 10) : /\bkj\b/.test(energyLine) && plain ? String(Math.round((Number(plain) / 4.184) * 10) / 10) : plain)
    if (value) values.kcal = value
  }

  const per = per100 ? (per100[1] === 'ml' ? '100ml' : '100g') : 'serving'
  const layout: Layout = /of which|\bsalt\b/.test(clean) ? 'eu' : /total fat|total carbohydrate|serving size/.test(clean) ? 'us' : 'full'
  return { layout, per, serving, values }
}
