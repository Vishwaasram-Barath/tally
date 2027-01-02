// A full copy of the data as one JSON file, and reading it back. Photo files are not part of it.
import { keyOf, put, snapshot, TABLES, type TableName } from './sync/store'

type Row = Record<string, unknown>
/** Rows the database allows only one of, whatever their id. */
const ONE_PER: Partial<Record<TableName, (r: Row) => string>> = {
  body_metrics: (r) => `${r.date}|${r.metric}`,
  photos: (r) => `${r.date}|${r.angle}`,
  favourites: (r) => `${r.food_id ?? ''}|${r.recipe_id ?? ''}`,
}

/** A restored row takes the id of the row already holding its place, so that it replaces it. */
function place(table: TableName, rows: Row[]): Row[] {
  const same = ONE_PER[table]
  if (!same) return rows
  const here = new Map((snapshot().data[table] as unknown as Row[]).map((r) => [same(r), r.id]))
  return rows.map((r) => (here.has(same(r)) ? { ...r, id: here.get(same(r)) } : r))
}

export const toBackup = () => JSON.stringify({ nibbledger: 1, data: snapshot().data }, null, 2)

/** Adds or replaces every row in the file. Returns how many rows were read. */
export function restoreBackup(text: string): number {
  let file: unknown
  try { file = JSON.parse(text) } catch { throw new Error('This is not a Nibbledger backup (it is not JSON).') }
  // Files from the first version are the data object itself.
  const data = ((file as { data?: unknown })?.data ?? file) as Record<string, unknown>
  if (!data || typeof data !== 'object' || !TABLES.some((t) => Array.isArray(data[t]))) throw new Error('This is not a Nibbledger backup.')
  // Checked before anything is written, so that a damaged file changes nothing.
  for (const table of TABLES) {
    const rows = data[table]
    if (Array.isArray(rows) && !rows.every((r) => r && typeof r === 'object' && keyOf(table, r))) throw new Error(`This backup is damaged: a row in "${table}" cannot be read.`)
  }
  let count = 0
  // TABLES lists parents before children, so links are valid when they are sent to the server.
  for (const table of TABLES) {
    const rows = data[table]
    if (!Array.isArray(rows) || !rows.length) continue
    put(table, ...(place(table, rows as Row[]) as never[]))
    count += rows.length
  }
  return count
}
