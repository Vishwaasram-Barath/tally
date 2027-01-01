// Copying and moving diary entries. Neither changes any nutrient value.
import { mealFor } from './time'
import type { Entry } from './types'

/** With no time, each entry keeps its own. */
const at = (e: Entry, date: string, time?: string): Entry =>
  time ? { ...e, date, eaten_at: time, meal: mealFor(time) } : { ...e, date }

export const copyEntries = (entries: Entry[], date: string, time?: string, now = Date.now()): Entry[] =>
  entries.map((e, i) => ({ ...at(e, date, time), id: crypto.randomUUID(), created_at: new Date(now + i).toISOString() }))

export const moveEntries = (entries: Entry[], date: string, time?: string): Entry[] => entries.map((e) => at(e, date, time))
