import { useState, type FormEvent, type ReactNode } from 'react'
import { currentExpenditure, DEFAULT_PROFILE, expenditureSettings, formulaUsed, startingEstimate, trendKg, type ExpenditureSettings } from '../../lib/expenditure'
import { localDate } from '../../lib/nutrition/dates'
import { activityFactor } from '../../lib/onboarding'
import { readPrefs } from '../../lib/prefs'
import { put, useStore } from '../../lib/sync/store'
import { useUnits } from '../../lib/useUnits'
import { Num, Sheet, Typed } from '../Field'
import { Options, type Option } from '../Pickers'
import { WeightCard } from '../weight/WeightCard'

type Field = 'method' | 'startDate' | 'formula' | 'mode' | 'activity' | 'sessions' | 'athlete'
type Part = 'activity' | 'sessions' | 'athlete'
const PARTS: Record<Part, Option[]> = {
  activity: [['sedentary', 'Sedentary', 'Under 5,000 steps a day'], ['moderate', 'Moderate', '5,000 to 15,000 steps'], ['very', 'Very active', 'Over 15,000 steps']],
  sessions: [['0', 'None'], ['1-3', '1–3 sessions / week'], ['4-6', '4–6 sessions / week'], ['7+', '7+ sessions / week']],
  athlete: [['regular', 'Regular exerciser'], ['athlete', 'Athlete'], ['pro', 'Professional']],
}

export function ExpenditureSheet({ onClose }: { onClose: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const s = expenditureSettings(data)
  const answers = (readPrefs().onboarding ?? {}) as Record<string, string>
  const parts: Record<Part, string> = { activity: answers.activity ?? 'moderate', sessions: answers.sessions ?? '0', athlete: answers.athlete ?? 'regular' }
  const [editing, setEditing] = useState<Field | null>(null)
  const kg = trendKg(data)
  const today = localDate()
  const formula = kg ? startingEstimate(data, kg, today) : null
  const done = () => setEditing(null)
  const save = (change: Partial<ExpenditureSettings>) => { put('preferences', { data: { ...readPrefs(), expenditure: { ...s, ...change } } }); done() }

  /** The factor is worked out again only when one of its parts changes, so a factor set elsewhere is not lost. */
  function savePart(key: Part, value: string) {
    const next = { ...parts, [key]: value }
    if (value !== parts[key]) put('profiles', { ...DEFAULT_PROFILE, ...data.profiles[0], activity: activityFactor(next) })
    put('preferences', { data: { ...readPrefs(), onboarding: { ...answers, ...next } } })
    done()
  }

  const row = (field: Field, title: string, value: ReactNode) => (
    <div className="item" key={field}>
      <span><b>{title}</b><br /><span className="muted small">{value}</span></span>
      <button aria-label={`Edit ${title}`} onClick={() => setEditing(field)}>Edit</button>
    </div>
  )
  const label = (key: Part) => PARTS[key].find(([v]) => v === parts[key])?.[1]

  return (
    <Sheet title="Expenditure" onClose={onClose} full>
      <h2>Initial Estimate</h2>
      <div className="card">
        {row('method', 'Estimation Method', s.start != null ? `Manual: ${f.energy(s.start)} ${f.eu}` : 'Default')}
        {row('startDate', 'Calculation Start Date', s.startDate ?? 'Default')}
        {row('formula', 'BMR Equation', `${formulaUsed(s) === 'cunningham' ? 'Cunningham' : s.formula === 'cunningham' ? 'Cunningham needs body fat, so Mifflin-St Jeor is used' : 'Mifflin-St Jeor'} · ${formula == null ? (kg ? 'needs sex, birth year and height' : 'needs a weigh-in') : `estimates ${f.energy(formula)} ${f.eu}`}`)}
      </div>
      <h2>Expenditure Calculation</h2>
      <div className="card">{row('mode', 'Calculation Mode', s.mode === 'fixed' ? `Static: ${f.energy(s.fixed ?? 0)} ${f.eu}` : 'Dynamic')}</div>
      <h2>BMR Impacting Variables</h2>
      <div className="card">
        {row('activity', 'Activity', label('activity'))}
        {row('sessions', 'Exercise', label('sessions'))}
        {row('athlete', 'Athletic Pursuits', label('athlete'))}
      </div>
      <p className="muted small">Weight history: {data.weights.length} weigh-ins{kg ? `, trend ${f.weight(kg).toFixed(1)} ${f.wu}` : ''}.</p>
      <WeightCard />

      {editing === 'method' && <Value title="Estimation Method" onClose={done} stored={s.start}
        options={[['default', 'Default', 'A formula and your activity give the first estimate.'], ['manual', 'Manual', 'Use your own first estimate.']]}
        now={s.start != null ? 'manual' : 'default'} needs="manual" onSave={(_, kcal) => save({ start: kcal })} />}
      {editing === 'mode' && <Value title="Calculation Mode" onClose={done} stored={s.fixed}
        options={[['dynamic', 'Dynamic (recommended)', 'Follows what you log and weigh.'], ['fixed', 'Static', 'Stays at one value and pauses updates. Blank keeps today’s.']]}
        now={s.mode} needs="fixed" onSave={(mode, kcal) => save(mode === 'fixed'
          ? { mode: 'fixed', fixed: kcal ?? currentExpenditure(data, today).kcal ?? undefined }
          : { mode: 'dynamic' })} />}
      {editing === 'startDate' && (
        <Sheet title="Calculation Start Date" onClose={done}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); save({ startDate: String(new FormData(e.currentTarget).get('startDate')) || undefined }) }}>
            <label>Earlier logs are ignored<input type="date" name="startDate" defaultValue={s.startDate ?? ''} max={today} /></label>
            <button className="primary">Save</button>
            <button type="button" onClick={() => save({ startDate: undefined })}>Reset to Default</button>
          </form>
        </Sheet>
      )}
      {editing === 'formula' && (
        <Sheet title="BMR Equation" onClose={done}>
          {/* Stays open for the body fat that Cunningham needs. */}
          <Options value={s.formula} onPick={(v) => put('preferences', { data: { ...readPrefs(), expenditure: { ...s, formula: v } } })}
            options={[['mifflin', 'Mifflin-St Jeor', 'From sex, age, height and weight.'], ['cunningham', 'Cunningham', 'From lean mass; needs body fat.']]} />
          <label>Body fat %<Typed name="bodyFat" min="0" max="70" value={s.bodyFat ?? ''} onValue={(n) => put('preferences', { data: { ...readPrefs(), expenditure: { ...s, bodyFat: n || undefined } } })} /></label>
          <button className="primary" onClick={done}>Done</button>
        </Sheet>
      )}
      {(editing === 'activity' || editing === 'sessions' || editing === 'athlete') && (
        <Sheet title={editing === 'activity' ? 'Activity' : editing === 'sessions' ? 'Exercise' : 'Athletic Pursuits'} onClose={done}>
          <Options value={parts[editing]} options={PARTS[editing]} onPick={(v) => savePart(editing, v)} />
        </Sheet>
      )}
    </Sheet>
  )
}

/** A choice of two, one of which takes an energy value. */
function Value<T extends string>({ title, options, now, needs, stored, onSave, onClose }: {
  title: string; options: Option<T>[]; now: T; needs: T; stored?: number; onSave: (choice: T, kcal?: number) => void; onClose: () => void
}) {
  const f = useUnits()
  const [choice, setChoice] = useState(now)
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const typed = Number(new FormData(e.currentTarget).get('value')) || undefined
    onSave(choice, choice === needs && typed != null ? f.keptKcal(typed, stored) : undefined)
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Options value={choice} options={options} onPick={setChoice} />
        {choice === needs && <Num label={`Value (${f.eu})`} name="value" defaultValue={stored != null ? f.energy(stored) : ''} />}
        <button className="primary">Save</button>
      </form>
    </Sheet>
  )
}
