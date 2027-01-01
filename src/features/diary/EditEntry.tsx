import { Impact, MacroHead } from '../log/Summary'
import { filled } from '../../lib/nutrients'
import { targetOn } from '../../lib/targets'
import { Icon, type IconName } from '../nav/Icon'
import { useUnits } from '../../lib/useUnits'
import { useState, type FormEvent } from 'react'
import { copyEntries, moveEntries } from '../../lib/dayops'
import { rescale, scaleNutrients } from '../../lib/nutrients'
import { scale } from '../../lib/nutrition/macros'
import { put, remove, useStore } from '../../lib/sync/store'
import type { Entry, Food } from '../../lib/types'
import { Num, Sheet, Typed, numbers } from '../Field'

export const shareText = (e: Entry, energy = `${Math.round(e.kcal)} kcal`) =>
  `${e.name}${e.grams ? ` (${Math.round(e.grams)} g)` : ''}: ${energy}, P ${Math.round(e.protein)} g, F ${Math.round(e.fat)} g, C ${Math.round(e.carbs)} g`

export function EditEntry({ entry, onClose, onRemoved }: { entry: Entry; onClose: () => void; onRemoved: (e: Entry[]) => void }) {
  const { data } = useStore()
  const f = useUnits()
  const [draft, setDraft] = useState(entry)
  const [message, setMessage] = useState('')
  const [times, setTimes] = useState('1')

  const food = data.foods.find((f) => f.name === entry.name)
  const recipe = data.recipes.find((r) => r.name === entry.name)
  const favourite = data.favourites.find((f) => (food && f.food_id === food.id) || (recipe && f.recipe_id === recipe.id))

  // Changing the weight rescales the nutrients from the original entry.
  function changeGrams(value: string) {
    const grams = Number(value) || null
    const factor = grams && entry.grams ? grams / entry.grams : null
    setDraft({ ...draft, grams, ...(factor ? { ...scale(entry, factor), nutrients: scaleNutrients(entry.nutrients, factor) } : {}) })
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const values = numbers(e.currentTarget, 'kcal', 'protein', 'carbs', 'fat', 'fiber')
    const time = String(fields.get('time'))
    const typed = Object.fromEntries((['protein', 'carbs', 'fat'] as const).map((k) => [k, String(fields.get(k) ?? '')]))
    const next = { ...draft, ...values, kcal: f.keptKcal(values.kcal, draft.kcal), nutrients: filled(draft.nutrients, typed) }
    put('diary_entries', moveEntries([next], String(fields.get('date')), time && time !== entry.eaten_at?.slice(0, 5) ? time : undefined)[0])
    onClose()
  }

  function star() {
    if (favourite) return remove('favourites', favourite.id)
    let id = food?.id
    if (!recipe && !id) {
      // Keep the entry as a food so that it can be offered again.
      if (!entry.grams) return setMessage('Only entries with a weight can become a favourite food.')
      const per = 100 / entry.grams
      const next: Food = {
        id: crypto.randomUUID(), name: entry.name, brand: null, barcode: null, source: 'custom', serving_g: entry.grams, serving_label: null,
        ...scale(entry, per), nutrients: scaleNutrients(entry.nutrients, per),
      }
      put('foods', next)
      id = next.id
    }
    put('favourites', { id: crypto.randomUUID(), food_id: recipe ? null : id!, recipe_id: recipe?.id ?? null })
  }

  const target = targetOn(data, entry.date)
  const action = (icon: IconName, label: string, run: () => void, active?: boolean) => (
    <button type="button" aria-pressed={active} className={active ? 'active' : ''} onClick={run}><span><Icon name={icon} /></span>{label}</button>
  )

  async function share() {
    const text = shareText(entry, `${f.energy(entry.kcal)} ${f.eu}`)
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); setMessage('Copied.') }
    } catch { setMessage(text) }
  }

  return (
    <Sheet title={entry.name} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <MacroHead values={draft} />
        <div className="iconrow">
          {action('minus', 'Remove', () => { remove('diary_entries', entry.id); onRemoved([entry]); onClose() })}
          {action('heart', 'Favourite', star, !!favourite)}
          {action('share', 'Share', () => void share())}
          {action('copy', 'Duplicate', () => { put('diary_entries', ...copyEntries([entry], entry.date)); onClose() })}
        </div>
        {target && <Impact values={draft} target={target} />}
        {message && <p className="muted">{message}</p>}
        {entry.grams != null
          ? <label>Grams<Typed step="any" min="0" value={draft.grams ?? ''} onValue={(n) => changeGrams(String(n))} /></label>
          : <Num label="How many times this amount" name="times" value={times} onChange={(e) => { setTimes(e.target.value); const n = Number(e.target.value); if (n > 0) setDraft(rescale(entry, n)) }} />}
        <div className="grid">
          <label>Day<input type="date" name="date" defaultValue={entry.date} required /></label>
          <label>Time<input type="time" name="time" defaultValue={entry.eaten_at?.slice(0, 5) ?? ''} /></label>
        </div>
        <details><summary>Edit values</summary>
          <div className="grid" key={`${draft.grams}-${times}`}>
            {(['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const).map((k) => <Num key={k} name={k} label={k === 'kcal' ? f.eu : k} defaultValue={k === 'kcal' ? f.energy(draft.kcal) : draft.nutrients?.[`missing_${k}`] ? '' : draft[k]} />)}
          </div>
        </details>
        <button className="primary">Done</button>
      </form>
    </Sheet>
  )
}
