import { useRef, useState } from 'react'
import type { PlateItem } from '../../lib/plate'
import { parseAmount, switchUnit } from '../../lib/units'

/** Amount as text, so "1 1/2" can be typed; changing the unit keeps the same weight. */
export function AmountInput({ item, onChange, autoFocus }: { item: PlateItem; onChange: (item: PlateItem) => void; autoFocus?: boolean }) {
  const [text, setText] = useState(() => String(item.amount))
  const unit = (id: string) => item.units.find((u) => u.id === id)!
  const last = useRef<ReturnType<typeof switchUnit> | null>(null)
  function pick(id: string) {
    last.current = switchUnit(last.current, item, unit(id))
    const { amount } = last.current.shown
    setText(String(amount))
    onChange({ ...item, unit: id, amount })
  }
  return (
    <div className="stack">
      <input aria-label={`Amount of ${item.name}`} inputMode="decimal" value={text} autoFocus={autoFocus} onFocus={(e) => e.target.select()}
        aria-invalid={parseAmount(text) == null}
        onChange={(e) => { setText(e.target.value); onChange({ ...item, amount: parseAmount(e.target.value) ?? 0 }) }} />
      <div className="row units" role="group" aria-label="Unit">
        {item.units.map((u) => <button type="button" key={u.id} className={u.id === item.unit ? 'active' : ''} aria-pressed={u.id === item.unit} onClick={() => pick(u.id)}>{u.label}</button>)}
      </div>
    </div>
  )
}
