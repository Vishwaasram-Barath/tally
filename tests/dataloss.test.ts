// Ways the diary could be lost or corrupted: two tabs sending, changing account, a full device.
import { describe, expect, it, vi } from 'vitest'

const saved = new Map<string, unknown>()
const disk = { full: false }
const server = { rows: new Map<string, object>(), sent: [] as string[], offline: false, refuse: false }
vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(saved.get(k)),
  set: async (k: string, v: unknown) => { if (disk.full) throw new Error('QuotaExceededError'); saved.set(k, structuredClone(v)) },
  del: async (k: string) => void saved.delete(k),
  keys: async () => [...saved.keys()],
}))
vi.mock('../src/lib/supabase', () => {
  const answer = async (run: () => void) => {
    await new Promise((r) => setTimeout(r, 5))
    if (server.offline) return { error: { message: 'offline' }, status: 0 }
    run()
    return { error: null, status: 200 }
  }
  return {
    supabase: {
      from: (table: string) => ({
        upsert: (row: { date: string }) => server.refuse ? Promise.resolve({ error: { message: 'refused' }, status: 400 }) : answer(() => { server.sent.push(`put ${table} ${row.date}`); server.rows.set(`${table} ${row.date}`, row) }),
        delete: () => ({ eq: (_: string, key: string) => answer(() => { server.sent.push(`delete ${table} ${key}`); server.rows.delete(`${table} ${key}`) }) }),
        select: () => ({ order: () => ({ range: async () => (server.offline
          ? { data: null, error: { message: 'offline' } }
          : { data: [...server.rows].filter(([k]) => k.startsWith(`${table} `)).map(([, r]) => r), error: null }) }) }),
      }),
    },
  }
})

async function openTab(owner = 'me') {
  vi.resetModules()
  vi.stubGlobal('window', { addEventListener: () => {} })
  vi.stubGlobal('document', { addEventListener: () => {} })
  const store = await import('../src/lib/sync/store')
  vi.unstubAllGlobals()
  await store.load()
  store.setOwner(owner)
  await store.sync()
  return store
}
const fresh = () => { saved.clear(); server.rows.clear(); server.sent = []; server.offline = false; server.refuse = false; disk.full = false }
const pause = () => new Promise((r) => setTimeout(r, 60))
const weigh = (date: string) => ({ date, kg: 52 })

describe('two tabs with sync', () => {
  it('send each change once, and never bring back a row deleted on another device', async () => {
    fresh()
    const a = await openTab()
    const b = await openTab()
    a.put('weights', weigh('2027-01-01'))
    await pause()
    await a.sync()
    expect(server.sent).toEqual(['put weights 2027-01-01'])
    expect(b.snapshot().outbox).toEqual([])
    server.rows.clear() // deleted on the phone
    await b.sync()
    await pause()
    expect(server.sent).toHaveLength(1)
    expect(b.snapshot().data.weights).toEqual([])
  })
})

describe('changing account', () => {
  it('keeps what was not yet sent until that account is back', async () => {
    fresh()
    const a = await openTab('alice')
    server.offline = true
    a.put('weights', weigh('2027-01-01'))
    await pause()
    a.setOwner('bob')
    await pause()
    expect(a.snapshot().data.weights).toEqual([])
    server.offline = false
    await a.sync()
    expect(server.sent).toEqual([])
    server.offline = true
    a.setOwner('alice')
    await pause()
    expect(a.snapshot().data.weights).toHaveLength(1)
    server.offline = false
    await a.sync()
    expect(server.sent).toEqual(['put weights 2027-01-01'])
  })
})

describe('a device that cannot save', () => {
  it('says so, and stops saying so once it can', async () => {
    fresh()
    const a = await openTab()
    disk.full = true
    a.put('weights', weigh('2027-01-01'))
    await vi.waitFor(() => expect(a.snapshot().unsaved).toBe(true))
    disk.full = false
    a.put('weights', weigh('2027-01-02'))
    await vi.waitFor(() => expect(a.snapshot().unsaved).toBe(false))
  })
})

describe('photos waiting to upload', () => {
  it('are counted, so that signing out can warn about them', async () => {
    fresh()
    const { pendingPhotos } = await import('../src/lib/photos')
    saved.set('photo-upload:a.jpg', true)
    saved.set('photo:a.jpg', 'x')
    expect(await pendingPhotos()).toBe(1)
  })
})

describe('a change the server refused, with two tabs open', () => {
  it('is listed once in each, however often it is tried', async () => {
    fresh()
    const a = await openTab()
    const b = await openTab()
    server.refuse = true
    a.put('weights', weigh('2027-01-01'))
    await pause()
    await a.sync()
    await pause()
    b.retryRejected()
    await pause()
    await b.sync()
    await pause()
    expect(a.snapshot().rejected).toHaveLength(1)
    expect(b.snapshot().rejected).toHaveLength(1)
  })
})
