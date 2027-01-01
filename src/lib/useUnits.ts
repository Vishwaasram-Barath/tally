import { DEFAULT_UNITS, formats, type Units } from './format'
import { usePref } from './prefs'

export function useUnits() {
  const [units, setUnits] = usePref<Partial<Units>>('units', DEFAULT_UNITS)
  const all = { ...DEFAULT_UNITS, ...units }
  return { ...formats(all), setUnits: (change: Partial<Units>) => setUnits({ ...all, ...change }) }
}
export type Formats = ReturnType<typeof formats>
