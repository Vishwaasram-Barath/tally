// The user's order and choice of items, applied to whatever items exist now.
export interface Layout { order: string[]; hidden: string[] }
export const EMPTY_LAYOUT: Layout = { order: [], hidden: [] }

/** All ids in the saved order; ids added to the app since then go at the end. */
export const ordered = (ids: string[], layout: Layout) => [...layout.order.filter((id) => ids.includes(id)), ...ids.filter((id) => !layout.order.includes(id))]
export const visible = (ids: string[], layout: Layout) => ordered(ids, layout).filter((id) => !layout.hidden.includes(id))

export function move(ids: string[], layout: Layout, id: string, by: -1 | 1): Layout {
  const order = ordered(ids, layout)
  const from = order.indexOf(id)
  const to = from + by
  if (from < 0 || to < 0 || to >= order.length) return layout
  ;[order[from], order[to]] = [order[to], order[from]]
  return { ...layout, order }
}

export const toggle = (layout: Layout, id: string): Layout =>
  ({ ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((x) => x !== id) : [...layout.hidden, id] })
