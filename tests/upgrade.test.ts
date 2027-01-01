// The new app against a real Postgres holding first-version data, before and after the database changes.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkinDue, checkinSettings } from '../src/lib/checkin'
import { currentExpenditure } from '../src/lib/expenditure'
import { firstScreen } from '../src/lib/onboarding'
import { fromFood, fromRecipe, toEntries, toValues } from '../src/lib/plate'
import { targetOn } from '../src/lib/targets'
import { timeline } from '../src/lib/time'

const me = '00000000-0000-0000-0000-00000000000a'
const saved = new Map<string, unknown>()
const server = { db: null as unknown as PGlite, writes: [] as string[], offline: false }

vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(saved.get(k)),
  set: async (k: string, v: unknown) => void saved.set(k, structuredClone(v)),
}))

/** The few calls the store makes, answered by Postgres with the errors PostgREST would give. */
vi.mock('../src/lib/supabase', () => {
  const run = async (sql: string, values: unknown[] = []) => {
    if (server.offline) return { data: null, error: { message: 'Failed to fetch' }, status: 0 }
    try {
      return { data: (await server.db.query(sql, values)).rows as Record<string, unknown>[], error: null, status: 200 }
    } catch (e) {
      const { code, message } = e as { code: string; message: string }
      const missing = code === '42P01' || code === '42703'
      return { data: null, error: { code, message }, status: missing ? 404 : 400 }
    }
  }
  const value = (v: unknown) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)
  return {
    supabase: {
      from: (table: string) => ({
        upsert: (row: Record<string, unknown>, { onConflict }: { onConflict: string }) => {
          server.writes.push(`upsert ${table}`)
          const cols = Object.keys(row)
          const target = table === 'profiles' || table === 'preferences' ? 'user_id' : onConflict
          return run(`insert into ${table} (${cols.join(',')}) values (${cols.map((_, i) => `$${i + 1}`).join(',')})
            on conflict (${target}) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(',')}`, Object.values(row).map(value))
        },
        delete: () => ({
          eq: (column: string, key: string) => (server.writes.push(`delete ${table}`), run(`delete from ${table} where ${column} = $1`, [key])),
          not: () => (server.writes.push(`delete ${table}`), run(`delete from ${table}`)),
        }),
        select: () => ({
          order: (column: string) => ({
            range: async (from: number, to: number) => {
              // Dates and times as the API sends them, which is as text.
              const result = await run(`select row_to_json(t) as row from (select * from ${table} order by ${column} limit ${to - from + 1} offset ${from}) t`)
              return { ...result, data: result.data?.map((r) => r.row as Record<string, unknown>) ?? null }
            },
          }),
        }),
      }),
    },
  }
})
/** Only while the store loads: Postgres takes a `window` to mean it is in a browser. */
async function loadStore() {
  vi.resetModules()
  vi.stubGlobal('window', { addEventListener: () => {} })
  vi.stubGlobal('document', { addEventListener: () => {} })
  const store = await import('../src/lib/sync/store')
  vi.unstubAllGlobals()
  await store.load()
  return store
}

const FIRST = '20270101000000_init.sql'
const migrations = readdirSync('supabase/migrations').sort()
const migrate = async (files: string[]) => { for (const f of files) await server.db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8')) }

/** A database as the first version left it: the init migration and a few days of use. */
async function firstVersion() {
  server.db = new PGlite()
  await server.db.exec(`
    create role authenticated; create role anon;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select '${me}'::uuid $$;
    insert into auth.users values ('${me}');
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (id serial primary key, bucket_id text, name text);
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
  `)
  await migrate([FIRST])
  await server.db.exec(`
    insert into profiles (sex, birth_year, height_cm, activity, goal_rate_kg_per_week, protein_g_per_kg) values ('male', 2000, 170, 1.4, 0.25, 2);
    insert into targets (date, kcal, protein, carbs, fat) values ('2026-12-01', 2374, 104, 311, 79);
    insert into weights (date, kg) values ('2026-12-30', 51.8), ('2026-12-31', 52);
    insert into foods (id, name, kcal, protein, carbs, fat, fiber, serving_g) values ('00000000-0000-0000-0000-0000000000f1', 'Dal', 120, 7, 16, 3, 4, 200);
    insert into diary_entries (date, meal, name, grams, kcal, protein, carbs, fat, fiber) values
      ('2026-12-31', 'breakfast', 'Oats', 50, 190, 6.5, 33, 3.5, 5), ('2026-12-31', 'dinner', 'Dal', 200, 240, 14, 32, 6, 8);
    insert into recipes (id, name, servings) values ('00000000-0000-0000-0000-0000000000c1', 'Curry', 2);
    insert into recipe_items (recipe_id, name, grams, kcal, protein, carbs, fat, fiber) values ('00000000-0000-0000-0000-0000000000c1', 'Paneer', 200, 600, 36, 12, 46, 0);
    insert into days (date, incomplete) values ('2026-12-29', true);
  `)
  server.writes = []
  server.offline = false
}

async function start() {
  const store = await loadStore()
  store.setOwner(me)
  await store.sync()
  return store
}
const count = async (table: string) => Number(((await server.db.query(`select count(*) from ${table}`)).rows[0] as { count: number }).count)
const today = '2027-01-01'

beforeEach(async () => { saved.clear(); await firstVersion() }, 60_000)

for (const [name, files] of [['before the database changes', []], ['after the database changes', migrations.filter((f) => f !== FIRST)]] as const) {
  describe(`first-version data ${name}`, () => {
    beforeEach(() => migrate([...files]))

    it('is read on a new device, with nothing written back and no setup', async () => {
      const store = await start()
      const { data, pulled, behind } = store.snapshot()
      expect(server.writes).toEqual([])
      expect([pulled, behind]).toEqual([true, !files.length])
      expect(firstScreen(data, true, pulled)).toBe('app')
      expect(data.profiles[0]).toMatchObject({ sex: 'male', height_cm: 170, goal_rate_kg_per_week: 0.25 })
      expect(targetOn(data, today)).toMatchObject({ kcal: 2374, protein: 104 })
      expect([data.weights.length, data.diary_entries.length, data.foods.length, data.recipes.length, data.recipe_items.length]).toEqual([2, 2, 1, 1, 1])
      // Entries with a meal and no time are all still shown.
      expect(timeline(data.diary_entries).untimed).toHaveLength(2)
      expect(checkinDue(checkinSettings(data), data.programs, today).due).toBe(false)
      expect(currentExpenditure(data, today).kcal).toBeGreaterThan(1500)
      expect(toValues(fromFood(data.foods[0]))).toMatchObject({ grams: 200, kcal: 240, protein: 14 })
      expect(toValues(fromRecipe(data.recipes[0], data.recipe_items))).toMatchObject({ kcal: 300, protein: 18 })
    })
  })
}

describe('backing up before the database changes', () => {
  it('saves everything the first version stored, without writing to the database', async () => {
    const store = await start()
    // Same module copy as the store just loaded.
    const { toBackup } = await import('../src/lib/backup')
    const { data } = JSON.parse(toBackup()) as { data: Record<string, unknown[]> }
    for (const table of ['profiles', 'foods', 'diary_entries', 'recipes', 'recipe_items', 'weights', 'days', 'targets']) {
      expect(data[table], table).toHaveLength(await count(table))
    }
    expect([store.snapshot().pulled, server.writes]).toEqual([true, []])
  })
})

describe('before the server has been read', () => {
  it('neither offers setup nor shows empty forms, online or not', async () => {
    server.offline = true
    const store = await start()
    const s = store.snapshot()
    expect(firstScreen(s.data, true, s.pulled)).toBe('loading')
    expect(s.unreachable).toBe(true)
    server.offline = false
    await store.sync()
    expect(firstScreen(store.snapshot().data, true, store.snapshot().pulled)).toBe('app')
  })

  it('is also the case after signing out and in again', async () => {
    const store = await start()
    store.clearLocal()
    const s = store.snapshot()
    expect(firstScreen(s.data, true, s.pulled)).toBe('loading')
    store.setOwner(me)
    await store.sync()
    expect(store.snapshot().data.weights).toHaveLength(2)
  })

  it('reads the new account when the old one was still syncing', async () => {
    const store = await loadStore()
    store.setOwner('someone-else')
    store.setOwner(me)
    await vi.waitFor(() => expect(store.snapshot().data.weights).toHaveLength(2), 5000)
    expect(store.snapshot().pulled).toBe(true)
  })

  it('leaves an old device cache usable offline', async () => {
    saved.set('tally-state', { owner: me, outbox: [], rejected: [], data: { weights: [{ date: '2026-12-31', kg: 52 }], targets: [{ date: '2026-12-01', kcal: 2374, protein: 104, carbs: 311, fat: 79 }] } })
    server.offline = true
    const store = await start()
    const s = store.snapshot()
    expect(firstScreen(s.data, true, s.pulled)).toBe('app')
    expect(s.data.goals).toEqual([])
  })
})

describe('using the new app before the database changes', () => {
  it('keeps everything, says what to do, and sends it all after the changes', async () => {
    let store = await start()
    const food = store.snapshot().data.foods[0]
    const [entry] = toEntries([fromFood(food)], today, '13:00')
    store.put('diary_entries', entry)
    store.put('weights', { date: today, kg: 52.2 })
    store.put('goals', { id: crypto.randomUUID(), kind: 'gain', start_date: today, end_date: null, start_kg: 52, target_kg: 57, percent_per_week: 0.5 })
    store.put('foods', { ...food, id: crypto.randomUUID(), name: 'New food' })
    await store.sync()
    // The weight fits the old tables; the rest waits.
    expect([await count('weights'), await count('diary_entries'), await count('foods')]).toEqual([3, 2, 1])
    expect(store.snapshot().rejected.map((r) => r.op.table).sort()).toEqual(['diary_entries', 'foods', 'goals'])
    expect(store.needsDbUpdate(store.snapshot())).toBe(true)

    // Reads still work, and what waits stays visible after another pull and a restart.
    store = await start()
    expect(store.snapshot().data.diary_entries).toHaveLength(3)
    expect(store.snapshot().data.goals).toHaveLength(1)
    expect(store.snapshot().data.foods).toHaveLength(2)

    await migrate(migrations.filter((f) => f !== FIRST))
    store = await start()
    expect([await count('diary_entries'), await count('goals'), await count('foods')]).toEqual([3, 1, 2])
    expect(store.snapshot().rejected).toEqual([])
    expect(store.needsDbUpdate(store.snapshot())).toBe(false)
    expect(store.snapshot().data.diary_entries.find((e) => e.id === entry.id)?.eaten_at).toMatch(/^13:00/)
  }, 30_000)
})
