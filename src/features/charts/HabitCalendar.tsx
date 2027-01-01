import { useState } from 'react'
import { localDate } from '../../lib/nutrition/dates'
import { streak } from '../../lib/series'
import { addMonths, monthGrid } from '../../lib/time'

export function HabitCalendar({ done }: { done: Set<string> }) {
  const today = localDate()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, m] = month.split('-')
  const years = [...new Set([...done].map((d) => d.slice(0, 4)).concat(today.slice(0, 4), year))].sort()
  const todayDone = done.has(today)
  return (
    <div className="stack">
      <div className="bigstats">
        <div><span className="muted">Today</span><span><b>{todayDone ? 'Tracked' : '--'}</b></span></div>
        <div aria-label="Streak"><span className="muted">Streak</span><span><b>{streak(done, today)}</b> days</span></div>
      </div>
      <div className="month">
        {monthGrid(month).map((d) => <span key={d} className={`cell round${done.has(d) ? ' done' : ''}${d.slice(0, 7) === month ? '' : ' dim'}${d === today ? ' now' : ''}`} data-date={d}>{Number(d.slice(8))}</span>)}
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <small className="muted" key={d}>{d}</small>)}
      </div>
      <div className="row between">
        <span className="row">
          <button className="round" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
          <button className="round" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>›</button>
        </span>
        <select aria-label="Month" value={m} onChange={(e) => setMonth(`${year}-${e.target.value}`)}>
          {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((v) => <option key={v} value={v}>{new Date(2000, Number(v) - 1).toLocaleDateString(undefined, { month: 'long' })}</option>)}
        </select>
        <select aria-label="Year" value={year} onChange={(e) => setMonth(`${e.target.value}-${m}`)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
      </div>
      <div className="card legend"><span className="key done">Tracked</span><span className="key">Untracked</span></div>
    </div>
  )
}
