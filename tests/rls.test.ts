// Runs the real migration in an in-process Postgres with a minimal stand-in for Supabase's auth schema.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { fromLabel } from '../src/lib/label'
import { planFrom, profileFrom } from '../src/lib/onboarding'
import { fromFood, fromQuick, toEntries, toValues } from '../src/lib/plate'
import { DEFAULT_CHOICES } from '../src/lib/program'

const alice = '00000000-0000-0000-0000-00000000000a'
const bob = '00000000-0000-0000-0000-00000000000b'
const db = new PGlite()

async function as(user: string) {
  await db.exec(`reset role; set request.uid = '${user}'; set role authenticated;`)
}

beforeAll(async () => {
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    insert into auth.users values ('${alice}'), ('${bob}');
    -- the parts of Supabase Storage that the photo migration touches
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (id serial primary key, bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable
      as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema storage to authenticated, anon;
    grant select, insert, update, delete on storage.objects to authenticated, anon;
    grant usage on sequence storage.objects_id_seq to authenticated, anon;
  `)
  for (const f of readdirSync('supabase/migrations')) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  await as(alice)
  await db.exec(`
    insert into diary_entries (date, meal, name, kcal) values ('2027-01-01', 'lunch', 'dal', 200);
    insert into weights (date, kg) values ('2027-01-01', 70);
    insert into recipes (id, name) values ('00000000-0000-0000-0000-0000000000c1', 'curry');
  `)
}, 60_000)

describe('row-level security', () => {
  it('keeps reminder subscriptions to their owner', async () => {
    await as(alice)
    await db.exec(`insert into push_subscriptions (endpoint, p256dh, auth, timezone, weigh_at) values ('https://push.example/a', 'k', 'a', 'Europe/London', '08:00')`)
    await as(bob)
    expect((await db.query('select * from push_subscriptions')).rows).toHaveLength(0)
    await as(alice)
    expect((await db.query('select * from push_subscriptions')).rows).toHaveLength(1)
  })

  it('lets the owner read their rows', async () => {
    await as(alice)
    expect((await db.query('select * from diary_entries')).rows).toHaveLength(1)
  })
  it('hides rows from another account and ignores their writes', async () => {
    await as(bob)
    for (const t of ['diary_entries', 'weights', 'recipes']) expect((await db.query(`select * from ${t}`)).rows).toHaveLength(0)
    expect((await db.query('update diary_entries set kcal = 1')).affectedRows).toBe(0)
    expect((await db.query('delete from weights')).affectedRows).toBe(0)
  })
  it('rejects rows written in another name or into another recipe', async () => {
    await as(bob)
    await expect(db.exec(`insert into weights (user_id, date, kg) values ('${alice}', '2027-01-02', 70)`)).rejects.toThrow()
    await expect(db.exec(`insert into recipe_items (recipe_id, name, grams, kcal) values ('00000000-0000-0000-0000-0000000000c1', 'x', 1, 1)`)).rejects.toThrow()
  })
  it('gives signed-out visitors nothing', async () => {
    await db.exec('reset role; set role anon;')
    await expect(db.query('select * from diary_entries')).rejects.toThrow()
  })
  const added: Record<string, string> = {
    day_totals: "(date, kcal) values ('2027-01-01', 100)",
    goals: "(kind, start_date, start_kg) values ('gain', '2027-01-01', 52)",
    programs: "(effective_date, diet, protein_level, days) values ('2027-01-01', 'balanced', 'moderate', '[1,2,3,4,5,6,7]')",
    notes: "(date, body) values ('2027-01-01', 'x')",
    body_metrics: "(date, metric, value) values ('2027-01-01', 'neck_cm', 35)",
    photos: "(date, angle, path) values ('2027-01-01', 'front', 'p')",
    preferences: "(data) values ('{}')",
    favourites: "(recipe_id) values ('00000000-0000-0000-0000-0000000000c1')",
  }
  it('keeps every newer table private too', async () => {
    for (const [table, values] of Object.entries(added)) {
      await as(alice)
      await db.exec(`insert into ${table} ${values}`)
      await as(bob)
      expect((await db.query(`select * from ${table}`)).rows, table).toHaveLength(0)
      expect((await db.query(`delete from ${table}`)).affectedRows, table).toBe(0)
      await db.exec('reset role; set role anon;')
      await expect(db.query(`select * from ${table}`), table).rejects.toThrow()
    }
  })
  it("refuses a favourite of another account's recipe", async () => {
    await as(bob)
    await expect(db.exec(`insert into favourites ${added.favourites}`)).rejects.toThrow()
  })
  it('accepts the rows the current app and connector write', async () => {
    await as(alice)
    await db.exec("insert into diary_entries (date, meal, name, kcal, source) values ('2027-01-02', 'dinner', 'roti', 100, 'ai')")
    const { rows } = await db.query("select nutrients, eaten_at from diary_entries where name = 'roti'")
    expect(rows[0]).toEqual({ nutrients: {}, eaten_at: null })
  })
  it('keeps progress photo files to their owner, in a private bucket', async () => {
    await db.exec('reset role')
    expect((await db.query("select public from storage.buckets where id = 'progress'")).rows).toEqual([{ public: false }])
    await as(alice)
    await db.exec(`insert into storage.objects (bucket_id, name) values ('progress', '${alice}/front.jpg')`)
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(1)
    await as(bob)
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0)
    expect((await db.query('delete from storage.objects')).affectedRows).toBe(0)
    await expect(db.exec(`insert into storage.objects (bucket_id, name) values ('progress', '${alice}/x.jpg')`)).rejects.toThrow()
    await db.exec('reset role; set role anon;')
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0)
  })
  it('accepts rows shaped by the app itself, for every table it writes', async () => {
    await db.exec(`reset role; insert into auth.users values ('00000000-0000-0000-0000-00000000000d')`)
    await as('00000000-0000-0000-0000-00000000000d')
    const id = () => crypto.randomUUID()
    const insert = async (table: string, row: object) => {
      const entries = Object.entries(row).filter(([, v]) => v !== undefined)
      const json = ['nutrients', 'settings', 'days', 'steps', 'data']
      await db.query(
        `insert into ${table} (${entries.map(([k]) => k).join(',')}) values (${entries.map((_, i) => `$${i + 1}`).join(',')})`,
        entries.map(([k, v]) => (v !== null && (json.includes(k) && typeof v === 'object') ? JSON.stringify(v) : v)),
      )
    }
    const food = {
      id: id(), name: 'Biscuit', brand: null, barcode: null, source: 'custom', serving_label: null, icon: '🍪', created_at: '2027-01-01T00:00:00Z',
      ...fromLabel({ layout: 'us', per: 'serving', basis: 'g', serving: 50, portionName: 'pieces', portionCount: 4, energyUnit: 'kcal', values: { kcal: 200, protein: 4, iron_mg: 1 } }),
    }
    const plate = [fromFood(food, 1, 'piece'), fromQuick('tea', { kcal: 40, protein: 0, carbs: 10, fat: 0, fiber: 0 })]
    const recipe = { id: id(), name: 'Bowl', servings: 1, icon: '🍲', cooked_grams: 300, prep_minutes: 5, cook_minutes: 0, link: null, description: null, steps: ['Mix'], created_at: '2027-01-01T00:00:00Z' }
    const { source: _, ...ingredient } = toValues(plate[0])
    const answers = { sex: 'male' as const, birthDate: '2000-01-01', heightCm: 170, kg: 52, goal: 'gain' as const, targetKg: 57, choices: DEFAULT_CHOICES }
    const plan = planFrom(answers, '2027-01-01')
    await insert('profiles', profileFrom(answers))
    await insert('foods', food)
    for (const e of toEntries(plate, '2027-01-01', '13:00')) await insert('diary_entries', e)
    await insert('recipes', recipe)
    await insert('recipe_items', { ...ingredient, id: id(), recipe_id: recipe.id })
    await insert('days', { date: '2027-01-01', incomplete: false, fasting: true })
    await insert('targets', { date: '2027-01-01', ...plan.program.days[0] })
    await insert('day_totals', { date: '2027-01-01', kcal: 1800, protein: null, carbs: null, fat: null })
    await insert('goals', { ...plan.goal, id: id() })
    await insert('programs', { ...plan.program, id: id() })
    await insert('notes', { date: '2027-01-01', body: 'x' })
    await insert('body_metrics', { id: id(), date: '2027-01-01', metric: 'steps', value: 8000 })
    await insert('photos', { id: id(), date: '2027-01-01', angle: 'side', path: 'a.jpg' })
    await insert('preferences', { data: { theme: 'dark' } })
    await insert('favourites', { id: id(), food_id: food.id, recipe_id: null })
    await insert('weights', { date: '2027-01-01', kg: 52 })
    expect((await db.query('select * from diary_entries')).rows).toHaveLength(2)
    // What the connector's save_food and save_recipe write.
    await insert('foods', { name: 'Oats', source: 'custom', basis: 'ml', kcal: 380, protein: 13, carbs: 0, fat: 0, fiber: 0, portion_name: 'pieces', portion_count: 4, serving_g: 40, nutrients: { missing_fat: 1 } })
    const saved = id()
    await insert('recipes', { id: saved, name: 'Dal', servings: 4, link: 'https://example.com/dal', description: 'x', steps: ['Boil.'], prep_minutes: 5, cook_minutes: 20, cooked_grams: 900 })
    await insert('recipe_items', { recipe_id: saved, name: 'Lentils', grams: 200, kcal: 700, protein: 50, carbs: 120, fat: 2, fiber: 0, nutrients: {} })
  })
})
