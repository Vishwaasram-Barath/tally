// What to offer before anything is typed, worked out from the food log.
import { fromEntry, fromFood, type PlateItem } from './plate'
import type { Entry, Food } from './types'

const latestByName = (entries: Entry[]) =>
  [...new Map([...entries].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((e) => [e.name, e])).values()]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

/** Last logged first. */
export const recent = (entries: Entry[]) => latestByName(entries)

/** Most logged first; only foods logged more than once. */
export function frequent(entries: Entry[]) {
  const count = new Map<string, number>()
  for (const e of entries) count.set(e.name, (count.get(e.name) ?? 0) + 1)
  return latestByName(entries).filter((e) => count.get(e.name)! > 1).sort((a, b) => count.get(b.name)! - count.get(a.name)!)
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

/** Foods logged within an hour of this time of day, most often first. */
export function picks(entries: Entry[], time: string) {
  const near = entries.filter((e) => {
    if (!e.eaten_at) return false
    const gap = Math.abs(minutes(e.eaten_at) - minutes(time))
    return Math.min(gap, 1440 - gap) <= 60
  })
  const count = new Map<string, number>()
  for (const e of near) count.set(e.name, (count.get(e.name) ?? 0) + 1)
  return latestByName(near).sort((a, b) => count.get(b.name)! - count.get(a.name)!)
}

/** A logged entry as a plate item, through its saved food when there is one so that all units work. */
export function again(e: Entry, foods: Food[]): PlateItem {
  const food = e.source === 'food' ? foods.find((f) => f.name === e.name) : undefined
  return food && e.grams ? fromFood(food, Number(e.grams), food.basis === 'ml' ? 'ml' : 'g') : fromEntry(e)
}
