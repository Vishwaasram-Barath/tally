import { parseCsv } from './foodapi/csv'

export const MEASUREMENTS: [key: string, label: string][] = [
  ['neck_cm', 'Neck'], ['shoulders_cm', 'Shoulders'], ['bust_cm', 'Bust'], ['chest_cm', 'Chest'], ['upper_arm_cm', 'Upper arm'], ['forearm_cm', 'Forearm'],
  ['waist_cm', 'Waist'], ['abdomen_cm', 'Abdomen'], ['hips_cm', 'Hips'], ['thigh_cm', 'Thigh'], ['calf_cm', 'Calf'],
]
export const CM_PER_INCH = 2.54
export type LengthUnit = 'cm' | 'in'
/** Measurements are stored in cm whatever unit is shown. */
export const toShownLength = (cm: number, unit: LengthUnit) => Math.round((unit === 'in' ? cm / CM_PER_INCH : cm) * 10) / 10
export const fromShownLength = (v: number, unit: LengthUnit) => (unit === 'in' ? Math.round(v * CM_PER_INCH * 1000) / 1000 : v)

/** Rows of date and step count from a CSV. Dates must be YYYY-MM-DD. */
export function stepsFromCsv(text: string): { date: string; value: number }[] {
  const [head = [], ...rows] = parseCsv(text)
  const headers = head.map((h) => h.trim().toLowerCase())
  const date = headers.findIndex((h) => h === 'date' || h === 'day')
  const steps = headers.findIndex((h) => h.includes('step'))
  if (date < 0 || steps < 0) throw new Error('The file needs a date column and a steps column.')
  const byDate = new Map<string, number>()
  for (const r of rows) {
    const d = r[date]?.trim().slice(0, 10)
    const v = Number(r[steps]?.replace(/,/g, ''))
    // Several rows for one day, as some apps export, are added up.
    if (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && r[steps]?.trim() && Number.isFinite(v) && v >= 0) byDate.set(d, (byDate.get(d) ?? 0) + Math.round(v))
  }
  return [...byDate].map(([d, value]) => ({ date: d, value }))
}
