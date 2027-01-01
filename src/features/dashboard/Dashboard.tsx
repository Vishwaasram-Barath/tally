import { useState } from 'react'
import { localDate } from '../../lib/nutrition/dates'
import { useStore } from '../../lib/sync/store'
import { useUnits } from '../../lib/useUnits'
import { Sheet } from '../Field'
import { Icon } from '../nav/Icon'
import { DataManager } from '../settings/DataManager'
import { SECTIONS, type CardDef, type SectionId } from './cards'
import { Customise, useDashboard } from './Customise'
import { Nutrition } from './Nutrition'

export function Dashboard({ onOpen, onMetrics }: { onOpen: (id: string) => void; onMetrics: () => void }) {
  const { data } = useStore()
  const today = localDate()
  const f = useUnits()
  const d = useDashboard()
  const [panel, setPanel] = useState<'customise' | 'data' | SectionId | null>(null)
  const title = (id: SectionId) => SECTIONS.find((s) => s.id === id)!.title

  const card = (c: CardDef) => {
    const body = c.body(data, today, f)
    // A nutrient added as a tile opens the overview of nutrients through the calorie chart's neighbour.
    return (
      <button className="card metric" key={c.id} data-card={c.id} onClick={() => !c.id.startsWith('tile:') && onOpen(c.id)}>
        <span className="cardtitle">{c.title}</span>
        <span className="small muted">{body.period}</span>
        <span className="cardpicture">{body.picture}</span>
        <span className="cardvalue"><span><b>{body.value}</b> {body.unit}</span>{!c.id.startsWith('tile:') && <Icon name="next" />}</span>
      </button>
    )
  }
  // Sections whose title has a "See All" in the reference: everything in them, whether chosen or not.
  const seeAll: Partial<Record<SectionId, () => void>> = { insights: () => setPanel('insights'), body: onMetrics, nutrition: () => setPanel('nutrition') }

  return (
    <>
      <div className="row between">
        <h1>Dashboard</h1>
        <button className="round" aria-label="Customise dashboard" onClick={() => setPanel('customise')}><Icon name="gear" /></button>
      </div>
      <Nutrition today={today} hidden={d.pages.hidden} />
      {d.sectionIds.map((id) => {
        const list = d.shown(id)
        if (!list.length) return null
        return (
          <section className="stack" key={id} aria-label={title(id)}>
            <div className="row between sectionhead">
              <h2>{title(id)}</h2>
              {seeAll[id] && <button className="link seeall" aria-label={`See all ${title(id)}`} onClick={seeAll[id]}>See All</button>}
            </div>
            <div className="cards">{list.map(card)}</div>
          </section>
        )
      })}
      <section className="stack" aria-label="More">
        <div className="sectionhead"><h2>More</h2></div>
        <button className="card menurow" onClick={() => setPanel('data')}><Icon name="data" /><span>Nutrition Data Manager</span><Icon name="next" /></button>
      </section>
      {(panel === 'insights' || panel === 'nutrition') && (
        <Sheet title={title(panel)} onClose={() => setPanel(null)} full>
          <h2>All</h2>
          <div className="cards">{d.inSection(panel).map(card)}</div>
        </Sheet>
      )}
      {panel === 'data' && <Sheet title="Nutrition data manager" onClose={() => setPanel(null)} full><DataManager /></Sheet>}
      {panel === 'customise' && <Customise onClose={() => setPanel(null)} />}
    </>
  )
}
