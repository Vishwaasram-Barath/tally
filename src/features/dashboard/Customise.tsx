import { useState } from 'react'
import { EMPTY_LAYOUT, move, ordered, toggle, visible, type Layout } from '../../lib/layout'
import { usePref } from '../../lib/prefs'
import { Sheet } from '../Field'
import { CARDS, DEFAULT_LAYOUT, NUTRIENT_CHOICES, SECTIONS, tileCard, type CardDef, type SectionId } from './cards'
import { FOCUS } from './Nutrition'

const Switch = ({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) => (
  <button className="menurow" role="switch" aria-checked={on} onClick={onChange}><span>{label}</span><span className="switch" /></button>
)

/** What the user chose for the dashboard: cards, their order, the order of the sections and the top pages. */
export function useDashboard() {
  const [cards, setCards] = usePref<Layout>('dashboard', DEFAULT_LAYOUT)
  const [sections, setSections] = usePref<Layout>('dashboardSections', EMPTY_LAYOUT)
  const [pages, setPages] = usePref<Layout>('dashboardPages', EMPTY_LAYOUT)
  const [tiles, setTiles] = usePref<string[]>('tiles', [])
  const all: CardDef[] = [...CARDS, ...tiles.flatMap((k) => tileCard(k) ?? [])]
  const sectionIds = ordered(SECTIONS.map((s) => s.id), sections) as SectionId[]
  const inSection = (id: SectionId) => all.filter((c) => c.section === id)
  const shown = (id: SectionId) => visible(inSection(id).map((c) => c.id), cards).map((x) => all.find((c) => c.id === x)!)
  const reset = () => { setCards(DEFAULT_LAYOUT); setSections(EMPTY_LAYOUT); setPages(EMPTY_LAYOUT); setTiles([]) }
  return { cards, setCards, sections, setSections, pages, setPages, tiles, setTiles, all, sectionIds, inSection, shown, reset }
}

export function Customise({ onClose }: { onClose: () => void }) {
  const d = useDashboard()
  const [choosing, setChoosing] = useState<SectionId | null>(null)
  const ids = d.all.map((c) => c.id)
  // Moves past hidden cards and cards of other sections, so that one press always moves one shown row.
  function moveCard(section: SectionId, id: string, by: -1 | 1) {
    const list = d.shown(section).map((c) => c.id)
    const other = list[list.indexOf(id) + by]
    if (!other) return
    const order = ordered(ids, d.cards)
    const a = order.indexOf(id), b = order.indexOf(other)
    ;[order[a], order[b]] = [order[b], order[a]]
    d.setCards({ ...d.cards, order })
  }
  const title = (id: SectionId) => SECTIONS.find((s) => s.id === id)!

  return (
    <Sheet title="Customize Dashboard" onClose={onClose} full action={<button className="link" onClick={onClose}>Save</button>}>
      <h2>Primary Focus</h2>
      <div className="card">{FOCUS.map((p) => <Switch key={p.id} label={p.title} on={!d.pages.hidden.includes(p.id)} onChange={() => d.setPages(toggle(d.pages, p.id))} />)}</div>
      {d.sectionIds.map((id, i) => (
        <section className="stack" key={id} data-section={id}>
          <div className="row between">
            <h2>{title(id).title}</h2>
            <span className="row">
              <button className="round" aria-label={`Move ${title(id).title} up`} disabled={i === 0} onClick={() => d.setSections(move(d.sectionIds, d.sections, id, -1))}>↑</button>
              <button className="round" aria-label={`Move ${title(id).title} down`} disabled={i === d.sectionIds.length - 1} onClick={() => d.setSections(move(d.sectionIds, d.sections, id, 1))}>↓</button>
            </span>
          </div>
          <div className="card">
            {d.shown(id).map((c, n, list) => (
              <div className="item" key={c.id} data-item={c.id}>
                <span>{c.title}</span>
                <button className="round" aria-label={`Move ${c.title} up`} disabled={n === 0} onClick={() => moveCard(id, c.id, -1)}>↑</button>
                <button className="round" aria-label={`Move ${c.title} down`} disabled={n === list.length - 1} onClick={() => moveCard(id, c.id, 1)}>↓</button>
              </div>
            ))}
            <button className="wide" onClick={() => setChoosing(id)}>Add or Remove {title(id).choose}</button>
          </div>
        </section>
      ))}
      <button className="danger" onClick={d.reset}>Reset to App Defaults</button>
      {choosing && (
        <Sheet title={title(choosing).title} onClose={() => setChoosing(null)}>
          <div>
            {CARDS.filter((c) => c.section === choosing).map((c) => <Switch key={c.id} label={c.title} on={!d.cards.hidden.includes(c.id)} onChange={() => d.setCards(toggle(d.cards, c.id))} />)}
            {choosing === 'nutrition' && NUTRIENT_CHOICES.map((r) => <Switch key={r.key} label={r.label} on={d.tiles.includes(r.key)}
              onChange={() => d.setTiles(d.tiles.includes(r.key) ? d.tiles.filter((k) => k !== r.key) : [...d.tiles, r.key])} />)}
          </div>
          <button className="primary" onClick={() => setChoosing(null)}>Done</button>
        </Sheet>
      )}
    </Sheet>
  )
}
