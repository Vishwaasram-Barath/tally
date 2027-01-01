import { useState } from 'react'
import { useLogSettings, type LogSettings } from '../../lib/prefs'
import { hourTime } from '../../lib/time'
import { Sheet } from '../Field'

/** Setting, title, what it says when on, and when off. */
const TIMELINE: [keyof LogSettings, string, string, string][] = [
  ['alignRight', 'Alignment', 'Right aligned', 'Left aligned'],
  ['addButtons', 'Add Foods to Hour', 'Plus icon next to each hour', 'No plus icons'],
  ['timestamps', 'Food Timestamps', 'Show timestamps', 'Hide timestamps'],
  ['hourlyTotals', 'Hourly Macro Totals', 'Show', 'Hide'],
  ['weekBanner', 'Calendar Week Banner', 'Show', 'Hide'],
  ['foodDetails', 'Food Details', 'Show', 'Hide'],
  ['emptyHours', 'Empty Hours', 'Show', 'Hide'],
  ['scrollToNow', 'Scroll to Current Hour', 'On', 'Off'],
]

export function LogSettingsSheet({ onClose }: { onClose: () => void }) {
  const [s, save] = useLogSettings()
  const [editing, setEditing] = useState<keyof LogSettings | 'hours' | null>(null)
  const row = (key: keyof LogSettings | 'hours', title: string, value: string) => (
    <div className="item" key={key}>
      <span><b>{title}</b><br /><span className="muted small">{value}</span></span>
      <button aria-label={`Edit ${title}`} onClick={() => setEditing(key)}>Edit</button>
    </div>
  )
  const choice = (label: string, detail: string, on: boolean, pick: () => void) => (
    <button className="menurow" role="radio" aria-checked={on} onClick={pick}><span>{label}{detail && <><br /><span className="muted small">{detail}</span></>}</span><span className="radio" /></button>
  )
  const hours = (key: 'firstHour' | 'lastHour', label: string) => (
    <label>{label}
      <select value={s[key]} onChange={(e) => save({ [key]: Number(e.target.value) })}>
        {Array.from({ length: 24 }, (_, h) => h).filter((h) => (key === 'firstHour' ? h <= s.lastHour : h >= s.firstHour)).map((h) => <option key={h} value={h}>{hourTime(h)}</option>)}
      </select>
    </label>
  )
  const current = TIMELINE.find(([key]) => key === editing)
  return (
    <Sheet title="Food Log" onClose={onClose} full>
      <h2>Nutrient Reporting</h2>
      <div className="card" role="radiogroup" aria-label="Overages">
        {choice('No Overages', 'No negative numbers when you exceed a target', !s.overages, () => save({ overages: false }))}
        {choice('Show Overages', 'Shows how far over a target you are', s.overages, () => save({ overages: true }))}
      </div>
      <h2>Timeline Options</h2>
      <div className="card">
        {row('hours', 'Hour Range', `${hourTime(s.firstHour)} - ${hourTime(s.lastHour)}`)}
        {TIMELINE.map(([key, title, on, off]) => row(key, title, s[key] ? on : off))}
      </div>
      {editing === 'hours' && (
        <Sheet title="Hour Range" onClose={() => setEditing(null)}>
          <div className="grid">{hours('firstHour', 'First hour')}{hours('lastHour', 'Last hour')}</div>
        </Sheet>
      )}
      {current && (
        <Sheet title={current[1]} onClose={() => setEditing(null)}>
          <div role="radiogroup" aria-label={current[1]}>
            {choice(current[2], '', Boolean(s[current[0]]), () => { save({ [current[0]]: true }); setEditing(null) })}
            {choice(current[3], '', !s[current[0]], () => { save({ [current[0]]: false }); setEditing(null) })}
          </div>
        </Sheet>
      )}
    </Sheet>
  )
}
