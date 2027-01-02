import { stopReminders } from '../../lib/reminders'
import { useUnits } from '../../lib/useUnits'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { foodsFromCsv } from '../../lib/foodapi/csv'
import { supabase } from '../../lib/supabase'
import { clearLocal, discardRejected, put, retryRejected, snapshot, useStore } from '../../lib/sync/store'
import type { Profile } from '../../lib/types'
import { DEFAULT_PROFILE } from '../../lib/expenditure'
import { restoreBackup, toBackup } from '../../lib/backup'
import { clearLocalPhotos, pendingPhotos } from '../../lib/photos'
import { Num, numbers } from '../Field'
import { ChangePassword } from './ChangePassword'
import { energyMismatch } from '../../lib/nutrients'


function download(name: string, type: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function diaryCsv() {
  const cols = ['date', 'eaten_at', 'meal', 'name', 'grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'source'] as const
  // The leading quote stops spreadsheet apps from running a food name as a formula.
  const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  return [cols.join(','), ...snapshot().data.diary_entries.map((e) => cols.map((c) => cell(e[c])).join(','))].join('\n')
}

export function Account() {
  const { data, rejected, outbox } = useStore()
  const profile = { ...DEFAULT_PROFILE, ...data.profiles[0] }
  const [message, setMessage] = useState('')
  const { units } = useUnits()
  const inches = profile.height_cm ? Math.round(Number(profile.height_cm) / 2.54) : null

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const n = numbers(e.currentTarget, 'birth_year', 'height_cm', 'activity')
    // Left as typed in cm; from feet and inches it is only replaced when those were changed.
    const feet = f.get('height_ft')
    const typed = feet == null ? n.height_cm : (Number(feet) * 12 + Number(f.get('height_in'))) * 2.54
    n.height_cm = feet != null && Math.round(typed / 2.54) === inches ? Number(profile.height_cm) : Math.round(typed * 10) / 10
    // The database refuses a height outside this range.
    if (n.height_cm && (n.height_cm < 50 || n.height_cm > 260)) return setMessage('Height must be between 50 and 260 cm.')
    put('profiles', {
      ...profile, ...n, birth_year: n.birth_year || null, height_cm: n.height_cm || null,
      sex: (String(f.get('sex')) || null) as Profile['sex'], usda_api_key: String(f.get('usda_api_key')).trim() || null,
    })
    setMessage('Saved.')
  }

  async function signOut() {
    if (outbox.length + rejected.length + (await pendingPhotos()) && !confirm('Some changes or photos have not synced yet and will be lost. Sign out anyway?')) return
    await stopReminders().catch(() => {})
    await supabase!.auth.signOut()
    clearLocal()
    await clearLocalPhotos()
  }

  return (
    <>
      {message && <p className="muted">{message}</p>}
      <form className="card stack" onSubmit={save} key={JSON.stringify(profile)}>
        <h2>Profile</h2>
        <label>Sex (for the formula estimate)
          <select name="sex" defaultValue={profile.sex ?? ''}><option value="">Not set</option><option value="male">Male</option><option value="female">Female</option></select>
        </label>
        <Num label="Birth year" name="birth_year" min="1900" max="2100" step="1" defaultValue={profile.birth_year ?? ''} />
        {units.height === 'cm'
          ? <Num label="Height (cm)" name="height_cm" min="50" max="260" defaultValue={profile.height_cm ?? ''} />
          : <div className="grid">
            <Num label="Height: feet" name="height_ft" max="8" step="1" defaultValue={inches ? Math.floor(inches / 12) : ''} />
            <Num label="inches" name="height_in" max="11" step="1" defaultValue={inches ? inches % 12 : ''} />
          </div>}
        <label>Activity
          <select name="activity" defaultValue={String(profile.activity)}>
            <option value="1.2">Mostly sitting</option><option value="1.4">Lightly active</option>
            <option value="1.6">Active</option><option value="1.8">Very active</option>
          </select>
        </label>
        <label>USDA API key (optional)<input name="usda_api_key" autoComplete="off" defaultValue={profile.usda_api_key ?? ''} /></label>
        <button className="primary">Save</button>
      </form>

      {supabase && <ChangePassword />}

      {supabase
        ? <button onClick={signOut}>Sign out</button>
        : <p className="muted">Local-only mode: data stays in this browser and does not sync.</p>}
    </>
  )
}

/** Import, export, restore, and anything the server would not take. */
export function DataExport() {
  const { data, rejected } = useStore()
  const [message, setMessage] = useState('')

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const known = new Set(data.foods.map((f) => f.name))
      const foods = foodsFromCsv(await file.text()).filter((f) => !known.has(f.name))
      put('foods', ...foods.map((f) => ({ ...f, id: crypto.randomUUID() })))
      const odd = foods.filter(energyMismatch).length
      setMessage(`Foods imported: ${foods.length}.${odd ? ` Calories not matching the macros: ${odd}. Check those before relying on them.` : ''}`)
    } catch (err) { setMessage((err as Error).message) }
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const holds = data.diary_entries.length + data.weights.length > 0
      if (holds && !confirm('Restore adds what is in the file. Anything also in the file and changed since that backup goes back to how it was. Restore?')) return
      setMessage(`Rows restored: ${restoreBackup(text)}.`)
    } catch (err) { setMessage((err as Error).message) }
  }

  return (
    <>
      {message && <p className="muted" role="status">{message}</p>}
      <section className="card stack">
        <h2>Your data</h2>
        <label>Import foods from CSV (values per 100 g)<input type="file" accept=".csv,text/csv" onChange={importFile} /></label>
        <button onClick={() => download('nibbledger-diary.csv', 'text/csv', diaryCsv())}>Export diary as CSV</button>
        <button onClick={() => download('nibbledger-backup.json', 'application/json', toBackup())}>Export everything as JSON</button>
        <label>Restore from a JSON backup<input type="file" name="restore" accept=".json,application/json" onChange={restore} /></label>
        <p className="muted small">Restoring adds the file’s rows and replaces rows with the same id or date. Progress photo files are not in the backup.</p>
      </section>

      {rejected.length > 0 && (
        <section className="card" id="rejected">
          <h2>Changes the server rejected</h2>
          <p className="small">They are still saved on this device, and are sent again each time the app starts.</p>
          {rejected.map((r) => <p key={`${r.op.table}-${r.op.key}`} className="error small">{r.op.table}: {String(r.op.row?.name ?? r.op.key)} · {r.error}</p>)}
          <div className="row">
            <button className="primary" onClick={retryRejected}>Try again</button>
            <button onClick={() => confirm('Discard these changes for good?') && discardRejected()}>Discard</button>
          </div>
        </section>
      )}

    </>
  )
}
