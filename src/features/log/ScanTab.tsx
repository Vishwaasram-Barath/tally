import { usePref } from '../../lib/prefs'
import { useState } from 'react'
import { lookupBarcode } from '../../lib/foodapi'
import { fromFood, inUsualUnit, type PlateItem } from '../../lib/plate'
import { useStore } from '../../lib/sync/store'
import type { ParsedLabel } from '../../lib/parseLabel'
import { LabelScan } from '../scan/LabelScan'
import { Scanner } from '../scan/Scanner'

export function ScanTab({ onFood, onCreate }: { onFood: (i: PlateItem) => void; onCreate: (barcode?: string, prefill?: ParsedLabel) => void }) {
  const { data } = useStore()
  const [message, setMessage] = useState('')
  const [usual] = usePref<Record<string, string>>('usualUnit', {})
  const [unknown, setUnknown] = useState<string>()
  const [kind, setKind] = useState<'barcode' | 'label'>('barcode')

  async function barcode(code: string) {
    setMessage('')
    setUnknown(undefined)
    const saved = data.foods.find((f) => f.barcode === code)
    if (saved) return onFood(inUsualUnit(fromFood(saved), usual))
    setMessage(`Looking up ${code}…`)
    try {
      const found = await lookupBarcode(code)
      setMessage(found ? '' : `No nutrition data for ${code}. Add it as a new food.`)
      if (!found) setUnknown(code)
      if (found) onFood(inUsualUnit(fromFood(found), usual))
    } catch (e) { setMessage((e as Error).message) }
  }

  return (
    <div className="stack">
      <div className="segmented start">
        {(['barcode', 'label'] as const).map((k) => <button key={k} className={kind === k ? 'active' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'barcode' ? 'Barcode' : 'Label'}</button>)}
      </div>
      {kind === 'barcode' ? <Scanner onCode={barcode} /> : <LabelScan onResult={(label) => onCreate(unknown, label)} />}
      {message && <p className="muted">{message}</p>}
      <button onClick={() => onCreate(unknown)}>New food{unknown && ` with barcode ${unknown}`}</button>
    </div>
  )
}
