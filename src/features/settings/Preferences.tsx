// The settings pages opened from More.
import { checkinSettings, type CheckinSettings } from '../../lib/checkin'
import type { Units } from '../../lib/format'
import { EMPTY_LAYOUT, move, toggle, ordered } from '../../lib/layout'
import { readPrefs, usePref } from '../../lib/prefs'
import { DEFAULT_TOOLBAR, SHORTCUTS, type Toolbar } from '../../lib/shortcuts'
import { supabase } from '../../lib/supabase'
import { put, useStore } from '../../lib/sync/store'
import { useUnits } from '../../lib/useUnits'

const UNIT_CHOICES: [keyof Units, string, [string | number, string][]][] = [
  ['weight', 'Weight Units', [['lb', 'Pounds'], ['kg', 'Kilograms']]], ['energy', 'Energy Units', [['kcal', 'Calories'], ['kJ', 'Kilojoules']]],
  ['height', 'Height Units', [['ft', 'Feet and Inches'], ['cm', 'Centimeters']]], ['length', 'Measurement Units', [['in', 'Inches'], ['cm', 'Centimeters']]],
  ['clock', 'Clock Units', [[12, '12 Hour'], [24, '24 Hour']]], ['distance', 'Distance', [['miles', 'Miles and Yards'], ['km', 'Kilometers and Meters']]],
]

export function UnitsPage() {
  const { units, setUnits } = useUnits()
  return (
    <>
      {UNIT_CHOICES.map(([key, label, options]) => (
        <section className="stack" key={key} role="radiogroup" aria-label={label}>
          <h2>{label}</h2>
          <div className="card">
            {options.map(([value, name]) => (
              <button className="menurow" role="radio" aria-checked={units[key] === value} data-unit={`${key}-${value}`} key={name} onClick={() => setUnits({ [key]: value })}>
                <span>{name}</span><span className="radio" />
              </button>
            ))}
          </div>
        </section>
      ))}
      <p className="muted small">Only what you see changes. Nibbledger shows no distances yet.</p>
    </>
  )
}

export function useToolbar(): [Toolbar, (t: Toolbar) => void] {
  const [saved, set] = usePref<Partial<Toolbar>>('toolbar', DEFAULT_TOOLBAR)
  return [{ ...DEFAULT_TOOLBAR, ...saved }, set]
}

export function ShortcutsPage() {
  const [toolbar, setToolbar] = useToolbar()
  const ids = SHORTCUTS.map((s) => s.id as string)
  const layout = toolbar.layout ?? EMPTY_LAYOUT
  const set = (next: typeof layout) => setToolbar({ ...toolbar, layout: next })
  let top = 0
  return (
    <>
      <label>Toolbar Style
        <select name="style" value={toolbar.style} onChange={(e) => setToolbar({ ...toolbar, style: e.target.value as Toolbar['style'] })}><option value="labels">Icons and names</option><option value="icons">Icons only</option></select>
      </label>
      <label>Add button colour
        <select name="colour" value={toolbar.colour} onChange={(e) => setToolbar({ ...toolbar, colour: e.target.value as Toolbar['colour'] })}><option value="plain">Plain</option><option value="kcal">Blue</option><option value="protein">Coral</option><option value="carbs">Green</option></select>
      </label>
      <h2>Shortcuts</h2>
      <div className="card">
        {ordered(ids, layout).map((id, i) => {
          const name = SHORTCUTS.find((s) => s.id === id)!.title
          const shown = !layout.hidden.includes(id)
          return (
            <div className="item" key={id} data-item={id}>
              <span>{name}{shown && top++ < 4 && <span className="muted small"> · Top shortcut</span>}</span>
              <button className="round" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => set(move(ids, layout, id, -1))}>↑</button>
              <button className="round" aria-label={`Move ${name} down`} disabled={i === ids.length - 1} onClick={() => set(move(ids, layout, id, 1))}>↓</button>
              <button role="switch" aria-checked={shown} aria-label={`Show ${name}`} className="plain" onClick={() => set(toggle(layout, id))}><span className="switch" /></button>
            </div>
          )
        })}
      </div>
      <button className="danger" onClick={() => setToolbar(DEFAULT_TOOLBAR)}>Reset to App Defaults</button>
    </>
  )
}

const MODULES: [keyof CheckinSettings, string][] = [
  ['partial', 'Partial logging review'], ['weighIn', 'Weigh-in'], ['fasting', 'Fasting'], ['loggingBreak', 'Logging break'],
]

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function CoachingPage() {
  const { data } = useStore()
  const checkin = checkinSettings(data)
  const set = (change: Partial<CheckinSettings>) => put('preferences', { data: { ...readPrefs(), checkin: { ...(readPrefs().checkin as object), ...change } } })
  const toggle = (key: keyof CheckinSettings, label: string) => (
    <button className="menurow" role="switch" aria-checked={Boolean(checkin[key])} name={key} key={key} onClick={() => set({ [key]: !checkin[key] })}><span>{label}</span><span className="switch" /></button>
  )
  return (
    <>
      <section className="stack" aria-label="General">
        <h2>General</h2>
        <div className="card">
          <label className="inline">Check-In Day
            <select value={checkin.day} onChange={(e) => set({ day: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          </label>
          {toggle('fast', 'Fast Check-In (weigh-in if needed, then the program)')}
        </div>
      </section>
      <section className="stack" aria-label="Coaching modules">
        <h2>Coaching Modules</h2>
        <p className="muted small">Which steps can appear during your check-in.</p>
        <div className="card">{MODULES.map(([key, label]) => toggle(key, label))}</div>
      </section>
    </>
  )
}

export function IntegrationsPage() {
  const { data } = useStore()
  const fromClaude = [...data.diary_entries].filter((e) => e.source === 'ai').sort((a, b) => b.date.localeCompare(a.date))[0]
  return (
    <div className="card">
      <h2>Claude connector</h2>
      <p className="small" aria-label="Claude connector">
        {supabase ? `${fromClaude ? `Last food logged by Claude on ${fromClaude.date}` : 'Nothing logged by Claude yet'}.` : 'Needs sync to be set up.'}
      </p>
    </div>
  )
}

const THEMES = [['auto', 'Follow device'], ['light', 'Light'], ['dark', 'Dark']] as const

export function ThemePicker() {
  const [theme, setTheme] = usePref('theme', 'auto')
  return (
    <div className="themes" role="radiogroup" aria-label="Theme">
      {THEMES.map(([value, name]) => (
        <button key={value} role="radio" aria-checked={theme === value} aria-label={name} className={`theme ${value}`} onClick={() => setTheme(value)}>
          <b>Aa</b><i /><span>{name}</span>
        </button>
      ))}
    </div>
  )
}
