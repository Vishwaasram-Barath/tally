// Local-first store: the UI reads and writes this device's copy, and changes are queued for the server.
import { get, set } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { supabase } from '../supabase'
import type { Tables } from '../types'

export type TableName = keyof Tables
type Data = { [K in TableName]: Tables[K][] }
interface Op { table: TableName; key: string; row: Record<string, unknown> | null; id?: string }
/** A change the server refused. It stays on this device until it goes through or the user discards it. */
export interface Rejected { op: Op; error: string }
export interface State { data: Data; outbox: Op[]; rejected: Rejected[]; owner: string | null; syncing: boolean; ready: boolean; pulled: boolean; behind: boolean; unreachable: boolean; unsaved: boolean }

// Parents before children, so a first upload satisfies the foreign keys.
export const TABLES: TableName[] = ['profiles', 'foods', 'diary_entries', 'recipes', 'recipe_items', 'weights', 'days', 'targets',
  'day_totals', 'goals', 'programs', 'notes', 'body_metrics', 'photos', 'preferences', 'favourites']
const BY_DATE: TableName[] = ['weights', 'days', 'targets', 'day_totals', 'notes']
/** One row per user, with the user as the key. */
const SINGLE: TableName[] = ['profiles', 'preferences']
const emptyData = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data

export const keyOf = (table: TableName, row: object): string => {
  const r = row as { id?: string; date?: string }
  return SINGLE.includes(table) ? 'me' : BY_DATE.includes(table) ? r.date! : r.id!
}

let state: State = { data: emptyData(), outbox: [], rejected: [], owner: null, syncing: false, ready: false, pulled: false, behind: false, unreachable: false, unsaved: false }
const listeners = new Set<() => void>()
// Keeps its first name: data saved on devices is stored under it.
const STORAGE = 'tally-state'

function show(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function commit(next: Partial<State>) {
  show(next)
  const { data, outbox, rejected, owner } = state
  // A full or blocked device must not look as if it saved.
  void set(STORAGE, { data, outbox, rejected, owner }).then(
    () => { if (state.unsaved) show({ unsaved: false }) },
    () => show({ unsaved: true }),
  )
}

export const useStore = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => state)
export const snapshot = () => state

/** Each queued change has a name, by which other tabs learn that it has been sent. */
const named = (op: Op): Op => (op.id ? op : { ...op, id: crypto.randomUUID() })

export async function load() {
  const saved = await get<Partial<State>>(STORAGE)
  // Rejected changes get another try on every start: a database update may have made them valid.
  const rejected = saved?.rejected ?? []
  commit({
    owner: saved?.owner ?? null, data: { ...emptyData(), ...saved?.data },
    outbox: [...rejected.map((r) => r.op), ...(saved?.outbox ?? [])].map(named), rejected: [], ready: true,
  })
}

function apply(data: Data, op: Op): Data {
  const rows = (data[op.table] as object[]).filter((r) => keyOf(op.table, r) !== op.key)
  if (op.row) rows.push(op.row)
  return { ...data, [op.table]: rows }
}

const sameRow = (a: Op, b: Op) => a.table === b.table && a.key === b.key

function changed(ops: Op[]): Partial<State> {
  // A newer change to the same row replaces a rejected one.
  const rejected = state.rejected.filter((r) => !ops.some((op) => sameRow(op, r.op)))
  return { data: ops.reduce(apply, state.data), outbox: supabase ? [...state.outbox, ...ops] : [], rejected }
}

// Each open tab has its own copy and saves all of it, so each must hear what the others change and send.
type Message =
  | { owner: null }
  | { owner: string | null; ops: Op[] }
  | { owner: string | null; sent: string; refused?: Rejected }
  | { owner: string | null; dropped: true }
const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('nibbledger')
const tell = (m: Message) => tabs?.postMessage(m)
tabs?.addEventListener('message', ({ data: m }: MessageEvent<Message>) => {
  if (!('ops' in m) && !('sent' in m) && !('dropped' in m)) return show(cleared())
  if (m.owner !== state.owner) return
  if ('ops' in m) show(changed(m.ops))
  else if ('sent' in m) {
    const others = state.rejected.filter((r) => r.op.id !== m.sent && !(m.refused && sameRow(r.op, m.refused.op)))
    show({ outbox: state.outbox.filter((o) => o.id !== m.sent), rejected: m.refused ? [...others, m.refused] : others })
  } else show(withoutRejected())
  // A read already under way here may have started before this, so read once more.
  if (running) again = true
})

function write(ops: Op[]) {
  const queued = ops.map(named)
  commit(changed(queued))
  tell({ owner: state.owner, ops: queued })
  void sync()
}

export function put<T extends TableName>(table: T, ...rows: Tables[T][]) {
  const stamp = table === 'foods' || table === 'recipes' ? { created_at: new Date().toISOString() } : {}
  write(rows.map((row) => ({ table, key: keyOf(table, row), row: { ...stamp, ...row } as unknown as Record<string, unknown> })))
}

export function remove(table: TableName, key: string) {
  const ops: Op[] = [{ table, key, row: null }]
  // The database cascades recipe items and favourites; mirror that locally.
  if (table === 'recipes' || table === 'foods') {
    for (const f of state.data.favourites) if (f.recipe_id === key || f.food_id === key) ops.unshift({ table: 'favourites', key: f.id, row: null })
  }
  if (table === 'recipes') {
    for (const i of state.data.recipe_items) if (i.recipe_id === key) ops.unshift({ table: 'recipe_items', key: i.id, row: null })
  }
  write(ops)
}

async function push(op: Op): Promise<'ok' | 'retry' | string> {
  const q = supabase!.from(op.table)
  const byDate = BY_DATE.includes(op.table)
  const single = SINGLE.includes(op.table)
  const onConflict = single ? 'user_id' : byDate ? 'user_id,date' : op.table === 'body_metrics' ? 'user_id,date,metric' : op.table === 'photos' ? 'user_id,date,angle' : 'id'
  const { error, status } = op.row ? await q.upsert(op.row, { onConflict })
    : single ? await q.delete().not('user_id', 'is', null) : await q.delete().eq(byDate ? 'date' : 'id', op.key)
  if (!error) return 'ok'
  // Network, auth and server errors clear up by themselves; anything else would block the queue forever.
  if (status === 0 || status === 401 || status === 408 || status === 429 || status >= 500) return 'retry'
  return `${op.table}: ${error.message}`
}

/** Returns null when the server does not have this table yet, so this device's copy is kept. */
async function pullTable(table: TableName) {
  const rows: Record<string, unknown>[] = []
  const order = SINGLE.includes(table) ? 'user_id' : BY_DATE.includes(table) ? 'date' : 'id'
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from(table).select('*').order(order).range(from, from + 999)
    if (error?.code === 'PGRST205' || error?.code === '42P01') return null
    if (error) throw error
    rows.push(...data.map(({ user_id: _, ...r }) => r))
    if (data.length < 1000) return rows
  }
}

let running: Promise<void> | null = null
let again = false

export function sync(): Promise<void> {
  if (!supabase || !state.ready || !state.owner) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  // One tab at a time, so that an older change cannot reach the server after a newer one.
  const alone = (run: () => Promise<void>): Promise<void> => (globalThis.navigator?.locks ? navigator.locks.request('nibbledger-sync', run).then(() => {}) : run())
  running = alone(async () => {
    commit({ syncing: true })
    const owner = state.owner
    // Lets news of what another tab has just sent arrive first.
    await new Promise((r) => setTimeout(r))
    try {
      if (state.owner !== owner) return
      do {
        again = false
        while (state.outbox.length) {
          const op = state.outbox[0]
          const result = await push(op)
          if (state.owner !== owner) return
          if (result === 'retry') return commit({ unreachable: true })
          // By identity: a retry may have put other changes in front while this one was being sent.
          const rest = state.outbox.filter((o) => o !== op)
          // Not kept if a newer change to the same row is still queued.
          const keep = result !== 'ok' && !rest.some((o) => sameRow(o, op))
          commit({ outbox: rest, rejected: keep ? [...state.rejected.filter((r) => !sameRow(r.op, op)), { op, error: result }] : state.rejected })
          if (op.id) tell({ owner, sent: op.id, refused: keep ? { op, error: result } : undefined })
        }
        const pulled = await Promise.all(TABLES.map(pullTable))
        if (state.owner !== owner) return
        const data = Object.fromEntries(TABLES.map((t, i) => [t, pulled[i] ?? state.data[t]])) as unknown as Data
        // Changes the server does not have yet stay visible.
        commit({
          data: [...state.rejected.map((r) => r.op), ...state.outbox].reduce(apply, data), pulled: true,
          // A missing table means the database changes for this version have not been run.
          behind: pulled.includes(null), unreachable: false,
        })
      } while (again)
    } catch (e) {
      console.warn('Sync failed, will retry', e)
      if (state.owner === owner) commit({ unreachable: true })
    } finally {
      running = null
      commit({ syncing: false })
      // The account changed while this ran: the new one still has to be read.
      if (state.owner && state.owner !== owner) void sync()
    }
  })
  return running
}

export function retryRejected() {
  commit({ outbox: [...state.rejected.map((r) => r.op), ...state.outbox], rejected: [] })
  void sync()
}

/** Gives up on the rejected changes; the next sync restores the server's version of those rows. */
const withoutRejected = (): Partial<State> => ({ data: state.rejected.map((r) => ({ ...r.op, row: null })).reduce(apply, state.data), rejected: [] })

export function discardRejected() {
  commit(withoutRejected())
  tell({ owner: state.owner, dropped: true })
  void sync()
}

const unsent = (owner: string) => `tally-unsent:${owner}`

/** Puts back the changes this account had not sent when another one took over the device. */
async function restoreUnsent(owner: string) {
  const ops = await get<Op[]>(unsent(owner))
  if (!ops?.length || state.owner !== owner) return
  write(ops)
  await set(unsent(owner), [])
}

/** Called on sign-in. Another account's data is taken off the screen; data logged before any sign-in is uploaded. */
export function setOwner(owner: string) {
  if (!state.owner) {
    const outbox = TABLES.flatMap((table) => (state.data[table] as object[]).map((row) => (
      named({ table, key: keyOf(table, row), row: row as Record<string, unknown> }))))
    commit({ owner, outbox })
  } else if (state.owner !== owner) {
    const waiting = [...state.rejected.map((r) => r.op), ...state.outbox]
    if (waiting.length) void set(unsent(state.owner), waiting).catch(() => show({ unsaved: true }))
    commit({ owner, data: emptyData(), outbox: [], rejected: [], pulled: false, behind: false })
  } else return void sync()
  void restoreUnsent(owner)
  void sync()
}

const cleared = (): Partial<State> => ({ owner: null, data: emptyData(), outbox: [], rejected: [], pulled: false, behind: false, unreachable: false })

export function clearLocal() {
  commit(cleared())
  tell({ owner: null })
}

/** True when a change was refused because the database lacks a table or column this version writes. */
export const needsDbUpdate = (s: Pick<State, 'behind' | 'rejected'>) =>
  s.behind || s.rejected.some((r) => /Could not find the|does not exist|schema cache/i.test(r.error))

window.addEventListener('online', () => void sync())
document.addEventListener('visibilitychange', () => void (document.visibilityState === 'visible' && sync()))
