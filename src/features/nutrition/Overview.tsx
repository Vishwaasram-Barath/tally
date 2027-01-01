import { useUnits } from '../../lib/useUnits'
import { targetOn } from '../../lib/targets'
import { useState } from 'react'
import { inRange, ROWS, summarise, targetFor, type Range, type Row } from '../../lib/overview'
import { useStore } from '../../lib/sync/store'
import { Sheet } from '../Field'
import { format } from './NutrientList'

const LABELS: Record<Range, string> = { today: 'Today', week: '1 Week', month: '1 Month', quarter: '3 Months', year: '1 Year' }

export function Overview({ date, onClose }: { date: string; onClose: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const [range, setRange] = useState<Range>('today')
  const [open, setOpen] = useState<string | null>(null)
  const [contributors, setContributors] = useState(false)
  const entries = inRange(data.diary_entries, range, date)
  const target = targetOn(data, date)
  const days = new Set(entries.map((e) => e.date)).size

  function row({ key, label, unit: stored }: Row) {
    const unit = key === 'kcal' ? f.eu : stored
    const show = (n: number) => format(key === 'kcal' ? f.energy(n) : n)
    const s = summarise(entries, key)
    const goal = targetFor(key, target)
    const value = s.average
    const percent = goal ? (value / goal) * 100 : 0
    return (
      <div key={key} data-nutrient={key} className="nutrient">
        <button className="link wide" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
          <span className="three wide small">
            <b>{label}</b>
            <span className={s.have ? '' : 'muted'}>
              {!s.have ? 'unknown' : `${s.have < s.of ? 'at least ' : ''}${show(value)}`}{goal != null && ` / ${show(goal)}`} {(s.have || goal != null) && unit}
            </span>
            <span className="muted">{goal == null ? 'No target' : s.have ? `${Math.round(percent)}%` : '–'}</span>
          </span>
          {goal != null && (
            // The shaded band runs from 90% to 110% of the target, on a bar that ends at 150%.
            <span className="track range wide"><span className="band" /><span className="fill kcal" style={{ width: `${Math.min(100, percent / 1.5)}%` }} /></span>
          )}
        </button>
        {(contributors || open === key) && (
          <div className="stack small">
            {contributors && s.top.length > 0 && <b>Top {s.top.length} Contributors</b>}
            {s.have < s.of && <p className="muted">{s.have} of {s.of} logged foods have data.</p>}
            {!s.top.length && <p className="muted">No food here gives any.</p>}
            {s.top.map((c) => <div className="row between" key={c.name}><span>{c.name}</span><span>{show(c.amount)} {unit}</span></div>)}
            {s.other > 0 && <div className="row between muted"><span>Everything else</span><span>{show(s.other)} {unit}</span></div>}
            <div className="row between"><b>Total</b><b>{show(s.total)} {unit}</b></div>
          </div>
        )}
      </div>
    )
  }

  return (
    <Sheet title="Nutrition overview" onClose={onClose} full>
      <div className="logtabs" role="tablist">
        {(Object.keys(LABELS) as Range[]).map((r) => <button key={r} role="tab" aria-selected={r === range} className={r === range ? 'on' : ''} onClick={() => setRange(r)}>{LABELS[r]}</button>)}
      </div>
      <button className="menurow" role="switch" aria-checked={contributors} onClick={() => setContributors(!contributors)}><span>Contributors</span><span className="switch" /></button>
      <p className="muted small">{range === 'today' ? 'This day.' : `Daily average over ${days} logged day(s) up to ${date}.`} Tap a line for the foods that give most.</p>
      {[...new Set(ROWS.map((r) => r.group))].map((group) => (
        <section className="stack" key={group}><h3>{group}</h3>{ROWS.filter((r) => r.group === group).map(row)}</section>
      ))}
    </Sheet>
  )
}
