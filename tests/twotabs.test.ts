// Two copies of the app open on one device, sharing its storage.
import { describe, expect, it, vi } from 'vitest'

const saved = new Map<string, unknown>()
vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(saved.get(k)),
  set: async (k: string, v: unknown) => void saved.set(k, structuredClone(v)),
}))
vi.mock('../src/lib/supabase', () => ({ supabase: null }))

async function openTab() {
  vi.resetModules()
  vi.stubGlobal('window', { addEventListener: () => {} })
  vi.stubGlobal('document', { addEventListener: () => {} })
  const store = await import('../src/lib/sync/store')
  vi.unstubAllGlobals()
  await store.load()
  return store
}
const stored = () => saved.get('tally-state') as { data: { weights: { date: string }[] } }

describe('two tabs', () => {
  it('keep what the other one saved, and show it', async () => {
    const a = await openTab()
    const b = await openTab()
    a.put('weights', { date: '2027-01-01', kg: 52 })
    await vi.waitFor(() => expect(b.snapshot().data.weights).toHaveLength(1))
    b.put('weights', { date: '2026-12-31', kg: 51 })
    await vi.waitFor(() => expect(a.snapshot().data.weights).toHaveLength(2))
    expect(stored().data.weights.map((w) => w.date).sort()).toEqual(['2026-12-31', '2027-01-01'])
    a.remove('weights', '2026-12-31')
    await vi.waitFor(() => expect(b.snapshot().data.weights).toHaveLength(1))
    b.put('weights', { date: '2026-12-30', kg: 50 })
    expect(stored().data.weights.map((w) => w.date).sort()).toEqual(['2026-12-30', '2027-01-01'])
  })
  it('do not write data back after the other one signed out', async () => {
    const a = await openTab()
    const b = await openTab()
    a.clearLocal()
    await vi.waitFor(() => expect(b.snapshot().data.weights).toHaveLength(0))
  })
})
