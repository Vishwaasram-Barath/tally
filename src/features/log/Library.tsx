import { Icon } from '../nav/Icon'
import { usePref } from '../../lib/prefs'
import { useState } from 'react'
import { fromFood, fromRecipe, inUsualUnit, type PlateItem } from '../../lib/plate'
import { arrange, type Sort } from '../../lib/recipe'
import { useStore } from '../../lib/sync/store'
import type { Food, Recipe } from '../../lib/types'
import { FoodRow } from './FoodRow'

type Shelf = 'recipes' | 'foods' | 'favourites'

export function Library({ onOpen, onAdd, onCreate, action }: { onOpen: (i: PlateItem) => void; onAdd: (i: PlateItem) => void; onCreate: () => void; action: React.ReactNode }) {
  const { data } = useStore()
  const [shelf, setShelf] = useState<Shelf>('recipes')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<Sort>('created')
  const [usual] = usePref<Record<string, string>>('usualUnit', {})
  const used = new Map<string, number>()
  for (const e of data.diary_entries) used.set(e.name, (used.get(e.name) ?? 0) + 1)
  const starred = shelf === 'favourites'
  const recipes = shelf === 'foods' ? [] : arrange(data.recipes.filter((r) => !starred || data.favourites.some((f) => f.recipe_id === r.id)), filter, sort, used)
  const foods = shelf === 'recipes' ? [] : arrange(data.foods.filter((x) => !starred || data.favourites.some((f) => f.food_id === x.id)), filter, sort, used)
  const row = (key: string, item: PlateItem, detail?: string) => <FoodRow key={key} item={item} detail={detail} onOpen={onOpen} onAdd={onAdd} />
  const recipeRow = (r: Recipe) => row(r.id, fromRecipe(r, data.recipe_items.filter((i) => i.recipe_id === r.id)), 'Recipe')
  const foodRow = (f: Food) => row(f.id, inUsualUnit(fromFood(f), usual), f.brand ?? undefined)
  const empty = shelf === 'favourites' ? ['No favourites yet', 'Tap the heart on a food to keep it here'] : [`No ${shelf} yet`, shelf === 'foods' ? 'Use the + above to add foods' : 'Make recipes under More, or save logged foods as a meal']
  return (
    <div className="stack grow">
      <div className="row between">
        <div className="segmented">
          {(['recipes', 'foods', 'favourites'] as Shelf[]).map((s) => <button key={s} aria-label={s[0].toUpperCase() + s.slice(1)} className={shelf === s ? 'active' : ''} aria-pressed={shelf === s} onClick={() => setShelf(s)}>{s === 'favourites' ? <Icon name="heart" /> : s[0].toUpperCase() + s.slice(1)}</button>)}
        </div>
        <button className="round" aria-label="New food" onClick={onCreate}><Icon name="plus" /></button>
      </div>
      <label className="sortline">Sort
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="created">Created</option><option value="name">Name</option><option value="used">Most used</option>
        </select>
      </label>
      {recipes.map(recipeRow)}
      {foods.map(foodRow)}
      {!recipes.length && !foods.length && <div className="card"><b>{empty[0]}</b><span className="muted">{empty[1]}</span></div>}
      <div className="logbar">
        <input aria-label="Filter the library" placeholder={`Filter ${shelf}`} value={filter} onChange={(e) => setFilter(e.target.value)} />
        {action}
      </div>
    </div>
  )
}
