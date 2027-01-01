import { useUnits } from '../../lib/useUnits'
import { useState } from 'react'
import { hourTime } from '../../lib/time'
import { dayTitle } from '../diary/DateNav'
import { Sheet } from '../Field'

export function TimeChip({ date, time, onChange }: { date: string; time: string; onChange: (date: string, time: string) => void }) {
  const [open, setOpen] = useState(false)
  const f = useUnits()
  return (
    <>
      <button className="pill" aria-label="Day and time" onClick={() => setOpen(true)}>{dayTitle(date)} · {f.time(time)}</button>
      {open && (
        <Sheet title="Log to" onClose={() => setOpen(false)}>
          <label>Day<input type="date" value={date} onChange={(e) => e.target.value && onChange(e.target.value, time)} /></label>
          <label>Time<input type="time" value={time} onChange={(e) => e.target.value && onChange(date, e.target.value)} /></label>
          <div className="month">
            {Array.from({ length: 24 }, (_, h) => (
              <button key={h} className={Number(time.slice(0, 2)) === h ? 'active' : ''} onClick={() => { onChange(date, hourTime(h)); setOpen(false) }}>{hourTime(h).slice(0, 2)}</button>
            ))}
          </div>
          <button className="primary" onClick={() => setOpen(false)}>Done</button>
        </Sheet>
      )}
    </>
  )
}
