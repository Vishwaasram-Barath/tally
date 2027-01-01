import { useState } from 'react'
import { currentExpenditure, trendKg } from '../../lib/expenditure'
import { eta, goalKind, kgPerWeek } from '../../lib/goals'
import { localDate } from '../../lib/nutrition/dates'
import { budget, floorKcal } from '../../lib/program'
import { put, useStore } from '../../lib/sync/store'
import type { Goal } from '../../lib/types'
import { useUnits } from '../../lib/useUnits'
import { Num, Typed } from '../Field'
import { Options, Ruler, StepSheet, type Step } from '../Pickers'

export function GoalSheet({ goal, current, onClose }: { goal?: Goal; current?: Goal; onClose: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const today = localDate()
  const kg = trendKg(data)
  const [kind, setKind] = useState<Goal['kind'] | undefined>(goal?.kind)
  const [start, setStart] = useState(goal ? String(f.weight(Number(goal.start_kg), 2)) : kg ? String(f.weight(kg)) : '')
  const [target, setTarget] = useState(goal?.target_kg != null ? String(f.weight(Number(goal.target_kg), 2)) : '')
  const [percent, setPercent] = useState(Math.abs(Number(goal?.percent_per_week || 0.5)))
  const from = f.keptKg(Number(start), goal?.start_kg)
  const to = kind === 'maintain' ? from : f.keptKg(Number(target), goal?.target_kg)
  const signed = kind === 'lose' ? -percent : kind === 'gain' ? percent : 0
  const finish = from && to && signed ? eta(kg ?? from, to, signed, today) : null
  const expenditure = currentExpenditure(data, today).kcal
  const plan = expenditure && from ? budget(expenditure, kgPerWeek(signed, kg ?? from), floorKcal('standard')) : null
  const weekly = f.weight(Math.abs(kgPerWeek(signed, kg ?? from)), 2).toFixed(2)
  const min = f.weight(20), max = f.weight(400)
  const inRange = (v: number) => v >= 20 && v <= 400
  const title = kind === 'maintain' ? 'Maintain' : kind === 'gain' ? 'Gain' : 'Lose'

  function save() {
    // A new goal closes the one before it, which stays in the history.
    if (!goal && current) put('goals', { ...current, end_date: today })
    put('goals', {
      id: goal?.id ?? crypto.randomUUID(), kind: goalKind(from, to), start_date: goal?.start_date ?? today, end_date: null,
      start_kg: from, target_kg: to, percent_per_week: signed,
    })
    onClose()
  }

  const startField = <label>Starting weight ({f.wu})<Typed name="start_kg" step="0.1" min={min} max={max} value={start} onValue={(n) => setStart(n ? String(n) : '')} /></label>
  const right = kind === 'maintain' || (kind === 'gain' ? to > from + 0.25 : to > 0 && to < from - 0.25)
  const steps: Step[] = [
    { title: 'What is your goal?', done: !!kind, body: <Options value={kind} onPick={setKind}
      options={[['lose', 'Lose weight', undefined, 'down'], ['maintain', 'Maintain', undefined, 'level'], ['gain', 'Gain weight', undefined, 'up']]} /> },
    ...(kind === 'maintain' ? [{ title: 'What are you maintaining?', done: inRange(from), body: <>
      {startField}
      <Ruler label="Starting weight ruler" value={Number(start) || undefined} start={kg ? f.weight(kg) : f.weight(70)} min={min} max={max} onChange={(v) => setStart(String(v))} />
    </> }] : [{ title: 'What is your target weight?', done: inRange(from) && inRange(to) && right, body: <>
      {startField}
      <label>Goal weight ({f.wu})<Typed name="target_kg" step="0.1" min={min} max={max} value={target} onValue={(n) => setTarget(n ? String(n) : '')} /></label>
      <Ruler label="Goal weight ruler" value={Number(target) || undefined} start={Number(start) || f.weight(70)} min={min} max={max} onChange={(v) => setTarget(String(v))} />
      {!!target && !right && <p className="error small">A goal to {kind} needs a weight {kind === 'gain' ? 'above' : 'below'} the starting weight.</p>}
      <h2>What is your target goal rate?</h2>
      <Num label="Change per week (% of weight)" name="percent" min="0.05" max="1" step="0.05" value={percent} onChange={(e) => setPercent(Number(e.target.value))} />
      <input type="range" aria-label="Goal rate slider" min="0.05" max="1" step="0.05" value={percent} onChange={(e) => setPercent(Number(e.target.value))} />
      <p className="muted small">{weekly} {f.wu} a week · recommended {kind === 'gain' ? '0.1 to 0.5' : '0.25 to 0.75'}%</p>
    </> }]),
    { title: 'Goal summary', done: !!kind && inRange(from) && inRange(to) && right && percent > 0 && percent <= 1, body: <div className="stack" aria-label="Goal summary">
      <div className="card row between"><b>{title}</b><span>{f.weight(from)} {f.wu} » {f.weight(to)} {f.wu}</span></div>
      {signed !== 0 && <div className="card"><b>Goal rate</b><span className="muted small">{signed > 0 ? '+' : '−'}{percent}% of body weight a week, {weekly} {f.wu} now.</span></div>}
      {plan && <div className="card"><b>Initial daily budget: {f.energy(plan.kcal)} {f.eu}</b><span className="muted small">{plan.held ? 'Held at the calorie floor, so the goal rate will not be reached.' : 'From your current expenditure. The weekly check-in adjusts it.'}</span></div>}
      {finish && <div className="card"><b>Estimated end date: {finish}</b><span className="muted small">If the pace holds.</span></div>}
      <p className="muted small">After changing the goal, edit the program so the targets follow it.</p>
    </div> },
  ]

  return <StepSheet title={goal ? 'Edit goal' : 'Set New Goal'} steps={steps} finish="Save goal" onFinish={save} onClose={onClose} />
}
