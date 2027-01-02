// The sync queue against a pretend server that can refuse writes.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const saved = new Map<string, unknown>()
const server = { rows: new Map<string, Record<string, unknown>>(), refuse: false, missing: [] as string[], gate: null as Promise<void> | null }

vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(saved.get(k)),
  set: async (k: string, v: unknown) => void saved.set(k, structuredClone(v)),
}))
vi.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      upsert: async (row: { id?: string; date?: string }) => {
        await server.gate
        if (server.refuse) return { error: { message: 'no such column' }, status: 400 }
        server.rows.set(`${table}:${row.id ?? row.date ?? 'me'}`, row)
        return { error: null, status: 201 }
      },
      delete: () => ({
        eq: async (_: string, key: string) => (server.rows.delete(`${table}:${key}`), { error: null, status: 204 }),
        not: async () => (server.rows.delete(`${table}:me`), { error: null, status: 204 }),
      }),
      select: () => ({
        order: () => ({
          range: async () => server.missing.includes(table)
            ? { data: null, error: { code: 'PGRST205', message: 'no table' } }
            : { data: [...server.rows].filter(([k]) => k.startsWith(`${table}:`)).map(([, r]) => r), error: null },
        }),
      }),
    }),
  },
}))
vi.stubGlobal('window', { addEventListener: () => {} })
vi.stubGlobal('document', { addEventListener: () => {} })

async function start() {
  vi.resetModules()
  const store = await import('../src/lib/sync/store')
  await store.load()
  store.setOwner('me')
  await store.sync()
  return store
}
const weights = (s: Awaited<ReturnType<typeof start>>) => s.snapshot().data.weights.map((w) => w.kg)
const day = '2027-01-01'

beforeEach(() => { saved.clear(); server.rows.clear(); server.refuse = false; server.missing = []; server.gate = null })

describe('a write the server refuses', () => {
  it('stays on the device after the next pull, and across restarts', async () => {
    let store = await start()
    server.refuse = true
    store.put('weights', { date: day, kg: 52 })
    await store.sync()
    await store.sync()
    expect(weights(store)).toEqual([52])
    expect(store.snapshot().rejected).toHaveLength(1)
    store = await start()
    expect(weights(store)).toEqual([52])
  })

  it('is sent again after a restart once the server accepts it', async () => {
    let store = await start()
    server.refuse = true
    store.put('weights', { date: day, kg: 52 })
    await store.sync()
    server.refuse = false
    store = await start()
    expect(server.rows.get(`weights:${day}`)).toMatchObject({ kg: 52 })
    expect(store.snapshot().rejected).toHaveLength(0)
  })

  it('does not overwrite a newer value when retried', async () => {
    const store = await start()
    server.refuse = true
    store.put('weights', { date: day, kg: 52 })
    await store.sync()
    server.refuse = false
    store.put('weights', { date: day, kg: 53 })
    await store.sync()
    store.retryRejected()
    await store.sync()
    expect(weights(store)).toEqual([53])
    expect(server.rows.get(`weights:${day}`)).toMatchObject({ kg: 53 })
  })

  it('can be retried while another change is being sent, and neither is lost', async () => {
    const store = await start()
    server.refuse = true
    store.put('weights', { date: '2026-12-30', kg: 51 })
    await store.sync()
    server.refuse = false
    let open = () => {}
    server.gate = new Promise((done) => { open = done })
    store.put('weights', { date: day, kg: 52 })
    store.retryRejected()
    server.gate = null
    open()
    await store.sync()
    expect([...server.rows.keys()].sort()).toEqual(['weights:2026-12-30', `weights:${day}`])
    expect(weights(store).sort()).toEqual([51, 52])
  })

  it('can be discarded, which brings back the server value', async () => {
    const store = await start()
    store.put('weights', { date: day, kg: 50 })
    await store.sync()
    server.refuse = true
    store.put('weights', { date: day, kg: 99 })
    await store.sync()
    store.discardRejected()
    await store.sync()
    expect(weights(store)).toEqual([50])
  })
})

describe('a server without the newer tables', () => {
  it('still syncs the tables it has and keeps local rows of the others', async () => {
    server.missing = ['notes']
    const store = await start()
    store.put('notes', { date: day, body: 'hi' })
    await store.sync()
    server.rows.set(`weights:${day}`, { date: day, kg: 60 })
    await store.sync()
    expect(weights(store)).toEqual([60])
    expect(store.snapshot().data.notes).toHaveLength(1)
  })
})

/** One row for every table, with values that show in totals. */
const sample = {
  profiles: { sex: 'male', birth_year: 2000, height_cm: 170, activity: 1.4, goal_rate_kg_per_week: 0, protein_g_per_kg: 1.8, usda_api_key: null },
  foods: { id: 'f', name: 'Dal', kcal: 100, protein: 6, carbs: 15, fat: 2, fiber: 3 },
  diary_entries: { id: 'e', date: day, name: 'Dal', kcal: 250, protein: 15, carbs: 30, fat: 5, fiber: 6, eaten_at: '13:00', nutrients: { iron_mg: 2 } },
  recipes: { id: 'r', name: 'Bowl', servings: 2 },
  recipe_items: { id: 'i', recipe_id: 'r', name: 'Dal', grams: 100, kcal: 100, protein: 6, carbs: 15, fat: 2, fiber: 3 },
  weights: { date: day, kg: 52 }, days: { date: day, incomplete: false, fasting: true }, targets: { date: day, kcal: 2374, protein: 104, carbs: 311, fat: 79 },
  day_totals: { date: '2026-12-31', kcal: 1800, protein: null, carbs: null, fat: null },
  goals: { id: 'g', kind: 'gain', start_date: day, end_date: null, start_kg: 52, target_kg: 57, percent_per_week: 0.5 },
  programs: { id: 'p', effective_date: day, diet: 'balanced', protein_level: 'moderate', settings: {}, days: [] },
  notes: { date: day, body: 'note' }, body_metrics: { id: 'm', date: day, metric: 'neck_cm', value: 35 },
  photos: { id: 'h', date: day, angle: 'front', path: 'a.jpg' }, preferences: { data: { theme: 'dark' } },
  favourites: { id: 'v', food_id: 'f', recipe_id: null },
}

describe('every table', () => {
  const fill = async (store: Awaited<ReturnType<typeof start>>) => {
    const { TABLES } = store
    for (const table of TABLES) store.put(table, sample[table] as never)
    await store.sync()
    return TABLES
  }
  const counts = (store: Awaited<ReturnType<typeof start>>) => store.TABLES.map((t) => store.snapshot().data[t].length)

  it('reaches another device', async () => {
    const tables = await fill(await start())
    expect(Object.keys(sample).sort()).toEqual([...tables].sort())
    saved.clear()
    const other = await start()
    expect(counts(other)).toEqual(tables.map(() => 1))
    expect(other.snapshot().data.diary_entries[0]).toMatchObject({ eaten_at: '13:00', nutrients: { iron_mg: 2 } })
  })

  it('survives export, wipe and import with the same totals', async () => {
    let store = await start()
    await fill(store)
    const { toBackup, restoreBackup } = await import('../src/lib/backup')
    const { dayValue } = await import('../src/lib/series')
    const totals = () => [dayValue(store.snapshot().data, day, 'kcal'), dayValue(store.snapshot().data, '2026-12-31', 'kcal'), dayValue(store.snapshot().data, day, 'protein')]
    const before = totals()
    const file = toBackup()
    saved.clear(); server.rows.clear()
    store = await start()
    expect(counts(store).every((n) => n === 0)).toBe(true)
    const backup = await import('../src/lib/backup')
    expect(backup.restoreBackup(file)).toBe(Object.keys(sample).length)
    await store.sync()
    expect(totals()).toEqual(before)
    expect(before).toEqual([250, 1800, 15])
    expect(server.rows.size).toBe(Object.keys(sample).length)
    expect(() => restoreBackup('{"a":1}')).toThrow(/not a Nibbledger backup/)
  })

  it('replaces a row holding the same place, whatever its id, and refuses a damaged file whole', async () => {
    const store = await start()
    const { restoreBackup } = await import('../src/lib/backup')
    store.put('body_metrics', { id: 'here', date: day, metric: 'neck_cm', value: 36 })
    restoreBackup(JSON.stringify({ nibbledger: 1, data: { body_metrics: [sample.body_metrics] } }))
    expect(store.snapshot().data.body_metrics).toEqual([{ ...sample.body_metrics, id: 'here' }])
    expect(() => restoreBackup(JSON.stringify({ data: { weights: [{ date: day, kg: 70 }], notes: [null] } }))).toThrow(/damaged/)
    expect(store.snapshot().data.weights).toHaveLength(0)
  })
})
