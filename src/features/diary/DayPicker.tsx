import { useState } from 'react'
import { Sheet } from '../Field'

/** Where to copy or move entries. Leaving the time blank keeps each entry's own time. */
export function DayPicker({ title, date, onDone, onClose }: { title: string; date: string; onDone: (date: string, time?: string) => void; onClose: () => void }) {
  const [day, setDay] = useState(date)
  const [time, setTime] = useState('')
  return (
    <Sheet title={title} onClose={onClose}>
      <label>Day<input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></label>
      <label>Time (blank keeps the times)<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      <button className="primary" onClick={() => onDone(day, time || undefined)}>{title}</button>
    </Sheet>
  )
}
