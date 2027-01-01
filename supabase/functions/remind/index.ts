// Run every 15 minutes by the database's scheduler. Sends the reminders that are due and not already done.
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import { checkinIsDue, isTime, localNow } from './due.ts'

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`${name} is not set`)
  return value
}

const MESSAGES = {
  weigh: { title: 'Time to weigh in', body: 'Step on the scale and log it. Same time each day gives the best trend.' },
  log: { title: 'Nothing logged today', body: 'Add what you ate while you still remember it.' },
  checkin: { title: 'Weekly check-in is ready', body: 'See how the week went and whether your targets should change.' },
}
const CHECKIN_AT = '09:00'

Deno.serve(async (request) => {
  if (request.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('Not allowed', { status: 401 })
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))
  // The service role sees every account, so each query below names the user.
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const { data: devices, error } = await db.from('push_subscriptions').select('*')
  if (error) return new Response(error.message, { status: 500 })

  const has = async (table: string, user: string, date: string, extra: Record<string, unknown> = {}) => {
    const { data, error } = await db.from(table).select('date').match({ user_id: user, date, ...extra }).limit(1)
    if (error) throw new Error(error.message)
    return data.length > 0
  }

  let sent = 0
  for (const device of devices) {
    try {
      const { date, minutes } = localNow(device.timezone, new Date())
      const last = device.last_sent as Record<string, string>
      const due: (keyof typeof MESSAGES)[] = []
      if (isTime(device.weigh_at, minutes, last.weigh, date) && !(await has('weights', device.user_id, date))) due.push('weigh')
      if (isTime(device.log_at, minutes, last.log, date)
        && !(await has('diary_entries', device.user_id, date))
        && !(await has('day_totals', device.user_id, date))
        && !(await has('days', device.user_id, date, { fasting: true }))) due.push('log')
      if (device.checkin && isTime(CHECKIN_AT, minutes, last.checkin, date)) {
        const { data: prefs } = await db.from('preferences').select('data').eq('user_id', device.user_id).limit(1)
        const { data: first } = await db.from('programs').select('effective_date').eq('user_id', device.user_id).order('effective_date').limit(1)
        const settings = prefs?.[0]?.data?.checkin ?? {}
        if (checkinIsDue(settings.day ?? 0, settings.last, first?.[0]?.effective_date, date)) due.push('checkin')
      }
      for (const kind of due) {
        await webpush.sendNotification(
          { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
          JSON.stringify({ ...MESSAGES[kind], tag: kind }), { TTL: 3600 },
        )
        last[kind] = date
        sent++
        await db.from('push_subscriptions').update({ last_sent: last }).eq('endpoint', device.endpoint)
      }
    } catch (e) {
      // The browser has dropped this subscription; it will never work again.
      const status = (e as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', device.endpoint)
      else console.error('Reminder failed', status ?? (e as Error).message)
    }
  }
  return Response.json({ sent })
})
