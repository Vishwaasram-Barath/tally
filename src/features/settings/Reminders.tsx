import { useEffect, useState } from 'react'
import { DEFAULT_REMINDERS, readReminders, saveReminders, stopReminders, unavailable, type Reminders } from '../../lib/reminders'

export function RemindersPage() {
  const blocked = unavailable()
  const [on, setOn] = useState<Reminders | null>(null)
  const [message, setMessage] = useState(blocked ? '' : 'Loading…')

  useEffect(() => {
    if (blocked) return
    readReminders().then((r) => { setOn(r); setMessage('') }, (e: Error) => setMessage(e.message))
  }, [blocked])

  async function run(next: Reminders | null) {
    setMessage('Saving…')
    try {
      await (next ? saveReminders(next) : stopReminders())
      setOn(next)
      setMessage('')
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  if (blocked) return <p className="muted">{blocked}</p>
  const time = (field: 'weigh_at' | 'log_at', label: string, hint: string) => (
    <div className="card stack">
      <label className="row between">{label}
        <input type="checkbox" checked={!!on![field]} onChange={(e) => void run({ ...on!, [field]: e.target.checked ? DEFAULT_REMINDERS[field] : null })} />
      </label>
      {on![field] && <label>Time<input type="time" value={on![field]!} onChange={(e) => e.target.value && void run({ ...on!, [field]: e.target.value })} /></label>}
      <p className="muted small">{hint}</p>
    </div>
  )

  return (
    <div className="stack">
      {!on && <>
        <p>Get a nudge on this device to weigh in, to log your food and to do the weekly check-in.</p>
        <button className="primary" onClick={() => void run(DEFAULT_REMINDERS)}>Turn on reminders</button>
      </>}
      {on && <>
        {time('weigh_at', 'Weigh-in', 'Skipped on days you have already weighed in.')}
        {time('log_at', 'Food log', 'Only when nothing has been logged that day.')}
        <div className="card stack">
          <label className="row between">Weekly check-in<input type="checkbox" checked={on.checkin} onChange={(e) => void run({ ...on, checkin: e.target.checked })} /></label>
          <p className="muted small">At 09:00 on the days it is waiting for you.</p>
        </div>
        <p className="muted small">Reminders can arrive up to 15 minutes after the time you pick.</p>
        <button onClick={() => void run(null)}>Turn off on this device</button>
      </>}
      {message && <p className="muted" role="status">{message}</p>}
    </div>
  )
}
