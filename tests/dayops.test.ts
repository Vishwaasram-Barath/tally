// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { copyEntries, moveEntries } from '../src/lib/dayops'
import { sum } from '../src/lib/nutrition/macros'
import type { Entry } from '../src/lib/types'

const entry = (id: string, eaten_at: string | null, kcal: number): Entry => ({
  id, eaten_at, date: '2027-01-01', meal: 'lunch', name: id, grams: 10, source: 'food', created_at: '2027-01-01T00:00:00Z',
  kcal, protein: 1.1, carbs: 2.2, fat: 3.3, fiber: 0.4, nutrients: { iron_mg: 1 },
})
const day = [entry('a', '08:00', 100.4), entry('b', null, 200.3)]

describe('copy and move', () => {
  it('moves the time and day without changing totals or ids', () => {
    const moved = moveEntries(day, '2026-12-31', '19:00')
    expect(sum(moved)).toEqual(sum(day))
    expect(moved.map((e) => [e.id, e.date, e.eaten_at, e.meal])).toEqual([['a', '2026-12-31', '19:00', 'dinner'], ['b', '2026-12-31', '19:00', 'dinner']])
  })
  it('copies with identical totals, new ids and the same times', () => {
    const copy = copyEntries(day, '2027-01-02')
    expect(sum(copy)).toEqual(sum(day))
    expect(copy.map((e) => e.eaten_at)).toEqual(['08:00', null])
    expect(copy.map((e) => e.nutrients)).toEqual([{ iron_mg: 1 }, { iron_mg: 1 }])
    expect(new Set([...day, ...copy].map((e) => e.id)).size).toBe(4)
  })
})

describe('undo', () => {
  it('puts cleared entries back exactly', async () => {
    vi.stubGlobal('window', { addEventListener: () => {} })
    vi.stubGlobal('document', { addEventListener: () => {} })
    vi.doMock('idb-keyval', () => ({ get: async () => undefined, set: async () => {} }))
    vi.doMock('../src/lib/supabase', () => ({ supabase: null }))
    const store = await import('../src/lib/sync/store')
    store.put('diary_entries', ...day)
    const before = store.snapshot().data.diary_entries
    for (const e of before) store.remove('diary_entries', e.id)
    expect(store.snapshot().data.diary_entries).toEqual([])
    store.put('diary_entries', ...before)
    expect(store.snapshot().data.diary_entries).toEqual(before)
  })
})
