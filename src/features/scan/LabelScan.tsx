import { useState, type ChangeEvent } from 'react'
import { parseLabel, type ParsedLabel } from '../../lib/parseLabel'

/** Reads the text of a label photo on this device. The photo is not uploaded anywhere. */
export function LabelScan({ onResult }: { onResult: (label: ParsedLabel) => void }) {
  const [message, setMessage] = useState('')

  async function read(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMessage('Reading the label… the first time also downloads the text reader.')
    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('eng')
      const { data } = await worker.recognize(file)
      await worker.terminate()
      const label = parseLabel(data.text)
      if (!Object.keys(label.values).length) return setMessage('No nutrition values could be read. Try a closer, straighter photo in good light.')
      setMessage('')
      onResult(label)
    } catch (err) { setMessage(`Could not read the label: ${(err as Error).message}`) }
  }

  return (
    <div className="stack">
      <label>Photograph a nutrition label<input type="file" accept="image/*" capture="environment" onChange={read} /></label>
      {message && <p className="muted">{message}</p>}
    </div>
  )
}
