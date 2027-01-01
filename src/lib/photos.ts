// Photo files: kept on this device, and copied to private storage when there is an account.
import { del, get, keys, set } from 'idb-keyval'
import { supabase } from './supabase'

const BUCKET = 'progress'
const local = (name: string) => `photo:${name}`
const pending = (name: string) => `photo-upload:${name}`
const unwanted = (name: string) => `photo-delete:${name}`

const userId = async () => (await supabase?.auth.getSession())?.data.session?.user.id

async function upload(name: string, blob: Blob) {
  const uid = await userId()
  if (!uid) return
  const { error } = await supabase!.storage.from(BUCKET).upload(`${uid}/${name}`, blob, { upsert: true, contentType: 'image/jpeg' })
  if (!error) await del(pending(name))
}

export async function savePhoto(name: string, blob: Blob) {
  await set(local(name), blob)
  if (!supabase) return
  await set(pending(name), true)
  await upload(name, blob).catch(() => {})
}

/** Removes the stored copy, and remembers to try again when that does not work. */
async function erase(name: string) {
  const uid = await userId()
  if (!uid) return
  const { error } = await supabase!.storage.from(BUCKET).remove([`${uid}/${name}`])
  if (!error) await del(unwanted(name))
}

/** Sends photos that could not be sent when they were taken, and removes ones deleted without a connection. */
export async function uploadPendingPhotos() {
  if (!supabase) return
  for (const k of await keys()) {
    if (typeof k === 'string' && k.startsWith('photo-delete:')) await erase(k.slice('photo-delete:'.length)).catch(() => {})
    if (typeof k !== 'string' || !k.startsWith('photo-upload:')) continue
    const name = k.slice('photo-upload:'.length)
    const blob = await get<Blob>(local(name))
    if (blob) await upload(name, blob).catch(() => {})
    else await del(k)
  }
}

export async function loadPhoto(name: string): Promise<Blob | null> {
  const here = await get<Blob>(local(name))
  if (here) return here
  const uid = await userId()
  if (!uid) return null
  const { data } = await supabase!.storage.from(BUCKET).download(`${uid}/${name}`)
  if (data) await set(local(name), data)
  return data
}

export async function deletePhoto(name: string) {
  await del(local(name))
  await del(pending(name))
  if (!supabase) return
  await set(unwanted(name), true)
  await erase(name).catch(() => {})
}

/** How many photos have not reached private storage yet. */
export const pendingPhotos = async () => (await keys()).filter((k) => typeof k === 'string' && k.startsWith('photo-upload:')).length

/** Removes the copies on this device, for sign-out. */
export async function clearLocalPhotos() {
  for (const k of await keys()) if (typeof k === 'string' && k.startsWith('photo')) await del(k)
}

/** Shrinks a camera picture so that it is quick to store and send. */
export async function shrink(file: Blob, max = 1280): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the picture.'))), 'image/jpeg', 0.85))
}
