import { useState } from 'react'
import { currentExpenditure, trendKg } from '../../lib/expenditure'
import { currentGoal, kgPerWeek } from '../../lib/goals'
import { localDate } from '../../lib/nutrition/dates'
import { budget, DEFAULT_CHOICES, floorKcal, PROTEIN_PER_KG, week, type Choices } from '../../lib/program'
import { put, useStore } from '../../lib/sync/store'
import { programOn } from '../../lib/targets'
import type { Diet, ProteinLevel } from '../../lib/types'
import { useUnits } from '../../lib/useUnits'
import { Options, StepSheet, type Option, type Step } from '../Pickers'
import { ProgramBars } from './ProgramBars'

const DIETS: Option<Diet>[] = [
  ['balanced', 'Balanced', 'A standard split of carbs and fat.', 'balance'], ['low_fat', 'Low-fat', 'Less fat, leaving more for carbs and protein.', 'leaf'],
  ['low_carb', 'Low-carb', 'Fewer carbs, leaving more for fat and protein.', 'drop'], ['keto', 'Keto', 'Carbs held very low; fat takes the rest.', 'egg'],
]
const LEVELS = [['low', 'Low', 'bars0'], ['moderate', 'Moderate', 'bars1'], ['high', 'High', 'bars2'], ['extra_high', 'Extra high', 'bars3']] as const
const UNCHANGED = 'Saved with the program; it does not change the numbers.'

export function ProgramSheet({ onClose }: { onClose: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const today = localDate()
  const existing = programOn(data.programs, today)
  const [choices, setChoices] = useState<Choices>(() => ({
    ...DEFAULT_CHOICES, ...(existing?.settings as Partial<Choices> | undefined),
    ...(existing ? { diet: existing.diet, protein: existing.protein_level } : {}),
  }))
  const [shift, setShift] = useState(() => choices.highDays.length > 0)
  const set = (change: Partial<Choices>) => setChoices({ ...choices, ...change })

  const estimate = currentExpenditure(data, today)
  const kg = trendKg(data)
  const goal = currentGoal(data.goals)
  const rate = goal && kg ? kgPerWeek(Number(goal.percent_per_week), kg) : 0
  const plan = estimate.kcal && kg ? budget(estimate.kcal, rate, floorKcal(choices.floor)) : null
  const days = plan && kg ? week(plan.kcal, kg, choices) : null

  function save() {
    const id = existing?.effective_date === today ? existing.id : crypto.randomUUID()
    const { diet, protein, ...settings } = choices
    put('programs', { id, effective_date: today, diet, protein_level: protein, settings: { ...settings, expenditure: estimate.kcal }, days: days! })
    // The connector reads this table.
    put('targets', { date: today, ...days![0], kcal: plan!.kcal })
    onClose()
  }

  const source = estimate.source === 'measured' ? 'from your logs' : estimate.source === 'fixed' ? 'fixed' : estimate.source === 'typed' ? 'your estimate' : 'formula estimate'
  const steps: Step[] = [
    { title: 'What is your preferred diet?', body: <Options value={choices.diet} options={DIETS} onPick={(diet) => set({ diet })} /> },
    { title: 'What calorie floor do you prefer?', body: <Options value={choices.floor} onPick={(floor) => set({ floor })} options={[
      ['standard', 'Standard', `Never below ${f.energy(floorKcal('standard'))} ${f.eu}.`, 'star'], ['low', 'Lower', `Never below ${f.energy(floorKcal('low'))} ${f.eu}. Very low intakes need medical advice.`, 'alert']]} /> },
    { title: 'What training will you do during this program?', body: <Options value={choices.training} onPick={(training) => set({ training })} options={[
      ['none', 'None', 'No regular training.', 'rest'], ['lifting', 'Lifting', UNCHANGED, 'dumbbell'], ['cardio', 'Cardio', UNCHANGED, 'run'], ['both', 'Both', UNCHANGED, 'both']]} /> },
    { title: 'How would you like to spread calories over the week?', body: <>
      <Options value={shift ? 'shift' : 'even'} onPick={(v) => { setShift(v === 'shift'); if (v === 'even') set({ highDays: [] }) }} options={[
        ['even', 'Distribute evenly', 'The same target every day.', 'even'], ['shift', 'Shift targets', 'More on the days you choose; the weekly average stays the same.', 'waves']]} />
      {shift && (
        <div className="row units" role="group" aria-label="Higher-calorie days">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d, i) => {
            const on = choices.highDays.includes(i)
            return <button type="button" key={d} className={on ? 'active' : ''} aria-pressed={on} onClick={() => set({ highDays: on ? choices.highDays.filter((x) => x !== i) : [...choices.highDays, i] })}>{d}</button>
          })}
        </div>
      )}
    </> },
    { title: 'What is your preferred protein intake?', body: <Options<ProteinLevel> value={choices.protein} onPick={(protein) => set({ protein })}
      options={LEVELS.map(([v, label, icon]): Option<ProteinLevel> => [v, label, `About ${f.perWeight(PROTEIN_PER_KG[v])}.`, icon])} /> },
    { title: days ? 'Your program is ready' : 'Not enough to work from', done: !!days, body: days && plan ? (
      <>
        <ProgramBars days={days} />
        <h2>How was it designed?</h2>
        <ol className="stages designed">
          {[
            ['Expenditure', `${f.energy(estimate.kcal!)} ${f.eu}, ${source}.`],
            ['Average target', `${f.energy(plan.kcal)} ${f.eu}: expenditure ${rate >= 0 ? '+' : '−'} ${f.energy(Math.abs(plan.kcal - estimate.kcal!))} for your goal.`],
            ['Protein', `${f.perWeight(PROTEIN_PER_KG[choices.protein])} of body weight.`],
            ['Diet', `${DIETS.find(([v]) => v === choices.diet)![1]}: the rest is split between carbs and fat.`],
          ].map(([name, text], i) => <li key={name} className="on"><span className="dot">{i + 1}</span><span><b>{name}</b><span className="muted small">{text}</span></span></li>)}
        </ol>
        {plan.held && <p className="small error">Held at the calorie floor, so the goal rate will not be reached.</p>}
      </>
    ) : <p className="muted">Log a weight and fill in your profile under More, so that expenditure can be estimated.</p> },
  ]

  return <StepSheet title={existing ? 'Edit Coached Program' : 'Set New Program'} steps={steps} finish="Save program" onFinish={save} onClose={onClose} />
}
