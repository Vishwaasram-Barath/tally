// This device's push subscription and reminder times. The server does the sending.
import { supabase } from './supabase'

const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export interface Reminders { weigh_at: string | null; log_at: string | null; checkin: boolean }
export const DEFAULT_REMINDERS: Reminders = { weigh_at: '08:00', log_at: '20:30', checkin: true }

/** Why reminders cannot be offered here, or null when they can. */
export function unavailable() {
  if (!supabase) return 'Reminders need an account. This is local-only mode.'
  if (!key) return 'Reminders have not been set up on this server yet.'
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window))
    return 'This browser cannot receive reminders. On an iPhone, add Nibbledger to the home screen and open it from there.'
  return null
}

async function subscription() {
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

/** The times saved for this device, or null when reminders are off. */
export async function readReminders(): Promise<Reminders | null> {
  const current = await subscription()
  if (!current || Notification.permission !== 'granted') return null
  const { data, error } = await supabase!.from('push_subscriptions').select('weigh_at,log_at,checkin').eq('endpoint', current.endpoint)
  if (error) throw new Error(error.message)
  return data[0] ?? null
}

export async function saveReminders(times: Reminders) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked. Allow them for Nibbledger in your phone’s settings.')
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) throw new Error('Nibbledger is still installing. Close it, open it again and retry.')
  const current = (await subscription()) ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const { endpoint, keys } = current.toJSON()
  const { error } = await supabase!.from('push_subscriptions').upsert({
    endpoint, p256dh: keys!.p256dh, auth: keys!.auth, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...times,
  })
  if (error) throw new Error(error.message)
}

/** Also used on sign out, so that the next person on this device gets no reminders meant for the last one. */
export async function stopReminders() {
  const current = await subscription().catch(() => null)
  if (!current) return
  await supabase?.from('push_subscriptions').delete().eq('endpoint', current.endpoint)
  await current.unsubscribe()
}
