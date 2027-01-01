import { Typed } from '../Field'
import { Options, Progress, Question, Ruler, Stages, Wheel, type Option } from '../Pickers'
import { useUnits } from '../../lib/useUnits'
import { useState, type ReactNode } from 'react'
import { estimateFor, planFrom, profileFrom, type Answers } from '../../lib/onboarding'
import { localDate } from '../../lib/nutrition/dates'
import { DEFAULT_CHOICES, floorKcal, PROTEIN_PER_KG, type Choices } from '../../lib/program'
import { readPrefs } from '../../lib/prefs'
import { currentGoal, kgPerWeek } from '../../lib/goals'
import { put, useStore } from '../../lib/sync/store'
import { programOn } from '../../lib/targets'
import { ProgramBars } from '../strategy/ProgramBars'
import { BodyShape, FAT_LEVELS } from './BodyShape'

const LEVELS: Option[] = [['none', 'None', undefined, 'bars0'], ['beginner', 'Beginner', 'Up to 1 year', 'bars1'], ['intermediate', 'Intermediate', '1 to 4 years', 'bars2'], ['advanced', 'Advanced', 'More than 4 years', 'bars3']]
const MONTHS: [number, string][] = Array.from({ length: 12 }, (_, i) => [i + 1, new Date(Date.UTC(2000, i)).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })])
const range = (from: number, to: number, text: (n: number) => string = String): [number, string][] => Array.from({ length: to - from + 1 }, (_, i) => [from + i, text(from + i)])
const STAGES = ['Basics', 'Goal', 'Program']
const ABOUT = [
  'We start with you and your metabolism. This is the backbone of your program.',
  'Say where you want your weight to go, and how fast.',
  'Share your diet preferences and training habits to shape the program.',
]

interface Step { stage: number; title: string; done: boolean; body: ReactNode; hint?: string }

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const today = localDate()
  const [a, setA] = useState<Answers>({ choices: DEFAULT_CHOICES })
  const [index, setIndex] = useState(0)
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>(f.units.height)
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>(f.wu)
  const [editing, setEditing] = useState(false)
  const [explain, setExplain] = useState(false)
  /** Stages whose introduction has been read. */
  const [seen, setSeen] = useState(-1)
  const set = (change: Partial<Answers>) => setA((old) => ({ ...old, ...change }))
  const choose = (change: Partial<Choices>) => set({ choices: { ...a.choices, ...change } })

  const cards = (value: string | undefined, options: Option[], pick: (v: string) => void) => <Options value={value} options={options} onPick={pick} />
  const toggle = <T extends string>(value: T, options: T[], pick: (v: T) => void) => (
    <div className="row tabs">{options.map((o) => <button key={o} className={value === o ? 'active' : ''} onClick={() => pick(o)}>{o}</button>)}</div>
  )
  const pounds = weightUnit === 'lb'
  const shown = (kg: number, digits = 1) => (pounds ? kg * 2.20462 : kg).toFixed(digits)
  const shownWeight = (kg: number | undefined) => (kg ? Math.round((pounds ? kg * 2.20462 : kg) * 10) / 10 : '')
  const weightInput = (label: string, kg: number | undefined, pick: (kg: number) => void) => (
    <div className="stack">
      {toggle(weightUnit, ['kg', 'lb'], (unit) => { setWeightUnit(unit); f.setUnits({ weight: unit }) })}
      <label>{label} ({weightUnit})
        <Typed step="0.1" value={shownWeight(kg)} onValue={(n) => pick(n / (pounds ? 2.20462 : 1))} />
      </label>
      <Ruler label={`${label} ruler`} value={shownWeight(kg) || undefined} start={shownWeight(a.kg) || (pounds ? 150 : 70)} min={pounds ? 44 : 20} max={pounds ? 880 : 400}
        onChange={(v) => pick(v / (pounds ? 2.20462 : 1))} />
    </div>
  )
  const [year, month, dayOfMonth] = (a.birthDate || '').split('-').map(Number)
  const thisYear = Number(today.slice(0, 4))
  /** Changing one drum keeps the other two, or their starting values. */
  const born = (change: { y?: number; m?: number; d?: number }) => {
    const y = change.y ?? (year || 2000), m = change.m ?? (month || 6)
    const d = Math.min(change.d ?? (dayOfMonth || 15), new Date(Date.UTC(y, m, 0)).getUTCDate())
    set({ birthDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` })
  }
  const estimate = a.sex && a.birthDate && a.heightCm && a.kg ? estimateFor(a, today) : null
  const ready = !!(estimate && a.kg && a.goal)
  const plan = ready ? planFrom(a, today) : null

  const ask = (stage: number, title: string, done: boolean, body: ReactNode, hint?: string): Step => ({ stage, title, done, body, hint })
  const steps: Step[] = [
    ask(0, 'What is your sex?', !!a.sex, cards(a.sex, [['female', 'Female', undefined, 'female'], ['male', 'Male', undefined, 'male']], (v) => set({ sex: v as Answers['sex'] }))),
    ask(0, 'When were you born?', !!a.birthDate && a.birthDate < today && a.birthDate > '1900-01-01',
      <div className="wheels">
        <Wheel label="Birth month" options={MONTHS} value={month || undefined} start={6} onChange={(m) => born({ m })} />
        <Wheel label="Birth day" options={range(1, new Date(Date.UTC(year || 2000, month || 6, 0)).getUTCDate())} value={dayOfMonth || undefined} start={15} onChange={(d) => born({ d })} />
        <Wheel label="Birth year" options={range(1901, thisYear)} value={year || undefined} start={2000} onChange={(y) => born({ y })} />
      </div>, 'Scroll or tap to choose.'),
    ask(0, 'How tall are you?', !!a.heightCm && a.heightCm >= 50 && a.heightCm <= 260, <div className="stack">
      {toggle(heightUnit, ['cm', 'ft'], (unit) => { setHeightUnit(unit); f.setUnits({ height: unit }) })}
      {heightUnit === 'cm'
        ? <Wheel label="Height (cm)" options={range(50, 260, (n) => `${n} cm`)} value={a.heightCm ? Math.round(a.heightCm) : undefined} start={170} onChange={(n) => set({ heightCm: n })} />
        : <Wheel label="Height (feet and inches)" options={range(20, 102, (n) => `${Math.floor(n / 12)} ft ${n % 12} in`)} value={a.heightCm ? Math.round(a.heightCm / 2.54) : undefined} start={67} onChange={(n) => set({ heightCm: n * 2.54 })} />}
    </div>),
    ask(0, 'What do you weigh?', !!a.kg && a.kg >= 20 && a.kg <= 400, weightInput('Weight', a.kg, (kg) => set({ kg }))),
    ask(0, `Have you ever weighed more than you do now (by over about ${pounds ? '2 lb' : '1 kg'})?`, !!a.heavierBefore,
      cards(a.heavierBefore, [['yes', 'Yes', undefined, 'yes'], ['no', 'No', undefined, 'close'], ['unsure', 'Not sure', undefined, 'question']], (v) => set({ heavierBefore: v }))),
    ask(0, 'How has your weight trended for the past few weeks?', !!a.trend,
      cards(a.trend, [['losing', 'Losing', undefined, 'down'], ['gaining', 'Gaining', undefined, 'up'], ['stable', 'Stable', undefined, 'level'], ['unsure', 'Not sure', undefined, 'question']], (v) => set({ trend: v }))),
    ask(0, 'What is your body fat level?', a.bodyFat != null, <div className="shapes">
      {FAT_LEVELS.map(([label, middle], i) => (
        <button key={label} className={a.bodyFat === middle ? 'active' : ''} aria-pressed={a.bodyFat === middle} onClick={() => set({ bodyFat: middle })}><BodyShape level={i} female={a.sex === 'female'} />{label}</button>
      ))}
    </div>, 'Judge by eye, and don’t worry about being exact.'),
    ask(0, 'How often do you exercise?', !!a.sessions, cards(a.sessions, [['0', '0 sessions / week', undefined, 'bars0'], ['1-3', '1–3 sessions / week', undefined, 'bars1'], ['4-6', '4–6 sessions / week', undefined, 'bars2'], ['7+', '7+ sessions / week', undefined, 'bars3']], (v) => set({ sessions: v })),
      'Count sport, cardio and strength training sessions.'),
    ask(0, 'How active are you outside exercise?', !!a.activity,
      cards(a.activity, [['sedentary', 'Sedentary', 'Under 5,000 steps a day', 'sofa'], ['moderate', 'Moderate', '5,000 to 15,000 steps', 'walk'], ['very', 'Very active', 'Over 15,000 steps', 'run']], (v) => set({ activity: v }))),
    ask(0, 'How much lifting experience do you have?', !!a.lifting, cards(a.lifting, LEVELS, (v) => set({ lifting: v }))),
    ask(0, 'How much cardio experience do you have?', !!a.cardio, cards(a.cardio, LEVELS, (v) => set({ cardio: v }))),
    ask(0, 'Which describes you?', !!a.athlete, cards(a.athlete, [['regular', 'Regular exerciser', undefined, 'walk'], ['athlete', 'Athlete', undefined, 'medal'], ['pro', 'Professional', undefined, 'trophy']], (v) => set({ athlete: v }))),
    ask(0, 'Your estimated expenditure', !!estimate, <div className="stack">
      <p className="card">You burn about <b>{estimate == null ? '' : f.energy(estimate)} {f.eu}</b> a day.</p>
      {editing && <label>Your own estimate ({f.eu})<Typed inputMode="numeric" value={a.typedExpenditure ? f.energy(a.typedExpenditure) : ''} onValue={(n) => set({ typedExpenditure: f.toKcal(n) || undefined })} /></label>}
      {explain && <p className="card small">A standard resting-energy formula from your sex, age, height and weight, multiplied for your daily activity and exercise. Your own logs replace it after about two weeks.</p>}
      <div className="row"><button onClick={() => setEditing(true)}>✎ Edit</button><button onClick={() => setExplain(true)}>How was that calculated?</button></div>
    </div>),
    ask(1, 'What is your goal?', !!a.goal, cards(a.goal, [['lose', 'Lose weight', undefined, 'down'], ['maintain', 'Maintain', undefined, 'level'], ['gain', 'Gain weight', undefined, 'up']], (v) => set({ goal: v as Answers['goal'], targetKg: undefined }))),
    ...(a.goal && a.goal !== 'maintain' ? [ask(1, 'Where to, and how fast?',
      !!a.targetKg && !!a.kg && (a.goal === 'gain' ? a.targetKg > a.kg + 0.25 : a.targetKg < a.kg - 0.25), <div className="stack">
        {weightInput('Target weight', a.targetKg, (targetKg) => set({ targetKg }))}
        <label>Rate: {a.percent ?? 0.5}% of body weight a week
          <input type="range" min="0.1" max="1" step="0.05" value={a.percent ?? 0.5} onChange={(e) => set({ percent: Number(e.target.value) })} />
        </label>
        <p className="muted small">Recommended: {a.goal === 'gain' ? '0.1 to 0.5' : '0.25 to 0.75'}%. That is {shown(kgPerWeek(a.percent ?? 0.5, a.kg ?? 0), 2)} {weightUnit} a week, {shown(kgPerWeek(a.percent ?? 0.5, (a.kg ?? 0) * 4.345))} {weightUnit} a month.</p>
        {!!a.targetKg && !!a.kg && (a.goal === 'gain' ? a.targetKg <= a.kg + 0.25 : a.targetKg >= a.kg - 0.25)
          ? <p className="error" role="alert">To {a.goal} weight, choose a target {a.goal === 'gain' ? 'above' : 'below'} your {shown(a.kg, 1)} {weightUnit}.</p>
          : plan && a.targetKg && <p className="card">Daily budget <b>{f.energy(plan.kcal)} {f.eu}</b>{plan.finish ? ` · ends about ${plan.finish}` : ''}</p>}
      </div>)] : []),
    ask(1, 'Your goal', !!plan, plan && <div className="stack">
      <div className="card"><b>{shown(a.kg ?? 0)} {weightUnit} → {shown(Number(plan.goal.target_kg))} {weightUnit}</b><span className="muted small">Where you start and where you are heading.</span></div>
      <div className="card"><b>{Math.abs(Number(plan.goal.percent_per_week))}% a week</b><span className="muted small">The planned pace.</span></div>
      <div className="card"><b>{f.energy(plan.kcal)} {f.eu} a day</b><span className="muted small">Your starting budget.</span></div>
      {plan.finish && <div className="card"><b>{plan.finish}</b><span className="muted small">When you would arrive if the pace holds.</span></div>}
    </div>),
    ask(2, 'Which diet do you prefer?', true, cards(a.choices.diet, [['balanced', 'Balanced', undefined, 'balance'], ['low_fat', 'Low-fat', undefined, 'leaf'], ['low_carb', 'Low-carb', undefined, 'drop'], ['keto', 'Keto', undefined, 'egg']], (v) => choose({ diet: v as Choices['diet'] }))),
    ask(2, 'What calorie floor do you prefer?', true, cards(a.choices.floor, [['standard', 'Standard', `${f.energy(floorKcal('standard'))} ${f.eu}`, 'star'], ['low', 'Low', `${f.energy(floorKcal('low'))} ${f.eu}. Very low intakes need medical advice.`, 'alert']], (v) => choose({ floor: v as Choices['floor'] }))),
    ask(2, 'What training will you do during this program?', true, cards(a.choices.training, [['none', 'None', undefined, 'rest'], ['lifting', 'Lifting', undefined, 'dumbbell'], ['cardio', 'Cardio', undefined, 'run'], ['both', 'Both', undefined, 'both']], (v) => choose({ training: v as Choices['training'] }))),
    ask(2, 'How would you like to spread calories over the week?', true, <div className="stack">
      <div className="row units">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d, i) => {
          const on = a.choices.highDays.includes(i)
          return <button key={d} className={on ? 'active' : ''} aria-pressed={on} onClick={() => choose({ highDays: on ? a.choices.highDays.filter((x) => x !== i) : [...a.choices.highDays, i] })}>{d}</button>
        })}
      </div>
      <p className="muted small">Leave all off to spread evenly, or pick higher-calorie days.</p>
    </div>),
    ask(2, 'How much protein?', true, cards(a.choices.protein, (Object.entries(PROTEIN_PER_KG) as [string, number][]).map(([k, g]): Option => [k, k === 'extra_high' ? 'Extra high' : k[0].toUpperCase() + k.slice(1), f.perWeight(g), ({ low: 'bars0', moderate: 'bars1', high: 'bars2', extra_high: 'bars3' } as const)[k as 'low']]), (v) => choose({ protein: v as Choices['protein'] }))),
    ask(2, 'Your program is ready', !!plan, plan && <div className="stack">
      <ProgramBars days={plan.program.days} />
      <h3>How it was designed</h3>
      <p>Expenditure {f.energy(plan.expenditure)} {f.eu} · average target {f.energy(plan.kcal)} {f.eu} · protein {f.perWeight(PROTEIN_PER_KG[a.choices.protein])} · {a.choices.diet.replace('_', '-')} diet</p>
    </div>),
  ]

  const step = steps[Math.min(index, steps.length - 1)]
  const last = index >= steps.length - 1

  function back() {
    // From the first question of a stage, Back returns to that stage's introduction.
    if (index === 0 || steps[index - 1].stage !== step.stage) setSeen(step.stage - 1)
    else setIndex(index - 1)
  }

  function forward() {
    if (last) finish()
    else setIndex(index + 1)
  }

  const intro = seen < step.stage
  const inStage = steps.filter((s) => s.stage === step.stage)

  function finish() {
    if (!plan) return
    const goal = currentGoal(data.goals)
    const program = programOn(data.programs, today)
    put('profiles', profileFrom(a, data.profiles[0]))
    put('weights', { date: today, kg: Math.round(a.kg! * 10) / 10 })
    if (goal) put('goals', { ...goal, end_date: today })
    put('goals', { ...plan.goal, id: crypto.randomUUID() })
    put('programs', { ...plan.program, id: program?.effective_date === today ? program.id : crypto.randomUUID() })
    put('targets', { date: today, ...plan.program.days[0], kcal: plan.kcal })
    const { choices: _, ...answers } = a
    const old = readPrefs().expenditure as object | undefined
    put('preferences', { data: { ...readPrefs(), onboarded: true, onboarding: answers, expenditure: { ...old, mode: 'dynamic', start: a.typedExpenditure, bodyFat: a.bodyFat } } })
    onDone()
  }

  function skip() {
    put('preferences', { data: { ...readPrefs(), onboarded: true } })
    onDone()
  }

  if (intro) return (
    <main className="narrow setup">
      <div className="row between">
        <button className="round" aria-label="Back" disabled={step.stage === 0} onClick={() => { setSeen(step.stage - 1); setIndex(index - 1) }}>‹</button>
        <button className="link" onClick={skip}>Skip setup</button>
      </div>
      <h1>Let’s get started</h1>
      <p className="muted">Your program awaits</p>
      <Stages names={STAGES} about={ABOUT[step.stage]} current={step.stage} />
      <button className="primary next" onClick={() => setSeen(step.stage)}>Go to {STAGES[step.stage]}</button>
    </main>
  )

  return (
    <main className="narrow setup">
      <div className="sheethead">
        <button type="button" className="round" aria-label="Back" onClick={back}>‹</button>
        <h2>{STAGES[step.stage]}</h2>
        <span><button className="link small" onClick={skip}>Skip setup</button></span>
      </div>
      <Progress at={inStage.indexOf(step) + 1} of={inStage.length} />
      <Question hint={step.hint}>{step.title}</Question>
      {step.body}
      <button className="primary next" disabled={!step.done} onClick={forward}>{last ? 'Finish' : 'Next'}</button>
    </main>
  )
}
