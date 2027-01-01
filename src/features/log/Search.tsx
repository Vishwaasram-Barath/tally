import { usePref } from '../../lib/prefs'
import { useState } from 'react'
import { searchOff, searchUsda, type FoundFood } from '../../lib/foodapi'
import { fromFood, fromRecipe, inUsualUnit, type PlateItem } from '../../lib/plate'
import { again, frequent, picks, recent } from '../../lib/search'
import { useStore } from '../../lib/sync/store'
import { FoodRow } from './FoodRow'

function Group({ title, children }: { title: string; children: React.ReactNode[] }) {
  const [all, setAll] = useState(false)
  if (!children.length) return null
  return (
    <section className="stack">
      <h3>{title}</h3>
      {all ? children : children.slice(0, 5)}
      {!all && children.length > 5 && <button onClick={() => setAll(true)}>See more {title.toLowerCase()}</button>}
    </section>
  )
}

export function Search({ time, onOpen, onAdd, onCreate, action }: { time: string; onOpen: (i: PlateItem) => void; onAdd: (i: PlateItem) => void; onCreate: () => void; action: React.ReactNode }) {
  const { data } = useStore()
  const [query, setQuery] = useState('')
  const [online, setOnline] = useState<{ usda: FoundFood[]; off: FoundFood[] }>({ usda: [], off: [] })
  const [message, setMessage] = useState('')
  const [branded, setBranded] = useState(false)
  const [off, setOff] = useState(true)
  const q = query.trim().toLowerCase()
  const matches = (name: string) => name.toLowerCase().includes(q)
  const apiKey = data.profiles[0]?.usda_api_key
  const entries = data.diary_entries
  const [usual] = usePref<Record<string, string>>('usualUnit', {})
  const foodItem = (f: Parameters<typeof fromFood>[0]) => inUsualUnit(fromFood(f), usual)

  const row = (key: string, item: PlateItem, detail?: string) => <FoodRow key={key} item={item} detail={detail} onOpen={onOpen} onAdd={onAdd} />
  const foodRow = (f: (typeof data.foods)[number]) => row(f.id, foodItem(f), f.brand ?? undefined)
  const recipeRow = (r: (typeof data.recipes)[number]) => row(r.id, fromRecipe(r, data.recipe_items.filter((i) => i.recipe_id === r.id)), 'Recipe')
  const logged = (list: typeof entries) => list.filter((e) => matches(e.name)).slice(0, 20).map((e) => row(e.id, again(e, data.foods)))

  const favourites = [
    ...data.foods.filter((f) => data.favourites.some((v) => v.food_id === f.id) && matches(f.name)).map(foodRow),
    ...data.recipes.filter((r) => data.favourites.some((v) => v.recipe_id === r.id) && matches(r.name)).map(recipeRow),
  ]
  const foods = data.foods.filter((f) => matches(f.name) || (f.brand && matches(f.brand))).sort((a, b) => a.name.localeCompare(b.name))

  async function searchOnline() {
    setMessage('Searching…')
    const jobs = await Promise.allSettled([apiKey ? searchUsda(q, apiKey, branded) : Promise.resolve([]), off ? searchOff(q) : Promise.resolve([])])
    const [usda, fromOff] = jobs.map((j) => (j.status === 'fulfilled' ? j.value : []))
    setOnline({ usda, off: fromOff })
    const failed = jobs.flatMap((j) => (j.status === 'rejected' ? [(j.reason as Error).message] : []))
    setMessage(failed.join(' ') || (usda.length + fromOff.length ? '' : 'No online results.'))
  }

  return (
    <div className="stack grow">
      {!q && !entries.length && !favourites.length && <div className="card"><b>No history yet</b><span className="muted">Search for foods below</span></div>}
      <Group title="Favourites">{favourites}</Group>
      {!q && <Group title={`Picks for ${time.slice(0, 2)}:00`}>{logged(picks(entries, time))}</Group>}
      {q && <Group title="Recipes">{data.recipes.filter((r) => matches(r.name)).map(recipeRow)}</Group>}
      {q && <Group title="Your foods">{foods.map(foodRow)}</Group>}
      <Group title="Recent">{logged(recent(entries))}</Group>
      {!q && <Group title="Frequent">{logged(frequent(entries))}</Group>}
      {q.length > 1 && (
        <div className="stack">
          <div className="row">
            <label className="check"><input type="checkbox" checked={branded} onChange={(e) => setBranded(e.target.checked)} />USDA branded</label>
            <label className="check"><input type="checkbox" checked={off} onChange={(e) => setOff(e.target.checked)} />Open Food Facts</label>
          </div>
          <button onClick={searchOnline}>Search online for “{query.trim()}”</button>
          {!apiKey && <p className="muted small">Add a free USDA API key on the Account page under More to include USDA foods.</p>}
        </div>
      )}
      {message && <p className="muted">{message}</p>}
      <Group title="USDA">{online.usda.map((f, i) => row(`usda-${i}`, foodItem(f), f.brand ?? 'USDA'))}</Group>
      <Group title="Open Food Facts">{online.off.map((f, i) => row(`off-${i}`, foodItem(f), f.brand ?? 'Open Food Facts'))}</Group>
      <button onClick={onCreate}>New food</button>
      <div className="logbar">
        <input type="search" aria-label="Search foods" placeholder="Search for a food" value={query} autoFocus
          onChange={(e) => { setQuery(e.target.value); setOnline({ usda: [], off: [] }); setMessage('') }} />
        {action}
      </div>
    </div>
  )
}
