import { useUnits } from '../../lib/useUnits'
import { foodEmoji } from '../../lib/foodEmoji'
import { toValues, type PlateItem } from '../../lib/plate'

/** A result: tap to set the amount, or + to put the shown amount straight on the plate. */
export function FoodRow({ item, detail, onOpen, onAdd }: { item: PlateItem; detail?: string; onOpen: (i: PlateItem) => void; onAdd: (i: PlateItem) => void }) {
  const v = toValues(item)
  const f = useUnits()
  const unit = item.units.find((u) => u.id === item.unit)!.label
  return (
    <div className="item">
      <button className="link" onClick={() => onOpen({ ...item, key: crypto.randomUUID() })}>
        <span><span aria-hidden="true">{foodEmoji(item.name, item.food?.icon, detail)} </span>{item.name}</span>
        <span className="muted small">{detail && `${detail} · `}{f.energy(v.kcal)} {f.eu} · {item.unit === 'x' ? 'same again' : `${item.amount} ${unit}`}</span>
      </button>
      <button className="round" aria-label={`Quick add ${item.name}`} onClick={() => onAdd({ ...item, key: crypto.randomUUID() })}>+</button>
    </div>
  )
}
