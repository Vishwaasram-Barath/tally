// Settings that travel with the account, kept in the single preferences row.
import { put, snapshot, useStore } from './sync/store'

export interface LogSettings {
  overages: boolean; firstHour: number; lastHour: number; alignRight: boolean; addButtons: boolean
  timestamps: boolean; hourlyTotals: boolean; weekBanner: boolean; scrollToNow: boolean; foodDetails: boolean; emptyHours: boolean
}
export const LOG_DEFAULTS: LogSettings = {
  overages: true, firstHour: 7, lastHour: 23, alignRight: false, addButtons: true,
  timestamps: true, hourlyTotals: true, weekBanner: true, scrollToNow: false, foodDetails: true, emptyHours: true,
}

export interface Prefs { log: Partial<LogSettings> }

export const readPrefs = () => (snapshot().data.preferences[0]?.data ?? {}) as Partial<Prefs> & Record<string, unknown>

export function usePref<T>(key: string, fallback: T): [T, (value: T) => void] {
  const { data } = useStore()
  const value = (data.preferences[0]?.data?.[key] ?? fallback) as T
  return [value, (next: T) => put('preferences', { data: { ...readPrefs(), [key]: next } })]
}

export function useLogSettings(): [LogSettings, (change: Partial<LogSettings>) => void] {
  const [saved, save] = usePref<Partial<LogSettings>>('log', {})
  return [{ ...LOG_DEFAULTS, ...saved }, (change) => save({ ...saved, ...change })]
}
