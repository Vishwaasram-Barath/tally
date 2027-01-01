import { useUnits } from '../../lib/useUnits'
import { targetOn } from '../../lib/targets'
import { useState } from 'react'
import { sum } from '../../lib/nutrition/macros'
import { fromFood as fromFoodItem, plateTotal, toEntries, toValues, type PlateItem } from '../../lib/plate'
import type { ParsedLabel } from '../../lib/parseLabel'
import { put, useStore } from '../../lib/sync/store'
import type { Entry, Food } from '../../lib/types'
import { Confirm, Sheet } from '../Field'
import { FoodForm } from '../foods/FoodForm'
import { Icon, type IconName } from '../nav/Icon'
import { AiHelp } from '../nav/AiHelp'
import { FoodPage } from './FoodPage'
import { Library } from './Library'
import { PlateSheet } from './PlateSheet'
import { QuickAdd } from './QuickAdd'
import { ScanTab } from './ScanTab'
import { Search } from './Search'
import { TimeChip } from './TimeChip'

export type Mode = 'scan' | 'search' | 'ai' | 'quick' | 'library'
const TABS: [Mode, string, IconName][] = [['scan', 'Scan', 'barcode'], ['search', 'Search', 'search'], ['ai', 'AI', 'ai'], ['quick', 'Quick Add', 'quick'], ['library', 'Library', 'doc']]
export type Picked = Omit<Entry, 'id' | 'date' | 'meal' | 'created_at' | 'source'>

/** With `onPick`, the sheet chooses an ingredient for a recipe instead of logging to the diary. */
export function Logger({ date: initialDate, time: initialTime, initialMode = 'search', onClose, onPick }: {
  date: string; time: string; initialMode?: Mode; onClose: () => void; onPick?: (item: Picked) => void
}) {
  const { data } = useStore()
  const f = useUnits()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [when, setWhen] = useState({ date: initialDate, time: initialTime })
  const [plate, setPlate] = useState<PlateItem[]>([])
  const [page, setPage] = useState<PlateItem | null>(null)
  const [showPlate, setShowPlate] = useState(false)
  const [creating, setCreating] = useState<{ barcode?: string; prefill?: ParsedLabel } | null>(null)
  const [leaving, setLeaving] = useState(false)

  const eaten = sum([...data.diary_entries.filter((e) => e.date === when.date), ...plate.map(toValues)]).kcal
  const target = targetOn(data, when.date)

  /** Online foods are kept, so they are there offline next time. */
  function remember(items: PlateItem[]) {
    const fresh = items.flatMap((i) => (i.food && !i.food.id && !data.foods.some((f) => f.name === i.food!.name && f.brand === i.food!.brand)
      ? [{ ...i.food, id: crypto.randomUUID() } as Food] : []))
    if (fresh.length) put('foods', ...fresh)
  }

  function add(item: PlateItem) {
    if (onPick) {
      remember([item])
      const { source: _, ...values } = toValues(item)
      onPick(values)
      onClose()
    } else setPlate((p) => [...p, item])
    setPage(null)
  }

  function log() {
    const items = plate.filter((i) => i.amount > 0)
    remember(items)
    put('diary_entries', ...toEntries(items, when.date, when.time))
    onClose()
  }

  function close() {
    if (!plate.length) return onClose()
    setLeaving(true)
    return false
  }

  const logButton = <button type="button" className="primary logfoods" disabled={!plate.length} onClick={log}>Log Foods{plate.length > 0 && ` (${plate.length})`}</button>
  const plateNote = plate.length > 0 && <button type="button" onClick={() => setShowPlate(true)}>Plate ({plate.length}) · {f.energy(plateTotal(plate).kcal)} {f.eu}</button>

  return (
    <Sheet title={onPick ? 'Add ingredient' : 'Add food'} onClose={close} full head={onPick ? undefined : (
      <>
        <TimeChip date={when.date} time={when.time} onChange={(date, time) => setWhen({ date, time })} />
        <span className="eaten" aria-label="Calories eaten">{f.energy(eaten)}{target && ` / ${f.energy(target.kcal)}`}</span>
        <button type="button" className="platechip" aria-label={`Plate, ${plate.length} foods`} onClick={() => setShowPlate(true)}><Icon name="recipes" /><b>{plate.length || ''}</b></button>
      </>
    )}>
      <div className="logtabs" role="tablist">
        {TABS.map(([m, label, icon]) => <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}><Icon name={icon} />{label}</button>)}
      </div>

      {mode === 'scan' && <ScanTab onFood={setPage} onCreate={(barcode, prefill) => setCreating({ barcode, prefill })} />}
      {mode === 'search' && <Search time={when.time} onOpen={setPage} onAdd={add} onCreate={() => setCreating({})} action={onPick ? null : logButton} />}
      {mode === 'ai' && <AiHelp />}
      {mode === 'quick' && <QuickAdd onAdd={add} />}
      {mode === 'library' && <Library onOpen={setPage} onAdd={add} onCreate={() => setCreating({})} action={onPick ? null : logButton} />}

      {!onPick && (mode === 'search' || mode === 'library' ? plate.length > 0 && <div className="platenote">{plateNote}</div> : <div className="logbar">{plateNote}{logButton}</div>)}

      {page && <FoodPage item={page} date={when.date} onAdd={add} onClose={() => setPage(null)} />}
      {creating && (
        <Sheet title="New food" onClose={() => setCreating(null)}>
          {creating.prefill && <p className="card">Check every value against the pack. Nothing is saved until you press Save food.</p>}
          <FoodForm barcode={creating.barcode} prefill={creating.prefill} onSave={(food) => { put('foods', food); setCreating(null); setPage(fromFoodItem(food)) }} />
        </Sheet>
      )}
      {showPlate && <PlateSheet items={plate} date={when.date} onChange={setPlate} onLog={log} onClose={() => setShowPlate(false)} />}
      {leaving && <Confirm title="Leave without logging?" body={`${plate.length} food(s) on the plate will be cleared.`} no="Stay" yes="Exit" onNo={() => setLeaving(false)} onYes={onClose} />}
    </Sheet>
  )
}
