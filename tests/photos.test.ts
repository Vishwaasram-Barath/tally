// Photo files against a pretend private storage that can be unreachable.
import { describe, expect, it, vi } from 'vitest'

const saved = new Map<string, unknown>()
const server = { files: new Set<string>(), offline: false }

vi.mock('idb-keyval', () => ({
  get: async (k: string) => saved.get(k),
  set: async (k: string, v: unknown) => void saved.set(k, v),
  del: async (k: string) => void saved.delete(k),
  keys: async () => [...saved.keys()],
}))
vi.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) },
    storage: {
      from: () => ({
        upload: async (path: string) => (server.offline ? { error: new Error('offline') } : (server.files.add(path), { error: null })),
        remove: async (paths: string[]) => (server.offline ? { error: new Error('offline') } : (paths.forEach((p) => server.files.delete(p)), { error: null })),
      }),
    },
  },
}))

describe('a photo deleted without a connection', () => {
  it('is removed from storage later, not left behind', async () => {
    const { savePhoto, deletePhoto, uploadPendingPhotos } = await import('../src/lib/photos')
    await savePhoto('a.jpg', new Blob(['x']))
    expect([...server.files]).toEqual(['me/a.jpg'])
    server.offline = true
    await deletePhoto('a.jpg')
    expect([...server.files]).toEqual(['me/a.jpg'])
    server.offline = false
    await uploadPendingPhotos()
    expect([...server.files]).toEqual([])
    expect([...saved.keys()]).toEqual([])
  })
})
