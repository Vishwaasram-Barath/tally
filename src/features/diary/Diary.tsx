import { useUnits } from '../../lib/useUnits'
import { foodEmoji } from '../../lib/foodEmoji'
import { useEffect, useState } from 'react'
import { copyEntries, moveEntries } from '../../lib/dayops'
import { addDays, localDate } from '../../lib/nutrition/dates'
import { marked, markOf } from '../../lib/nutrients'
import { sum } from '../../lib/nutrition/macros'
import { useLogSettings } from '../../lib/prefs'
import { put, remove, useStore } from '../../lib/sync/store'
import { byTime, hourTime, timeline } from '../../lib/time'
import type { Entry } from '../../lib/types'
import { Sheet } from '../Field'
import { Icon, type IconName } from '../nav/Icon'
import { Overview } from '../nutrition/Overview'
import { Calendar, dayTitle, WeekStrip } from './DateNav'
import { DayPicker } from './DayPicker'
import { EditEntry } from './EditEntry'
import { LogSettingsSheet } from './LogSettingsSheet'
import { Notes } from './Notes'
import { TotalsHeader } from './TotalsHeader'

type Panel = 'calendar' | 'menu' | 'settings' | 'overview' | null

export function Diary({ date, setDate, onAdd }: { date: string; setDate: (date: string) => void; onAdd: (time: string) => void }) {
  const { data } = useStore()
  const [settings, save] = useLogSettings()
  const f = useUnits()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [selected, setSelected] = useState<string[] | null>(null)
  const [naming, setNaming] = useState<Entry[] | null>(null)
  const [target, setTarget] = useState<{ kind: 'Copy' | 'Move'; entries: Entry[] } | null>(null)
  const [undo, setUndo] = useState<{ label: string; run: () => void } | null>(null)

  const entries = data.diary_entries.filter((e) => e.date === date).sort(byTime)
  const { untimed, hours } = timeline(entries, settings.firstHour, settings.lastHour)
  const incomplete = data.days.find((d) => d.date === date)?.incomplete ?? false
  const yesterday = data.diary_entries.filter((e) => e.date === addDays(date, -1))
  const chosen = entries.filter((e) => selected?.includes(e.id))

  useEffect(() => { setSelected(null) }, [date])
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 8000)
    return () => clearTimeout(t)
  }, [undo])
  useEffect(() => {
    if (settings.scrollToNow && date === localDate()) document.querySelector(`[data-hour="${new Date().getHours()}"]`)?.scrollIntoView({ block: 'center' })
  }, [date, settings.scrollToNow])

  const removed = (gone: Entry[]) => setUndo({ label: `Removed ${gone.length} food(s)`, run: () => put('diary_entries', ...gone) })
  function removeAll(list: Entry[]) {
    for (const e of list) remove('diary_entries', e.id)
    removed(list)
    setSelected(null)
  }
  const copy = (list: Entry[], to: string, time?: string) => put('diary_entries', ...copyEntries(list, to, time))

  function place(to: string, time?: string) {
    const { kind, entries: list } = target!
    if (kind === 'Copy') copy(list, to, time)
    else {
      put('diary_entries', ...moveEntries(list, to, time))
      setUndo({ label: `Moved ${list.length} food(s)`, run: () => put('diary_entries', ...list) })
    }
    setTarget(null)
    setSelected(null)
  }

  function saveAsRecipe(items: Entry[], name: string) {
    const id = crypto.randomUUID()
    put('recipes', { id, name, servings: 1 })
    put('recipe_items', ...items.map(({ name, grams, kcal, protein, carbs, fat, fiber, nutrients }) => (
      { id: crypto.randomUUID(), recipe_id: id, name, grams, kcal, protein, carbs, fat, fiber, nutrients })))
    setSelected(null)
    setNaming(null)
  }

  const iconOf = (e: Entry) => data.foods.find((x) => x.name === e.name)?.icon ?? data.recipes.find((x) => x.name === e.name)?.icon
  const toggle = (id: string) => setSelected(selected!.includes(id) ? selected!.filter((x) => x !== id) : [...selected!, id])
  const row = (e: Entry) => (
    <div className="entry" key={e.id}>
      {selected
        ? <input type="checkbox" aria-label={`Select ${e.name}`} checked={selected.includes(e.id)} onChange={() => toggle(e.id)} />
        : <time>{settings.timestamps && e.eaten_at ? f.time(e.eaten_at) : ''}</time>}
      <div className="card">
        <span className="icon" aria-hidden="true">{foodEmoji(e.name, iconOf(e))}</span>
        <button className="link" onClick={() => (selected ? toggle(e.id) : setEditing(e))}>
          <span>{e.name}{e.source === 'ai' && <em className="tag">AI estimate</em>}</span>
          {settings.foodDetails && <span className="muted small">{f.energy(e.kcal)}<Icon name="flame" /> {(['protein', 'fat', 'carbs'] as const).map((k) => `${e.nutrients?.[`missing_${k}`] ? '–' : Math.round(e[k])}${k[0].toUpperCase()}`).join(' ')}{e.grams ? ` • ${Math.round(e.grams)} g` : ''}</span>}
        </button>
        {!selected && <button className="round" aria-label={`Edit ${e.name}`} onClick={() => setEditing(e)}><Icon name="edit" /></button>}
      </div>
    </div>
  )
  const totals = (list: Entry[]) => {
    const t = sum(list)
    return (
      <span className="hourtotals">
        <span>{f.energy(t.kcal)}<b aria-label={f.eu}><Icon name="flame" /></b></span>
        <span>{marked(markOf(list, 'protein'), Math.round(t.protein))}<b>P</b></span><span>{marked(markOf(list, 'fat'), Math.round(t.fat))}<b>F</b></span><span>{marked(markOf(list, 'carbs'), Math.round(t.carbs))}<b>C</b></span>
      </span>
    )
  }
  const menu = (icon: IconName, label: string, run: () => void, disabled = false) => (
    <button className="menurow" disabled={disabled} onClick={() => { setPanel(null); run() }}><Icon name={icon} /><span>{label}</span></button>
  )
  const flip = (icon: IconName, label: string, on: boolean, set: (v: boolean) => void) => (
    <button className="menurow" role="switch" aria-checked={on} onClick={() => set(!on)}><Icon name={icon} /><span>{label}</span><span className="switch" /></button>
  )

  return (
    <>
      <div className="loghead">
        <div className="row between">
          <h1>{dayTitle(date)}</h1>
          <div className="row between">
            <button className="round" aria-label="Calendar" onClick={() => setPanel('calendar')}><Icon name="calendar" /></button>
            <button className="round" aria-label="Food Log settings" onClick={() => setPanel('settings')}><Icon name="gear" /></button>
            <button className="round" aria-label="Day options" onClick={() => setPanel('menu')}><Icon name="menu" /></button>
          </div>
        </div>
        {settings.weekBanner && <WeekStrip date={date} setDate={setDate} />}
        <TotalsHeader date={date} />
      </div>

      {untimed.length > 0 && (
        <section className="stack">
          <div className="row between"><h3>No time set</h3>{totals(untimed)}</div>
          {untimed.map(row)}
        </section>
      )}

      <div className="timeline">
        {hours.filter((h) => settings.emptyHours || h.entries.length).map(({ hour, entries }) => (
          <div className="hour" key={hour} data-hour={hour}>
            <div className={`row${settings.alignRight ? ' between' : ''}`}>
              <span className="pill">{f.time(hourTime(hour))}</span>
              {settings.addButtons && <button className="round" aria-label={`Add food at ${hourTime(hour)}`} onClick={() => onAdd(hourTime(hour))}><Icon name="plus" /></button>}
              {settings.hourlyTotals && entries.length > 0 && totals(entries)}
            </div>
            {entries.map(row)}
          </div>
        ))}
      </div>

      <Notes key={date} date={date} />
      {incomplete && <p className="muted small">Marked as not fully logged.</p>}

      {selected && (
        <div className="toolbar" aria-label="Selection">
          <span>{chosen.length} selected</span>
          <button disabled={!chosen.length} onClick={() => setTarget({ kind: 'Copy', entries: chosen })}>Copy</button>
          <button disabled={!chosen.length} onClick={() => setTarget({ kind: 'Move', entries: chosen })}>Move</button>
          <button disabled={chosen.length !== 1} onClick={() => setEditing(chosen[0])}>Edit</button>
          <button disabled={!chosen.length} onClick={() => setNaming(chosen)}>Save meal</button>
          <button disabled={!chosen.length} onClick={() => removeAll(chosen)}>Remove</button>
          <button onClick={() => setSelected(null)}>Done</button>
        </div>
      )}
      {undo && !selected && (
        <div className="toolbar" role="status"><span>{undo.label}</span><button onClick={() => { undo.run(); setUndo(null) }}>Undo</button></div>
      )}

      {panel === 'calendar' && <Calendar date={date} onClose={() => setPanel(null)} onPick={(d) => { setDate(d); setPanel(null) }} />}
      {panel === 'settings' && <LogSettingsSheet onClose={() => setPanel(null)} />}
      {panel === 'menu' && (
        <Sheet title="More" onClose={() => setPanel(null)}>
          <div>
            <button className="menurow" onClick={() => setPanel('overview')}><Icon name="doc" /><span>Nutrition overview</span></button>
            {menu('copy', 'Copy day', () => setTarget({ kind: 'Copy', entries }), !entries.length)}
            {menu('check', 'Select all', () => setSelected(entries.map((e) => e.id)), !entries.length)}
            {menu('list', 'Select foods', () => setSelected([]), !entries.length)}
            {menu('trash', 'Clear day', () => removeAll(entries), !entries.length)}
            {yesterday.length > 0 && !entries.length && menu('copy', 'Copy all of the previous day', () => copy(yesterday, date))}
            {flip('eye', 'Hide food details', !settings.foodDetails, (v) => save({ foodDetails: !v }))}
            {flip('hourglass', 'Hide empty hours', !settings.emptyHours, (v) => save({ emptyHours: !v }))}
            {flip('minus', 'I did not log everything this day', incomplete, (v) => put('days', { ...data.days.find((d) => d.date === date), date, incomplete: v }))}
          </div>
        </Sheet>
      )}
      {panel === 'overview' && <Overview date={date} onClose={() => setPanel(null)} />}
      {naming && (
        <Sheet title="Save as a meal" onClose={() => setNaming(null)}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get('name')).trim(); if (name) saveAsRecipe(naming, name) }}>
            <label>Name<input name="name" defaultValue="Meal" required autoFocus /></label>
            <button className="primary">Save meal</button>
          </form>
        </Sheet>
      )}
      {target && <DayPicker title={`${target.kind} ${target.entries.length} food(s)`} date={target.kind === 'Copy' ? localDate() : date} onDone={place} onClose={() => setTarget(null)} />}
      {editing && <EditEntry entry={editing} onClose={() => setEditing(null)} onRemoved={removed} />}
    </>
  )
}
