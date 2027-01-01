import { useEffect, useState, type ChangeEvent } from 'react'
import { localDate } from '../../lib/nutrition/dates'
import { deletePhoto, loadPhoto, savePhoto, shrink } from '../../lib/photos'
import { put, remove, useStore } from '../../lib/sync/store'
import type { Photo } from '../../lib/types'
import { BodyShape } from '../onboarding/BodyShape'

const ANGLES = ['front', 'side', 'back'] as const

function Picture({ photo }: { photo: Photo }) {
  const [url, setUrl] = useState<string | null>()
  useEffect(() => {
    let made = ''
    let gone = false
    loadPhoto(photo.path).then((blob) => { if (!gone) setUrl(blob ? (made = URL.createObjectURL(blob)) : null) }, () => setUrl(null))
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [photo.path])
  if (url === null) return <p className="muted small">The picture is not on this device yet.</p>
  return url ? <img src={url} alt={`${photo.angle} view, ${photo.date}`} /> : <p className="muted small">Loading…</p>
}

export function Photos() {
  const { data } = useStore()
  const [date, setDate] = useState(localDate())
  const [message, setMessage] = useState('')
  const dates = [...new Set(data.photos.map((p) => p.date))].sort().reverse()

  async function add(angle: Photo['angle'], e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const blob = await shrink(file)
      const old = data.photos.find((p) => p.date === date && p.angle === angle)
      const id = old?.id ?? crypto.randomUUID()
      const path = `${crypto.randomUUID()}.jpg`
      await savePhoto(path, blob)
      put('photos', { id, date, angle, path })
      if (old) await deletePhoto(old.path)
      setMessage('')
    } catch (err) { setMessage((err as Error).message) }
  }

  return (
    <div className="stack">
      <label>Day<input type="date" value={date} max={localDate()} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
      <div className="angles">
        {ANGLES.map((angle) => {
          const name = angle[0].toUpperCase() + angle.slice(1)
          const photo = data.photos.find((p) => p.date === date && p.angle === angle)
          return (
            <label key={angle}>{name}
              <span className="slot">{photo ? <Picture photo={photo} /> : <BodyShape level={3} />}</span>
              <input type="file" className="unseen" accept="image/*" data-angle={angle} aria-label={`${photo ? 'Replace' : 'Add'} ${angle} photo`} onChange={(e) => add(angle, e)} />
            </label>
          )
        })}
      </div>
      <p className="muted small">Tap a box to add or replace a photo. It is saved at once.</p>
      {message && <p className="error">{message}</p>}
      {!dates.length && <p className="muted">No photos yet.</p>}
      {dates.map((d) => (
        <section className="card" key={d}>
          <h3>{d}</h3>
          <div className="photos">
            {data.photos.filter((p) => p.date === d).sort((a, b) => ANGLES.indexOf(a.angle) - ANGLES.indexOf(b.angle)).map((p) => (
              <figure key={p.id}>
                <Picture photo={p} />
                <figcaption className="row between small">{p.angle}
                  <button aria-label={`Delete ${p.angle} photo of ${p.date}`} onClick={() => { if (!confirm(`Delete the ${p.angle} photo of ${p.date}? It cannot be brought back.`)) return; remove('photos', p.id); void deletePhoto(p.path) }}>×</button>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
