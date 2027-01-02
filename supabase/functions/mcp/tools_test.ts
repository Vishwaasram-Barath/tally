// Calls every connector tool the way Claude does, over MCP, against a database held in memory.
import { createMcpHandler } from '@modelcontextprotocol/server'
import { nibbledgerServer } from './tools.ts'

type Row = Record<string, unknown>

function fakeDb(failing: string[] = []) {
  const tables: Record<string, Row[]> = {}
  const from = (table: string) => {
    const rows = (tables[table] ??= [])
    const filters: ((r: Row) => boolean)[] = []
    let action: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
    let input: Row[] = []
    let sort: [string, boolean] | null = null
    let count = Infinity
    const run = () => {
      if (action !== 'select' && failing.includes(`${action} ${table}`)) return { data: null, error: { message: `${table} refused` } }
      const hit = () => rows.filter((r) => filters.every((f) => f(r)))
      if (action === 'insert' || action === 'upsert') {
        const added = input.map((r, i) => ({ id: crypto.randomUUID(), created_at: new Date(Date.now() + rows.length + i).toISOString(), ...r }))
        if (action === 'upsert') for (const a of added) { const i = rows.findIndex((r) => r.date === (a as Row).date); if (i >= 0) rows.splice(i, 1) }
        rows.push(...added)
        return { data: added, error: null }
      }
      const found = hit()
      if (action === 'update') found.forEach((r) => Object.assign(r, input[0]))
      if (action === 'delete') for (const r of found) rows.splice(rows.indexOf(r), 1)
      if (sort) found.sort((a, b) => String(a[sort![0]]).localeCompare(String(b[sort![0]])) * (sort![1] ? 1 : -1))
      return { data: found.slice(0, count).map((r) => ({ ...r })), error: null }
    }
    const query = {
      select: () => query,
      insert: (v: Row | Row[]) => { action = 'insert'; input = [v].flat(); return query },
      upsert: (v: Row) => { action = 'upsert'; input = [v]; return query },
      update: (v: Row) => { action = 'update'; input = [v]; return query },
      delete: () => { action = 'delete'; return query },
      eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return query },
      lte: (k: string, v: string) => { filters.push((r) => String(r[k]) <= v); return query },
      ilike: (k: string, v: string) => { const q = v.slice(1, -1).replace(/\\(.)/g, '$1').toLowerCase(); filters.push((r) => String(r[k]).toLowerCase().includes(q)); return query },
      order: (k: string, o?: { ascending?: boolean }) => { sort = [k, o?.ascending ?? true]; return query },
      limit: (n: number) => { count = n; return query },
      then: (done: (v: unknown) => unknown) => done(run()),
    }
    return query
  }
  return { tables, from }
}

async function call(db: ReturnType<typeof fakeDb>, method: string, params: unknown) {
  const handler = createMcpHandler(() => nibbledgerServer(db))
  const response = await handler.fetch(new Request('http://localhost/mcp', {
    method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }))
  const body = await response.text()
  const message = JSON.parse(body.startsWith('{') ? body : body.split('\n').find((l) => l.startsWith('data:'))!.slice(5))
  if (message.error) return { failed: true, value: message.error.message }
  const result = message.result
  if (!result.content) return { failed: false, value: result }
  const text = result.content[0].text
  return { failed: !!result.isError, value: result.isError ? text : JSON.parse(text) }
}
const tool = (db: ReturnType<typeof fakeDb>, name: string, args: unknown) => call(db, 'tools/call', { name, arguments: args })
function equal(actual: unknown, expected: unknown, what: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`)
}
const food = { name: 'Test dal', kcal: 320, protein: 18, carbs: 40, fat: 9 }

Deno.test('all tools are listed', async () => {
  const { value } = await call(fakeDb(), 'tools/list', {})
  equal(value.tools.map((t: { name: string }) => t.name).sort(),
    ['delete_entry', 'edit_entry', 'get_day', 'log_food', 'log_weight', 'save_food', 'save_recipe', 'search_food'], 'tool names')
})

Deno.test('log, read, edit and delete a day', async () => {
  const db = fakeDb()
  equal((await tool(db, 'log_food', { date: '2027-01-01', items: [food] })).failed, true, 'no time and no meal is refused')
  await tool(db, 'log_food', { date: '2027-01-01', time: '08:15', items: [{ ...food, nutrients: { iron_mg: 2 } }] })
  await tool(db, 'log_food', { date: '2027-01-01', meal: 'dinner', items: [{ ...food, fiber: 5 }] })
  db.tables.targets = [{ date: '2026-12-01', kcal: 2000, protein: 100, carbs: 250, fat: 60 }]
  let day = (await tool(db, 'get_day', { date: '2027-01-01' })).value
  equal(day.totals, { kcal: 640, protein: 36, carbs: 80, fat: 18, fiber: 5 }, 'totals')
  equal([day.entries[0].meal, day.entries[0].eaten_at, day.entries[1].eaten_at], ['breakfast', '08:15', null], 'meals and times')
  equal(day.other_nutrients.iron_mg, { total: 2, foods_with_data: 1 }, 'unknown nutrients are not counted as zero')
  equal(day.target.kcal, 2000, 'typed target')
  const [first, second] = day.entries
  await tool(db, 'edit_entry', { id: first.id, changes: { kcal: 400, time: '20:00', fiber: 3 } })
  equal((await tool(db, 'delete_entry', { id: second.id })).value.deleted.length, 1, 'deleted')
  db.tables.programs = [{ effective_date: '2026-12-28', days: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ kcal: 1000 * n })) }]
  db.tables.day_totals = [{ date: '2027-01-01', kcal: 1500 }]
  day = (await tool(db, 'get_day', { date: '2027-01-01' })).value
  equal([day.entry_count, day.totals.kcal, day.entries[0].meal, day.entries[0].nutrients], [1, 400, 'dinner', { iron_mg: 2, fiber_g: 3 }], 'after edit')
  equal(day.target.kcal, 5000, 'program day for a Friday')
  equal(day.typed_total_used_by_the_app.kcal, 1500, 'total typed by hand')
})

Deno.test('save and search foods, log weight', async () => {
  const db = fakeDb()
  await tool(db, 'save_food', { name: '100% oats', kcal: 380, protein: 13 })
  const row = db.tables.foods[0]
  equal([row.basis, row.carbs, row.nutrients], ['g', 0, { missing_carbs: 1, missing_fat: 1 }], 'values not given are marked missing')
  db.tables.diary_entries = [{ id: '00000000-0000-4000-8000-000000000001', nutrients: { missing_carbs: 1, missing_fat: 1 } }]
  await tool(db, 'edit_entry', { id: '00000000-0000-4000-8000-000000000001', changes: { carbs: 0 } })
  equal(db.tables.diary_entries[0].nutrients, { missing_fat: 1 }, 'a macro given later is no longer missing')
  equal((await tool(db, 'search_food', { query: '100%' })).value.saved_foods_per_100g.length, 1, 'a percent sign is searched as text')
  await tool(db, 'log_weight', { date: '2027-01-01', kg: 60 })
  await tool(db, 'log_weight', { date: '2027-01-01', kg: 61 })
  equal(db.tables.weights.map((w) => w.kg), [61], 'one weigh-in a day')
  equal((await tool(db, 'log_weight', { date: 'today', kg: 61 })).failed, true, 'a date in words is refused')
})

Deno.test('a recipe is saved with its ingredients, or not at all', async () => {
  const db = fakeDb()
  const recipe = { name: 'Dal', servings: 4, link: 'https://example.com/dal', steps: ['Boil.'], ingredients: [{ ...food, grams: 200 }] }
  await tool(db, 'save_recipe', recipe)
  equal([db.tables.recipes[0].servings, db.tables.recipe_items[0].recipe_id === db.tables.recipes[0].id], [4, true], 'saved')
  const refusing = fakeDb(['insert recipe_items'])
  equal((await tool(refusing, 'save_recipe', recipe)).failed, true, 'failure is reported')
  equal(refusing.tables.recipes.length, 0, 'no recipe is left without ingredients')
})
