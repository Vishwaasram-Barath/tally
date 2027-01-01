import { useRef, useState } from 'react'
import { addDays, localDate } from '../../lib/nutrition/dates'
import { addMonths, monthGrid, weekStart } from '../../lib/time'
import { Sheet } from '../Field'

const DAY = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const format = (date: string, opts: Intl.DateTimeFormatOptions) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' })
export const dayTitle = (date: string) => {
  const today = localDate()
  return date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : date === addDays(today, 1) ? 'Tomorrow'
    : format(date, { day: 'numeric', month: 'short', year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })
}

function DayButton({ date, selected, onClick, label, dim }: { date: string; selected: boolean; onClick: () => void; label?: string; dim?: boolean }) {
  const today = date === localDate()
  return (
    <button className={`day${selected ? ' active' : ''}${dim ? ' dim' : ''}`} aria-label={format(date, { dateStyle: 'full' })}
      aria-pressed={selected} aria-current={today ? 'date' : undefined} onClick={onClick}>
      <b>{Number(date.slice(8))}</b>{label && <span>{label}</span>}<i>{today ? '•' : '\u00a0'}</i>
    </button>
  )
}

export function WeekStrip({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const start = weekStart(date)
  const from = useRef<number | null>(null)
  // A sideways swipe moves a week.
  const end = (x: number) => {
    const moved = from.current == null ? 0 : x - from.current
    from.current = null
    if (Math.abs(moved) > 50) setDate(addDays(date, moved < 0 ? 7 : -7))
  }
  return (
    <div className="week" onTouchStart={(e) => { from.current = e.touches[0].clientX }} onTouchEnd={(e) => end(e.changedTouches[0].clientX)}>
      <button className="link" aria-label="Previous week" onClick={() => setDate(addDays(date, -7))}>‹</button>
      {DAY.map((label, i) => {
        const d = addDays(start, i)
        return <DayButton key={d} date={d} label={label} selected={d === date} onClick={() => setDate(d)} />
      })}
      <button className="link" aria-label="Next week" onClick={() => setDate(addDays(date, 7))}>›</button>
    </div>
  )
}

export function Calendar({ date, onPick, onClose }: { date: string; onPick: (d: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(date.slice(0, 7))
  return (
    <Sheet title="Calendar" onClose={onClose}>
      <div className="row between">
        <button aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>‹</button>
        <input type="month" aria-label="Month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <button aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>›</button>
      </div>
      <div className="month">
        {DAY.map((d) => <small key={d}>{d}</small>)}
        {monthGrid(month).map((d) => <DayButton key={d} date={d} selected={d === date} dim={d.slice(0, 7) !== month} onClick={() => onPick(d)} />)}
      </div>
      <button onClick={() => onPick(localDate())}>Go to today</button>
    </Sheet>
  )
}
