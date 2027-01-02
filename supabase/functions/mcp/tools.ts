// The connector's tools. The database client is passed in, so that tests can use a fake one.
import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("The user's local calendar date, YYYY-MM-DD")
const meal = z.enum(['breakfast', 'lunch', 'dinner', 'snacks'])
const amount = z.number().min(0).max(20000)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe("The user's local clock time, HH:MM (24-hour)")
const nutrients = z.record(z.string().regex(/^[a-z0-9_]+$/), amount).optional().describe(
  'Other nutrients for the same portion, only those you actually know. Keys: fiber_g, sugars_g, added_sugars_g, saturated_g, trans_g, cholesterol_mg, sodium_mg, potassium_mg, calcium_mg, iron_mg, magnesium_mg, zinc_mg, vitamin_a_mcg, vitamin_c_mg, vitamin_d_mcg, b12_mcg, caffeine_mg, alcohol_g. Leave out unknown ones; never send 0 for unknown.')
const mealFor = (t: string) => { const h = Number(t.slice(0, 2)); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 22 ? 'dinner' : 'snacks' }
/** Fibre the caller gave is also recorded as known, so that it is not read as unknown. */
const known = (n: Record<string, number> | undefined, fiber: number | undefined) => ({ ...n, ...(fiber != null ? { fiber_g: fiber } : {}) })

const item = z.object({
  name: z.string().min(1).max(200),
  grams: z.number().positive().max(10000).optional().describe('Estimated or stated weight eaten'),
  kcal: amount.describe('Total for the portion eaten, not per 100 g'),
  protein: amount,
  carbs: amount,
  fat: amount,
  fiber: amount.optional(),
  nutrients,
})

const text = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] })
const check = <T>({ data, error }: { data: T; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message)
  return data
}

// deno-lint-ignore no-explicit-any
export function nibbledgerServer(db: any) {
  const server = new McpServer({ name: 'nibbledger', version: '0.1.0' })

  server.registerTool(
    'search_food',
    {
      description: "Search the user's saved foods (values per 100 g, or per 100 ml when basis is ml) and past diary entries. Use before estimating.",
      inputSchema: z.object({ query: z.string().min(1).max(100) }),
    },
    async ({ query }) => {
      const like = `%${query.replace(/[\\%_]/g, '\\$&')}%`
      const foods = check(await db.from('foods').select('name,brand,basis,kcal,protein,carbs,fat,fiber,serving_g,serving_label,nutrients').ilike('name', like).limit(15))
      const past = check(await db.from('diary_entries').select('name,grams,kcal,protein,carbs,fat,fiber,eaten_at,nutrients').ilike('name', like).order('created_at', { ascending: false }).limit(10))
      return text({ saved_foods_per_100g: foods, past_entries_totals: past })
    },
  )

  server.registerTool(
    'log_food',
    {
      description: 'Add foods to the diary, with the time eaten when known. For a photo or description, estimate each item separately and tell the user your assumptions.',
      inputSchema: z.object({ date, time: time.optional(), meal: meal.optional().describe('Worked out from the time when left out'), items: z.array(item).min(1).max(30) }),
    },
    async ({ date, time, meal, items }) => {
      if (!time && !meal) throw new Error('Give the time eaten, or at least the meal.')
      const rows = items.map((i) => ({
        ...i, fiber: i.fiber ?? 0, nutrients: known(i.nutrients, i.fiber), date, eaten_at: time ?? null, meal: meal ?? mealFor(time!), source: 'ai',
      }))
      return text({ logged: check(await db.from('diary_entries').insert(rows).select('id,name,kcal')) })
    },
  )

  server.registerTool(
    'get_day',
    { description: 'Diary entries with their times and nutrients, totals and calorie target for one day.', inputSchema: z.object({ date }) },
    async ({ date }) => {
      const entries = check(await db.from('diary_entries').select('id,meal,eaten_at,name,grams,kcal,protein,carbs,fat,fiber,nutrients').eq('date', date).order('created_at')) as Record<string, unknown>[]
      const totals = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat', 'fiber'].map((k) => [k, Math.round(entries.reduce((s, e) => s + Number(e[k]), 0))]))
      // Totals of the other nutrients, with how many foods have a value.
      const other: Record<string, { total: number; foods_with_data: number }> = {}
      for (const e of entries) {
        for (const [k, v] of Object.entries((e.nutrients ?? {}) as Record<string, number>)) {
          if (k.startsWith('missing_')) continue
          other[k] = { total: Math.round(((other[k]?.total ?? 0) + Number(v)) * 1000) / 1000, foods_with_data: (other[k]?.foods_with_data ?? 0) + 1 }
        }
      }
      // The newest program or typed target in force on that day; programs have one plan per weekday, Monday first.
      const typed = (check(await db.from('targets').select('date,kcal,protein,carbs,fat').lte('date', date).order('date', { ascending: false }).limit(1)) as { date: string }[])[0]
      const program = (check(await db.from('programs').select('effective_date,days').lte('effective_date', date).order('effective_date', { ascending: false }).limit(1)) as { effective_date: string; days: unknown[] }[])[0]
      const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
      const target = program && (!typed || program.effective_date >= typed.date) ? program.days[weekday] : typed ?? null
      // A total typed by hand in the app replaces the log's total for that day.
      const byHand = (check(await db.from('day_totals').select('kcal,protein,carbs,fat').eq('date', date)) as unknown[])[0]
      return text({ date, entries, totals, ...(byHand ? { typed_total_used_by_the_app: byHand } : {}), other_nutrients: other, entry_count: entries.length, target })
    },
  )

  server.registerTool(
    'edit_entry',
    {
      description: 'Change one diary entry. Get its id from get_day first.',
      inputSchema: z.object({ id: z.uuid(), changes: item.partial().extend({ meal: meal.optional(), date: date.optional(), time: time.optional() }) }),
    },
    async ({ id, changes }) => {
      const { time, nutrients, ...rest } = changes
      const update: Record<string, unknown> = { ...rest }
      if (time) Object.assign(update, { eaten_at: time, meal: rest.meal ?? mealFor(time) })
      // Added to what the entry already has.
      const given = (['protein', 'carbs', 'fat'] as const).filter((k) => rest[k] != null)
      if (nutrients || rest.fiber != null || given.length) {
        const old = check(await db.from('diary_entries').select('nutrients').eq('id', id)) as { nutrients: Record<string, number> }[]
        const merged: Record<string, number> = { ...old[0]?.nutrients, ...known(nutrients, rest.fiber) }
        // A macro that is now given is no longer missing.
        for (const k of given) delete merged[`missing_${k}`]
        update.nutrients = merged
      }
      return text({ updated: check(await db.from('diary_entries').update(update).eq('id', id).select('id,name,kcal')) })
    },
  )

  server.registerTool(
    'save_food',
    {
      description: "Save a food to the user's library, for example from a photo of its nutrition label. Values are per 100 g (or per 100 ml). Read them back to the user first. Leave out anything the label does not state.",
      inputSchema: z.object({
        name: z.string().min(1).max(200),
        brand: z.string().max(100).optional(),
        barcode: z.string().regex(/^\d{6,14}$/).optional(),
        per: z.enum(['100g', '100ml']).default('100g'),
        kcal: amount.describe('Per 100 g or ml'),
        protein: amount.optional(),
        carbs: amount.optional().describe('Total carbohydrate, fibre included'),
        fat: amount.optional(),
        fiber: amount.optional(),
        serving_g: z.number().positive().max(5000).optional().describe('Weight or volume of one serving'),
        portion_name: z.string().max(40).optional().describe('For example "pieces"'),
        portion_count: z.number().positive().max(1000).optional().describe('How many of them make one serving'),
        nutrients,
      }),
    },
    async ({ per, protein, carbs, fat, fiber, nutrients, ...food }) => {
      // The macro columns cannot be empty, so one that was not given is marked as missing.
      const missing = Object.fromEntries(Object.entries({ protein, carbs, fat }).filter(([, v]) => v == null).map(([k]) => [`missing_${k}`, 1]))
      const row = {
        ...food, source: 'custom', basis: per === '100ml' ? 'ml' : 'g', protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0, fiber: fiber ?? 0,
        nutrients: { ...known(nutrients, fiber), ...missing },
      }
      return text({ saved: check(await db.from('foods').insert(row).select('id,name,kcal')) })
    },
  )

  server.registerTool(
    'save_recipe',
    {
      description: 'Save a recipe, for example from a link or a pasted recipe. Read the page yourself and give each ingredient with the amount used in the whole recipe and its nutrition for that amount. Tell the user which values you estimated. The ingredients can be edited in the app afterwards.',
      inputSchema: z.object({
        name: z.string().min(1).max(200),
        servings: z.number().positive().max(200).default(1),
        link: z.url().max(500).optional(),
        description: z.string().max(1500).optional(),
        steps: z.array(z.string().min(1).max(1000)).max(60).optional(),
        prep_minutes: z.number().int().min(0).max(10000).optional(),
        cook_minutes: z.number().int().min(0).max(10000).optional(),
        cooked_grams: z.number().positive().max(100000).optional().describe('Weight of the finished dish, only when known'),
        ingredients: z.array(item).min(1).max(60),
      }),
    },
    async ({ ingredients, ...recipe }) => {
      const saved = check(await db.from('recipes').insert(recipe).select('id,name,servings')) as { id: string }[]
      const rows = ingredients.map((i) => ({ ...i, recipe_id: saved[0].id, fiber: i.fiber ?? 0, nutrients: known(i.nutrients, i.fiber) }))
      const added = await db.from('recipe_items').insert(rows).select('id,name,kcal')
      // A recipe without its ingredients would be wrong, so it is taken out again.
      if (added.error) await db.from('recipes').delete().eq('id', saved[0].id)
      return text({ saved: saved[0], ingredients: check(added) })
    },
  )

  server.registerTool(
    'delete_entry',
    {
      description: 'Delete one diary entry. Only when the user asks.',
      inputSchema: z.object({ id: z.uuid() }),
      annotations: { destructiveHint: true },
    },
    async ({ id }) => text({ deleted: check(await db.from('diary_entries').delete().eq('id', id).select('id,name')) }),
  )

  server.registerTool(
    'log_weight',
    { description: 'Record body weight for a day, replacing any earlier value.', inputSchema: z.object({ date, kg: z.number().min(20).max(400) }) },
    async ({ date, kg }) => text({ saved: check(await db.from('weights').upsert({ date, kg }, { onConflict: 'user_id,date' }).select('date,kg')) }),
  )

  return server
}
