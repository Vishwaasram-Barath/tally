import { EMPTY_LAYOUT, move, ordered, toggle, type Layout } from '../lib/layout'
import { Sheet } from './Field'

export function Arrange({ title, items, layout, onChange, onClose }: {
  title: string; items: { id: string; title: string }[]; layout: Layout; onChange: (l: Layout) => void; onClose: () => void
}) {
  const ids = items.map((i) => i.id)
  return (
    <Sheet title={title} onClose={onClose}>
      {ordered(ids, layout).map((id) => {
        const name = items.find((i) => i.id === id)!.title
        return (
          <div className="item" key={id} data-item={id}>
            <label className="check"><input type="checkbox" checked={!layout.hidden.includes(id)} onChange={() => onChange(toggle(layout, id))} />{name}</label>
            <button aria-label={`Move ${name} up`} onClick={() => onChange(move(ids, layout, id, -1))}>↑</button>
            <button aria-label={`Move ${name} down`} onClick={() => onChange(move(ids, layout, id, 1))}>↓</button>
          </div>
        )
      })}
      <button onClick={() => onChange(EMPTY_LAYOUT)}>Reset</button>
    </Sheet>
  )
}
