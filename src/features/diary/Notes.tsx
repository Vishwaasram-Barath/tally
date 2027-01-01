import { useState } from 'react'
import { put, remove, useStore } from '../../lib/sync/store'
import { Sheet } from '../Field'
import { Icon } from '../nav/Icon'

export function Notes({ date }: { date: string }) {
  const { data } = useStore()
  const saved = data.notes.find((n) => n.date === date)?.body ?? ''
  const [text, setText] = useState<string | null>(null)
  const done = () => setText(null)
  return (
    <section className="stack" aria-label="Notes">
      <div className="row between notehead">
        <h2>Notes</h2>
        <button className="round" aria-label={saved ? 'Edit note' : 'Add note'} onClick={() => setText(saved)}><Icon name={saved ? 'edit' : 'plus'} /></button>
      </div>
      <div className="card"><p className={saved ? '' : 'muted'}>{saved || 'No notes to display'}</p></div>
      {text != null && (
        <Sheet title="Note" onClose={done}>
          <textarea aria-label="Note for this day" rows={4} value={text} autoFocus onChange={(e) => setText(e.target.value)} />
          <button className="primary" disabled={text.trim() === saved} onClick={() => { if (text.trim()) put('notes', { date, body: text.trim() }); else remove('notes', date); done() }}>Save note</button>
          {saved && <button onClick={() => { if (confirm('Delete this note?')) { remove('notes', date); done() } }}>Delete note</button>}
        </Sheet>
      )}
    </section>
  )
}
