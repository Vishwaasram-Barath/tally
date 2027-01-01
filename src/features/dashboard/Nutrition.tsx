import { useState } from 'react'
import { currentExpenditure } from '../../lib/expenditure'
import { usePref, useLogSettings } from '../../lib/prefs'
import { marked, markedLeft } from '../../lib/nutrients'
import { dates, dayMark, dayValue, energyBalance, expenditureSeries, fullDays, intake, mean, type FoodKey } from '../../lib/series'
import { useStore } from '../../lib/sync/store'
import { targetOn } from '../../lib/targets'
import { weekStart } from '../../lib/time'
import { addDays } from '../../lib/nutrition/dates'
import { useUnits } from '../../lib/useUnits'
import { Pages } from '../Field'
import { Icon } from '../nav/Icon'

const MACROS: [FoodKey, string, string][] = [['kcal', 'Calories', ''], ['protein', 'Protein', 'P'], ['fat', 'Fat', 'F'], ['carbs', 'Carbs', 'C']]
export const FOCUS = [{ id: 'weekly', title: 'Weekly Nutrition' }, { id: 'balance', title: 'Energy Balance' }, { id: 'daily', title: 'Daily Nutrition' }]

function Segmented<T extends string>({ value, options, onPick }: { value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map(([v, label]) => <button key={v} className={v === value ? 'active' : ''} aria-pressed={v === value} onClick={() => onPick(v)}>{label}</button>)}
    </div>
  )
}

/** The swipe pages at the top: the week as a grid, 30 days of energy balance, and today. */
export function Nutrition({ today, hidden }: { today: string; hidden: string[] }) {
  const { data } = useStore()
  const [remaining, setRemaining] = usePref('remaining', false)
  const [against, setAgainst] = useState<'expenditure' | 'target'>('expenditure')
  const target = targetOn(data, today)
  const f = useUnits()
  const [{ overages }] = useLogSettings()
  const value = (k: FoodKey) => dayValue(data, today, k) ?? 0
  const goal = (k: FoodKey) => (target ? Number(target[k]) : null)
  const left = (k: FoodKey) => (overages ? goal(k)! - value(k) : Math.max(0, goal(k)! - value(k)))
  const shown = (k: FoodKey) => (remaining && goal(k) != null ? left(k) : value(k))
  const show = (k: FoodKey, n: number) => (k === 'kcal' ? f.energy(n) : Math.round(n))
  // Calories are always known; the macros of some foods are not.
  const mark = (k: FoodKey) => dayMark(data, today, k)
  const figure = (k: FoodKey, n: number) => (remaining && goal(k) != null ? markedLeft(mark(k), show(k, n)) : marked(mark(k), show(k, n)))
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i))
  const consumed = <Segmented value={remaining ? 'remaining' : 'consumed'} options={[['consumed', 'Consumed'], ['remaining', 'Remaining']]} onPick={(v) => setRemaining(v === 'remaining')} />

  const weekly = (
    <div className="slide" aria-label="Weekly nutrition" key="weekly">
      <h2>Weekly Nutrition</h2>
      <div className="weekgrid">
        {MACROS.map(([k, label, letter]) => (
          <div key={k} className="weekrow" data-row={k} aria-label={label}>
            {week.map((d) => {
              const v = dayValue(data, d, k)
              const t = targetOn(data, d)
              const max = t ? Number(t[k]) : Math.max(1, ...week.map((x) => dayValue(data, x, k) ?? 0))
              return <span key={d} className={`col${d === today ? ' now' : ''}`} title={`${d}: ${v == null ? (dayMark(data, d, k) === '–' ? 'unknown' : 'nothing') : marked(dayMark(data, d, k), v)}`} data-value={v ?? ''}><span className={`fill ${k}`} style={{ height: `${Math.min(100, ((v ?? 0) / (max || 1)) * 100)}%` }} /></span>
            })}
            <div className="weeksum"><b>{figure(k, shown(k))} {letter || <Icon name="flame" />}</b>{goal(k) != null && <span>of {show(k, goal(k)!)}</span>}</div>
          </div>
        ))}
        <div className="weekrow muted small">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className={`center${week[i] === today ? ' todayletter' : ''}`}>{d}</span>)}<span /></div>
      </div>
      {consumed}
    </div>
  )

  const month = dates(today, 30)
  const eaten = intake(data, month, 'kcal')
  const counted = fullDays(data, month)
  const average = mean(counted.map((p) => p.value))
  const compare = against === 'expenditure'
    ? expenditureSeries(data, month)
    : month.flatMap((date) => { const t = targetOn(data, date); return t ? [{ date, value: Number(t.kcal) }] : [] })
  const other = against === 'expenditure' ? currentExpenditure(data, today).kcal
    : mean(counted.flatMap((p) => { const t = targetOn(data, p.date); return t ? [Number(t.kcal)] : [] })) ?? goal('kcal')
  const difference = energyBalance(data, today)[against]
  const top = Math.max(1, ...eaten.map((p) => p.value), ...compare.map((p) => p.value)) * 1.15
  const x = (date: string) => (month.indexOf(date) / 29) * 296 + 2
  const y = (v: number) => 100 - (v / top) * 96
  const energy = (n: number | null) => (n == null ? 'N/A' : f.energy(n))
  const tone = against === 'expenditure' ? 'var(--protein)' : 'var(--fat)'
  const balance = (
    <div className="slide" aria-label="Energy balance" key="balance">
      <h2>Energy Balance</h2>
      <svg className="balancechart" viewBox="0 0 300 102" aria-hidden="true">
        {eaten.map((p) => <rect key={p.date} x={x(p.date) - 3} y={y(p.value)} width="6" height={100 - y(p.value)} fill="var(--kcal)" />)}
        {compare.length === 1
          ? <circle cx={x(compare[0].date)} cy={y(compare[0].value)} r="2.5" fill={tone} />
          : <polyline points={compare.map((p) => `${x(p.date)},${y(p.value)}`).join(' ')} fill="none" stroke={tone} strokeWidth="2" strokeDasharray="3 3" />}
        <line x1="0" x2="300" y1="100" y2="100" stroke="var(--line)" />
      </svg>
      <p className="muted small right">Last 30 Days</p>
      <div className="equation" aria-label="Average per full day">
        <div><b>{energy(average)}</b><span className="muted small">Nutrition</span></div><b>−</b>
        <div><b>{energy(other)}</b><span className="muted small">{against === 'expenditure' ? 'Expenditure' : 'Targets'}</span></div><b>=</b>
        <div><b>{difference == null ? 'N/A' : f.energy(difference)}</b><span className="muted small">Difference</span></div>
      </div>
      <Segmented value={against} options={[['expenditure', 'Expenditure'], ['target', 'Targets']]} onPick={setAgainst} />
    </div>
  )

  const share = goal('kcal') ? Math.min(1, (remaining ? left('kcal') : value('kcal')) / goal('kcal')!) : 0
  const ARC = 'M 29 91 A 55 55 0 1 1 111 91'
  const side = (label: string, n: number | null) => <div className="arcside"><b>{n == null ? 'N/A' : f.energy(n)}</b><span className="muted small">{label}</span></div>
  const daily = (
    <div className="slide" aria-label="Daily nutrition" key="daily">
      <h2>Daily Nutrition</h2>
      <div className="arcrow">
        {side(remaining ? 'Consumed' : 'Remaining', remaining ? value('kcal') : target ? left('kcal') : null)}
        <div className="arcbox">
          <svg viewBox="0 -5 140 101" className="arc" aria-hidden="true">
            <path d={ARC} fill="none" stroke="var(--line)" strokeWidth="6" strokeLinecap="round" />
            {share > 0 && <path d={ARC} fill="none" stroke="var(--kcal)" strokeWidth="6" strokeLinecap="round" pathLength="100" strokeDasharray={`${share * 100} 100`} />}
          </svg>
          <p className="arcmid"><b className="big">{f.energy(shown('kcal'))}</b><span className="muted small">{remaining && target ? 'Remaining' : 'Consumed'}</span></p>
        </div>
        {side('Target', goal('kcal'))}
      </div>
      <div className="macros">
        {MACROS.slice(1).map(([k, label]) => (
          <div key={k} data-macro={k}>
            <span className="muted small">{label}</span>
            <div className="track"><div className={`fill ${k}`} style={{ width: `${goal(k) ? Math.min(100, ((remaining ? left(k) : value(k)) / goal(k)!) * 100) : 0}%` }} /></div>
            <span className="small">{(remaining && goal(k) != null ? markedLeft : marked)(mark(k), Math.round(shown(k)))}{goal(k) != null && ` / ${Math.round(goal(k)!)}`}g</span>
          </div>
        ))}
      </div>
      {!target && <p className="muted small">Set a program under Strategy to see targets.</p>}
      {consumed}
    </div>
  )

  const pages = [weekly, balance, daily].filter((p) => !hidden.includes(p.key as string))
  return pages.length ? <section aria-label="Nutrition"><Pages>{pages}</Pages></section> : null
}
