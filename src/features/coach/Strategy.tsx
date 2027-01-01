import { Icon, type IconName } from '../nav/Icon'
import { useUnits } from '../../lib/useUnits'
import { useState } from 'react'
import { trendKg } from '../../lib/expenditure'
import { currentGoal, kgPerWeek, progress } from '../../lib/goals'
import { localDate } from '../../lib/nutrition/dates'
import { put, useStore } from '../../lib/sync/store'
import { programOn, targetOn } from '../../lib/targets'
import { Num, numbers, Sheet } from '../Field'
import { checkinDue, checkinSettings } from '../../lib/checkin'
import { readPrefs } from '../../lib/prefs'
import { CheckIn } from '../strategy/CheckIn'
import { GoalSheet } from '../strategy/GoalSheet'
import { ProgramBars } from '../strategy/ProgramBars'
import { ProgramSheet } from '../strategy/ProgramSheet'

type Panel = 'goal' | 'editGoal' | 'program' | 'manual' | 'checkin' | 'menu' | 'day' | null


export function Strategy() {
  const { data } = useStore()
  const f = useUnits()
  const today = localDate()
  const [panel, setPanel] = useState<Panel>(null)
  const close = () => setPanel(null)
  const goal = currentGoal(data.goals)
  const program = programOn(data.programs, today)
  const target = targetOn(data, today)
  const kg = trendKg(data)
  const state = goal && kg ? progress(goal, kg, today) : null

  const checkin = checkinSettings(data)
  const due = checkinDue(checkin, data.programs, today)

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const rate = goal && kg ? kgPerWeek(Number(goal.percent_per_week), kg) : 0
  const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '')
  const stat = (value: string, unit: string, label: string) => <div><span><b>{value}</b> {unit}</span><span className="muted small">{label}</span></div>
  const item = (icon: IconName, label: string, to: Panel) => (
    <button className="menurow" onClick={() => setPanel(to)}><Icon name={icon} /><span>{label}</span><Icon name="next" /></button>
  )

  return (
    <>
      <div className="row between">
        <h1>Strategy</h1>
        <button className="round" aria-label="Strategy options" onClick={() => setPanel('menu')}><Icon name="menu" /></button>
      </div>
      {program && (
        <section className="checkin" aria-label="Check-in">
          <button className={`ring${due.due ? ' primary' : ''}`} style={{ '--done': `${((7 - due.daysLeft) / 7) * 100}%` } as React.CSSProperties} onClick={() => setPanel('checkin')}>
            <b>{due.due ? 'CHECK IN' : `${due.daysLeft} d`}</b><span className="small">{due.due ? 'it’s time' : 'until check-in'}</span>
          </button>
        </section>
      )}

      <h2>In Progress</h2>
      <section className="card" aria-label="Program">
        <h2>{program?.settings?.manual ? 'Manual Program' : 'Coached Program'}</h2>
        {program && <p className="muted small">{day(program.effective_date)} - Now</p>}
        {program && target && target.date === program.effective_date ? <ProgramBars days={program.days} />
          : target ? <p>{f.energy(target.kcal)} {f.eu} · P {target.protein} g · F {target.fat} g · C {target.carbs} g</p>
            : <p className="muted">No targets yet.</p>}
        <div className="row actions">
          <button onClick={() => setPanel('program')}><Icon name="reload" />New Program</button>
          {program && <button onClick={() => setPanel('program')}><Icon name="edit" />Edit Program</button>}
        </div>
      </section>

      <section className="card" aria-label="Goal">
        {goal ? (
          <>
            <h2>{goal.kind === 'gain' ? 'Weight Gain Goal' : goal.kind === 'lose' ? 'Weight Loss Goal' : 'Maintenance Goal'}</h2>
            <p className="muted small">{day(goal.start_date)} - Now{state?.finish && ` · expected ${state.finish}`}</p>
            <div className="stats">
              {stat(f.weight(Number(goal.target_kg ?? goal.start_kg)).toFixed(1), f.wu, 'Goal Weight')}
              {stat(`${sign(rate)}${f.weight(Math.abs(rate), 2).toFixed(2)}`, f.wu, 'Goal Rate')}
              {stat(`${sign(Number(goal.percent_per_week))}${Math.abs(Number(goal.percent_per_week))}`, '%', 'Goal Rate')}
            </div>
          </>
        ) : <><h2>Goal</h2><p className="muted">No goal set.</p></>}
        <div className="row actions">
          <button onClick={() => setPanel('goal')}><Icon name="plus" />New Goal</button>
          {goal && <button onClick={() => setPanel('editGoal')}><Icon name="edit" />Edit Goal</button>}
        </div>
      </section>

      {data.goals.length > 0 && (
        <section className="stack" aria-label="Goal History">
          <h2>Goal History</h2>
          {[...data.goals].sort((a, b) => b.start_date.localeCompare(a.start_date)).map((g) => (
            <div className="card history" key={g.id}>
              <span className="small">{day(g.start_date)} {g.start_date.slice(0, 4)} - {g.end_date ? day(g.end_date) : 'Now'}</span>
              <div className="row between"><b>{f.weight(Number(g.start_kg)).toFixed(1)} {f.wu}</b><span className="muted small">{g.kind === 'gain' ? 'Gain' : g.kind === 'lose' ? 'Lose' : 'Maintain'} to {f.weight(Number(g.target_kg ?? g.start_kg)).toFixed(1)} {f.wu}</span></div>
            </div>
          ))}
        </section>
      )}

      {panel === 'menu' && (
        <Sheet title="More" onClose={close}>
          <div>
            {item('plus', 'New Goal', 'goal')}
            {goal && item('edit', 'Edit Goal', 'editGoal')}
            {item('reload', 'New Program', 'program')}
            {program && item('edit', 'Edit Program', 'program')}
            {item('list', 'Set targets by hand', 'manual')}
            {item('calendar', 'Change Check-In Day', 'day')}
          </div>
        </Sheet>
      )}
      {panel === 'day' && (
        <Sheet title="Check-In Day" onClose={close}>
          <div role="radiogroup" aria-label="Check-in day">
            {DAYS.map((d, i) => (
              <button className="menurow" role="radio" aria-checked={checkin.day === i} key={d}
                onClick={() => { put('preferences', { data: { ...readPrefs(), checkin: { ...(readPrefs().checkin as object), day: i } } }); close() }}>
                <span>{d}</span><span className="radio" />
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {(panel === 'goal' || panel === 'editGoal') && <GoalSheet goal={panel === 'editGoal' ? goal : undefined} current={goal} onClose={close} />}
      {panel === 'checkin' && <CheckIn onClose={close} />}
      {panel === 'program' && <ProgramSheet onClose={close} />}
      {panel === 'manual' && (
        <Sheet title="Targets by hand" onClose={close}>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault()
            const typed = numbers(e.currentTarget, 'kcal', 'protein', 'carbs', 'fat')
            const t = { ...typed, kcal: f.keptKcal(typed.kcal, target?.kcal) }
            if (!(t.kcal > 0)) return
            // Stored as a program too, so that it replaces one started the same day.
            put('programs', { id: program?.effective_date === today ? program.id : crypto.randomUUID(), effective_date: today, diet: 'balanced', protein_level: 'moderate', settings: { manual: true }, days: Array.from({ length: 7 }, () => t) })
            put('targets', { date: today, ...t })
            close()
          }}>
            <div className="grid">{(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => <Num key={k} name={k} label={k === 'kcal' ? f.eu : k} defaultValue={k === 'kcal' && target ? f.energy(target.kcal) : target?.[k]} required />)}</div>
            <button className="primary">Save targets</button>
          </form>
        </Sheet>
      )}
    </>
  )
}
