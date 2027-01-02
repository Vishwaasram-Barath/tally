import { Stages } from '../Pickers'
import { useUnits } from '../../lib/useUnits'
import { useState } from 'react'
import { checkinSettings, partialDays, proposal, type CheckinSettings } from '../../lib/checkin'
import { trendKg } from '../../lib/expenditure'
import { addDays, dayNumber, localDate } from '../../lib/nutrition/dates'
import { readPrefs } from '../../lib/prefs'
import { put, useStore } from '../../lib/sync/store'
import { programOn } from '../../lib/targets'
import { weekStart } from '../../lib/time'
import { Sheet, Typed } from '../Field'
import { ProgramBars } from './ProgramBars'

type Step = 'intro' | 'weigh' | 'fasting' | 'partial' | 'break' | 'update' | 'result'
const TITLES: Record<Step, string> = { intro: 'Check-in', weigh: 'Weigh-In', fasting: 'Fasting', partial: 'Partial Logging', break: 'Logging Break', update: 'Program Update', result: 'Check-in done' }
const ABOUT: Record<Step, string> = {
  intro: 'What the weekly check-in does.',
  weigh: 'You can weigh in. Recent weights make the update more accurate.',
  fasting: 'Say which empty days were fasts.',
  partial: 'Leave out days you did not finish logging.',
  break: 'Nothing was logged for a week.',
  update: 'See the targets suggested for the week ahead.',
  result: '',
}
const save = (change: Partial<CheckinSettings>) => put('preferences', { data: { ...readPrefs(), checkin: { ...(readPrefs().checkin as object), ...change } } })

export function CheckIn({ onClose }: { onClose: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const today = localDate()
  const settings = checkinSettings(data)
  const last = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))[0]
  const partial = partialDays(data, today)
  const logged = new Set(data.diary_entries.map((e) => e.date))
  const marked = new Set(data.days.filter((d) => d.fasting || d.incomplete).map((d) => d.date))
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, -7 + i))
  const empty = week.filter((d) => !logged.has(d) && !marked.has(d))

  // The steps are fixed when the check-in opens, so that answering one does not remove it.
  const [steps] = useState<Step[]>(() => {
    const optional = !settings.fast
    return [
      ...(!settings.introSeen && optional ? ['intro' as const] : []),
      ...(settings.weighIn && last?.date !== today ? ['weigh' as const] : []),
      ...(optional && settings.loggingBreak && week.every((d) => !logged.has(d)) ? ['break' as const] : []),
      ...(optional && settings.fasting && empty.length > 0 && empty.length < 7 ? ['fasting' as const] : []),
      ...(optional && settings.partial && partial.length ? ['partial' as const] : []),
      'update',
    ]
  })
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState<ReturnType<typeof proposal>>(null)
  const [weighing, setWeighing] = useState(false)
  const [kg, setKg] = useState(() => Math.round((trendKg(data) ?? 70) * 10) / 10)
  const step: Step = result ? 'result' : steps[index]
  const next = () => setIndex(index + 1)
  /** The last module whose introduction was read. A fast check-in has no introductions. */
  const [entered, setEntered] = useState(-1)
  const between = !settings.fast && !result && step !== 'intro' && entered !== index
  const names = steps.map((s) => (s === 'intro' ? 'Introduction' : TITLES[s]))
  const offer = proposal(data, today)
  // Fast check-in only asks about the program when something in it would change.
  const same = !!offer && settings.fast && JSON.stringify(offer.program.days.map((d) => [d.kcal, d.protein, d.fat, d.carbs]))
    === JSON.stringify(programOn(data.programs, today)?.days.map((d) => [d.kcal, d.protein, d.fat, d.carbs]))
  const mark = (date: string, change: { incomplete?: boolean; fasting?: boolean }) =>
    put('days', { incomplete: false, ...data.days.find((d) => d.date === date), date, ...change })

  function finish(accept: boolean) {
    save({ last: today, introSeen: true })
    if (!accept || !offer) return onClose()
    const program = programOn(data.programs, today)
    put('programs', { ...offer.program, id: program?.effective_date === today ? program.id : crypto.randomUUID() })
    put('targets', { date: today, ...offer.program.days[0], kcal: offer.average })
    setResult(offer)
  }

  const calendar = Array.from({ length: 21 }, (_, i) => addDays(weekStart(today), i - 14))
  const change = (a: number, b: number) => (a === b ? 'unchanged' : `${a > b ? 'up' : 'down'} ${f.energy(Math.abs(a - b))} ${f.eu}`)

  return (
    <Sheet title={TITLES[step]} onClose={onClose} full>
      {between && (
        <div className="stack grow">
          <Stages names={names} about={ABOUT[step]} current={index} />
          {step !== 'update' && <button type="button" onClick={next}>Skip Module</button>}
          <button className="primary next" onClick={() => setEntered(index)}>Go to {names[index]}</button>
        </div>
      )}
      {!between && <>
      {step !== 'result' && (
        <div className="track thin" role="progressbar" aria-valuenow={index + 1} aria-valuemax={steps.length}><div className="fill" style={{ width: `${((index + 1) / steps.length) * 100}%` }} /></div>
      )}
      {step === 'intro' && (
        <>
          <p>Once a week Nibbledger looks at what you logged and what you weighed, and suggests targets for the week ahead. Nothing changes unless you accept.</p>
          <button className="primary" onClick={next}>Start</button>
        </>
      )}
      {step === 'weigh' && (
        <>
          <h3>{last ? `Last weigh-in ${dayNumber(today) - dayNumber(last.date)} day(s) ago` : 'No weigh-ins yet'}</h3>
          <div className="month" aria-label="Last three weeks">
            {calendar.map((d) => <span key={d} className={`cell${data.weights.some((w) => w.date === d) ? ' done' : ''}${d > today ? ' dim' : ''}`}>{Number(d.slice(8))}</span>)}
          </div>
          {weighing ? (
            <>
              <label>Today’s weight ({f.wu})<Typed step="0.1" min={f.weight(20)} max={f.weight(400)} value={f.weight(kg)} onValue={(n) => setKg(f.toKg(n))} /></label>
              <input type="range" aria-label="Weight slider" min={f.weight(Math.max(20, kg - 5))} max={f.weight(kg + 5)} step="0.1" value={f.weight(kg)} onChange={(e) => setKg(f.toKg(Number(e.target.value)))} />
              <button className="primary" disabled={!(kg >= 20 && kg <= 400)} onClick={() => { put('weights', { date: today, kg }); next() }}>Save weight</button>
            </>
          ) : (
            <>
              <p>Would you like to enter today’s weight?</p>
              <button className="option" onClick={() => setWeighing(true)}><b>Yes</b><span className="radio" /></button>
              <button className="option" onClick={next}><b>No</b><span className="radio" /></button>
            </>
          )}
        </>
      )}
      {step === 'break' && (
        <>
          <p>Nothing was logged in the past week. The expenditure estimate holds where it was until there is new data.</p>
          <button className="primary" onClick={next}>Continue</button>
        </>
      )}
      {step === 'fasting' && (
        <>
          <p>These days have nothing logged. Mark any on which you fasted; they then count as no energy eaten.</p>
          {empty.map((d) => <label className="check" key={d}><input type="checkbox" onChange={(e) => mark(d, { fasting: e.target.checked })} />{d}</label>)}
          <button className="primary" onClick={next}>Continue</button>
        </>
      )}
      {step === 'partial' && (
        <>
          <p>These days are far below what you usually eat. Tick any you did not finish logging, to leave them out.</p>
          {partial.map((p) => <label className="check" key={p.date}><input type="checkbox" onChange={(e) => mark(p.date, { incomplete: e.target.checked })} />{p.date}: {f.energy(p.kcal)} {f.eu} (usually {f.energy(p.usual)})</label>)}
          <button className="primary" onClick={next}>Continue</button>
        </>
      )}
      {step === 'update' && same && (
        <>
          <p>Your targets still fit: nothing to change this week.</p>
          <button className="primary" onClick={() => finish(false)}>Done</button>
        </>
      )}
      {step === 'update' && !same && (offer ? (
        <>
          <p>Expenditure {f.energy(offer.expenditure)} {f.eu}. Average target would be <b>{f.energy(offer.average)} {f.eu}</b> ({change(offer.average, offer.previousAverage)}).</p>
          <ProgramBars days={offer.program.days} />
          <button className="primary" onClick={() => finish(true)}>Accept program changes</button>
          <button onClick={() => finish(false)}>Decline and silence for this week</button>
        </>
      ) : (
        <>
          <p>There is no coached program to update. Targets typed by hand are left as they are.</p>
          <button className="primary" onClick={() => finish(false)}>Done</button>
        </>
      ))}
      {step === 'result' && result && (
        <>
          <h3>Your new week</h3>
          <ProgramBars days={result.program.days} />
          <h3>What changed?</h3>
          <p>Average target {change(result.average, result.previousAverage)}.{result.previousExpenditure != null && ` Expenditure ${change(result.expenditure, result.previousExpenditure)}.`}</p>
          <h3>What’s next?</h3>
          <p>Keep logging food and weighing in. The next check-in is in 7 days or less.</p>
          <button className="primary" onClick={onClose}>Done</button>
        </>
      )}
      </>}
    </Sheet>
  )
}
