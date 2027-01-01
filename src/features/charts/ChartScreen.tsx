import { fatRange } from '../onboarding/BodyShape'
import { useUnits } from '../../lib/useUnits'
import { lazy, Suspense, useState } from 'react'
import { MEASUREMENTS } from '../../lib/body'
import { MetricEditor } from '../body/MetricEditor'
import { flux, rows, spanDates, SPANS, stats, type Group, type Span } from '../../lib/chart'
import type { Data } from '../../lib/expenditure'
import { currentGoal, progress } from '../../lib/goals'
import { dayNumber, localDate } from '../../lib/nutrition/dates'
import { dates, dayMark, energyBalance, expenditureSeries, expenditureFrom, firstFoodDate, since, intake, loggedDays, metric, scaleWeight, weighDays, weightTrend, type FoodKey, type Point } from '../../lib/series'
import { useStore } from '../../lib/sync/store'
import { targetOn } from '../../lib/targets'
import { Sheet } from '../Field'
import { signed } from '../dashboard/cards'
import { HabitCalendar } from './HabitCalendar'
import type { Mark } from './Plot'

const Plot = lazy(() => import('./Plot'))

const FOOD: Record<FoodKey, [title: string, unit: string]> = { kcal: ['Calories', 'kcal'], protein: ['Protein', 'g'], fat: ['Fat', 'g'], carbs: ['Carbs', 'g'] }
export const TITLES: Record<string, string> = {
  trend: 'Weight trend', scale: 'Weight trend', expenditure: 'Expenditure', kcal: 'Calories', protein: 'Protein', fat: 'Fat', carbs: 'Carbs',
  bodyfat: 'Visual body fat', steps: 'Steps', goal: 'Goal progress', balance: 'Energy balance', weighin: 'Weigh-in habit', logging: 'Food logging habit',
}

interface Chart { unit: string; series: Record<string, Point[]>; marks: Mark[]; main: string; about: string; earliest?: string; band?: boolean; /** Days whose figure is only a lower bound. */ partial?: string[] }

function chartFor(id: string, data: Data, all: string[], goalTab: 'scale' | 'trend'): Chart {
  const first = (points: Point[]) => points[0]?.date
  if (id === 'trend' || id === 'scale' || id === 'goal') {
    const scale = scaleWeight(data), trend = weightTrend(data)
    const goal = currentGoal(data.goals)
    const series: Record<string, Point[]> = id === 'goal' ? { [goalTab]: goalTab === 'scale' ? scale : trend } : { scale, trend }
    const marks: Mark[] = id === 'goal'
      ? [{ key: goalTab, name: goalTab === 'scale' ? 'Scale' : 'Trend', type: goalTab === 'scale' ? 'dots' : 'line', tone: 'kcal' }]
      : [{ key: 'scale', name: 'Scale weight', type: 'dots', tone: 'muted' }, { key: 'trend', name: 'Trend', type: 'line', tone: 'kcal' }]
    if (id === 'goal' && goal?.target_kg != null) {
      series.target = all.map((date) => ({ date, value: Number(goal.target_kg) }))
      marks.push({ key: 'target', name: 'Goal weight', type: 'line', tone: 'carbs' })
    }
    return { unit: 'kg', series, marks, main: id === 'goal' ? goalTab : 'trend', earliest: first(scale),
      about: 'The trend smooths out daily swings from water and food, so it shows where your weight is really going.' }
  }
  if (id === 'expenditure') {
    const points = expenditureSeries(data, all)
    const band = flux(points)
    return { unit: 'kcal', main: 'estimate', band: true, earliest: expenditureFrom(data),
      series: { estimate: points, held: points.filter((p) => p.held), low: points.map((p, i) => ({ date: p.date, value: band[i][0] })), high: points.map((p, i) => ({ date: p.date, value: band[i][1] })) },
      marks: [{ key: 'range', name: 'Range', type: 'area', tone: 'protein' }, { key: 'estimate', name: 'Expenditure', type: 'line', tone: 'protein' }, { key: 'held', name: 'Held (not enough data)', type: 'dots', tone: 'muted' }],
      about: 'The calories you burn a day, worked out from what you ate and how your weight moved. The shaded range is wide while the estimate is still changing.' }
  }
  const measure = MEASUREMENTS.find(([k]) => k === id)
  if (measure) {
    const points = metric(data, id)
    return { unit: 'cm', series: { value: points }, main: 'value', earliest: first(points),
      marks: [{ key: 'value', name: measure[1], type: 'line', tone: 'kcal' }], about: 'Measure at the same place and time of day for a fair comparison.' }
  }
  if (id === 'bodyfat' || id === 'steps') {
    const points = metric(data, id === 'steps' ? 'steps' : 'body_fat_percent')
    return { unit: id === 'steps' ? 'steps' : '%', series: { value: points }, main: 'value', earliest: first(points),
      marks: [{ key: 'value', name: TITLES[id], type: id === 'steps' ? 'bar' : 'line', tone: 'kcal' }],
      about: id === 'steps' ? 'Steps you typed or imported. A web app cannot read them from your phone.' : 'The figure you picked as closest to you, over time. It is an estimate by eye.' }
  }
  const key = id as FoodKey
  // A day whose foods all lack this macro is a gap, not a zero.
  const eaten = intake(data, all, key).filter((p) => dayMark(data, p.date, key) !== '–')
  const partial = eaten.some((p) => dayMark(data, p.date, key) === '≥')
  const target = all.flatMap((date) => { const t = targetOn(data, date); return t ? [{ date, value: Number(t[key]) }] : [] })
  return { unit: FOOD[key][1], main: 'intake', band: true, earliest: firstFoodDate(data),
    series: { intake: eaten, target, low: target.map((p) => ({ ...p, value: p.value * 0.9 })), high: target.map((p) => ({ ...p, value: p.value * 1.1 })) },
    marks: [{ key: 'range', name: 'Target range', type: 'area', tone: 'muted' }, { key: 'intake', name: 'Eaten', type: 'bar', tone: key }, { key: 'target', name: 'Target', type: 'line', tone: 'muted' }],
    about: `What you logged each day against the target in force that day. Days with nothing logged are left out, not counted as zero.${partial ? ' Some days include foods with unknown values, so figures marked ≥ are at least that much.' : ''}`,
    partial: eaten.filter((p) => dayMark(data, p.date, key) === '≥').map((p) => p.date) }
}

const shortDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function ChartScreen({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useStore()
  const f = useUnits()
  const today = localDate()
  const [span, setSpan] = useState<Span>('1M')
  const [group, setGroup] = useState<Group>('day')
  const [fit, setFit] = useState(false)
  const [tab, setTab] = useState<'scale' | 'trend'>('trend')
  const [against, setAgainst] = useState<'expenditure' | 'target'>('expenditure')
  const habit = id === 'weighin' || id === 'logging'

  if (habit) return <Sheet title={TITLES[id]} onClose={onClose} full><HabitCalendar done={id === 'weighin' ? weighDays(data) : loggedDays(data)} /></Sheet>

  const measurement = MEASUREMENTS.find(([k]) => k === id)
  const metricName = measurement ? id : id === 'steps' ? 'steps' : 'body_fat_percent'
  const title = TITLES[id] ?? measurement?.[1] ?? id
  const chartId = id === 'balance' ? 'kcal' : id
  const earliest = chartFor(chartId, data, [], tab).earliest
  const list = since(spanDates(span, today, earliest), earliest)
  const base = chartFor(chartId, data, list, tab)
  // The balance against expenditure draws expenditure where the other tab draws the target.
  const chart: Chart = id === 'balance' && against === 'expenditure'
    ? { ...base, band: false, series: { intake: base.series.intake, target: expenditureSeries(data, list) },
      marks: base.marks.flatMap((m) => (m.key === 'range' ? [] : m.key === 'target' ? [{ ...m, name: 'Expenditure' }] : [m])),
      about: 'What you logged each day against the calories you burned that day. Days with nothing logged are left out, not counted as zero.' }
    : base
  const summary = stats(chart.series[chart.main] ?? [], list)
  // Charts are worked out in kg and kcal and converted just before they are drawn.
  const convert = (n: number) => (chart.unit === 'kg' ? f.weight(n, 2) : chart.unit === 'kcal' ? f.energy(n) : n)
  const unit = chart.unit === 'kg' ? f.wu : chart.unit === 'kcal' ? f.eu : chart.unit
  const shown = Object.fromEntries(Object.entries(chart.series).map(([k, points]) => [k, points.map((p) => ({ ...p, value: convert(p.value) }))]))
  const table = rows(list, group, shown).map((r) => (chart.band ? { ...r, range: r.low == null ? null : [r.low, r.high] } : r))
  // The same figure the dashboard card shows.
  const latest = id === 'goal' || id === 'balance' || chart.unit === 'kcal' && id !== 'expenditure' || FOOD[id as FoodKey] ? null
    : chart.series[id === 'trend' || id === 'scale' ? (id === 'scale' ? 'scale' : 'trend') : chart.main]?.at(-1)?.value ?? null
  const round = (n: number | null) => (n == null ? 'N/A' : Math.round(convert(n) * 10) / 10)

  const goal = currentGoal(data.goals)
  const trend = weightTrend(data)
  const kg = trend.at(-1)?.value
  const state = id === 'goal' && goal && kg ? progress(goal, kg, today) : null
  // Week-by-week movement of the trend, split into towards and away from the goal.
  const moves = goal?.target_kg == null ? [] : rows(spanDates('3M', today, earliest), 'week', { v: trend })
    .flatMap((r) => (r.v == null ? [] : [{ date: r.date, v: r.v as number }]))
    .flatMap((r, i, all) => (i ? [{ date: r.date, change: (r.v - all[i - 1].v) * Math.sign(Number(goal.target_kg) - Number(goal.start_kg)) }] : []))

  return (
    <Sheet title={title} onClose={onClose} full>
      {id === 'goal' && (
        <>
          {!goal && <p className="muted">Set a goal under Strategy first.</p>}
          {goal && kg != null && state && (
            <div className="card" aria-label="Goal figures">
              <p><b>{f.weight(Math.abs(Number(goal.target_kg) - kg)).toFixed(1)} {f.wu} left</b> · target {f.weight(Number(goal.target_kg))} {f.wu}</p>
              <p className="small">{state.percent == null ? '' : `${state.percent}% of the time gone · `}{state.spent} days spent · optimistic ETA {state.finish ?? 'not available'}</p>
            </div>
          )}
          <div className="row tabs">{(['scale', 'trend'] as const).map((t) => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t === 'scale' ? 'Scale' : 'Trend'}</button>)}</div>
        </>
      )}
      {id === 'balance' && (
        <>
          <div className="row tabs">
            <button className={against === 'expenditure' ? 'active' : ''} onClick={() => setAgainst('expenditure')}>Expenditure</button>
            <button className={against === 'target' ? 'active' : ''} onClick={() => setAgainst('target')}>Calorie targets</button>
          </div>
          <div className="card" aria-label="Balance figures">
            {[3, 7, 14, 30, 90].map((n) => <div className="row between" key={n} data-days={n}><span>{n} days</span><b>{((v) => signed(v == null ? null : f.energy(v)))(energyBalance(data, today, n)[against])}</b></div>)}
            <p className="muted small">Average per logged day.</p>
          </div>
        </>
      )}
      {latest != null && <p aria-label="Latest">Latest <b>{id === 'bodyfat' ? fatRange(latest) : `${round(latest)} ${unit}`}</b></p>}
      <div className="row between">
        <div className="bigstats" aria-label="Summary">
          <div><span className="muted">Average</span><span><b>{(chart.partial?.some((d) => list.includes(d)) ? '≥' : '') + round(summary.average)}</b> {unit}</span></div>
          <div><span className="muted">Difference</span><span><b>{summary.difference != null && summary.difference > 0 ? '+' : ''}{round(summary.difference)}</b> {unit}</span></div>
        </div>
        <button className={`round${fit ? ' active' : ''}`} aria-label="Fit to data" aria-pressed={fit} onClick={() => setFit(!fit)}>↕</button>
      </div>
      <p className="muted small">{shortDate(list[0])} - {shortDate(today)}</p>
      <Suspense fallback={<p className="muted">Loading chart…</p>}><Plot rows={table} marks={chart.marks} fit={fit} /></Suspense>
      <div className="row between">
        <div className="segmented">{(Object.keys(SPANS) as Span[]).map((s) => <button key={s} className={span === s ? 'active' : ''} aria-pressed={span === s} onClick={() => setSpan(s)}>{s}</button>)}</div>
        <select aria-label="Group by" value={group} onChange={(e) => setGroup(e.target.value as Group)}><option value="day">D</option><option value="week">W</option><option value="month">M</option></select>
      </div>
      <div className="card about"><b>About {title}</b><p className="small">{chart.about}</p></div>

      {moves.length > 0 && id === 'goal' && (
        <div className="card" aria-label="Towards and away">
          <h3>Weekly movement</h3>
          <p className="muted small">Bars to the right moved towards the goal, bars to the left moved away.</p>
          {moves.slice(-8).map((m) => {
            const width = (Math.abs(m.change) / Math.max(0.01, ...moves.slice(-8).map((x) => Math.abs(x.change)))) * 50
            return (
              <div key={m.date}>
                <div className="row between small"><span>Week of {m.date}</span><span>{f.weight(Math.abs(m.change), 2).toFixed(2)} {f.wu} {m.change >= 0 ? 'towards' : 'away'}</span></div>
                <div className="sides"><span className={m.change >= 0 ? 'towards' : 'away'} style={{ width: `${width}%`, marginLeft: `${m.change >= 0 ? 50 : 50 - width}%` }} /></div>
              </div>
            )
          })}
        </div>
      )}
      {id === 'balance' && (
        <div className="card" aria-label="Daily balance">
          {dates(today, Math.min(90, list.length)).reverse().flatMap((date) => {
            const eaten = intake(data, [date], 'kcal')[0]
            const other = against === 'target' ? targetOn(data, date)?.kcal : expenditureSeries(data, [date])[0]?.value
            return eaten && other != null ? [<div className="row between small" key={date}><span>{date}</span><span>{f.energy(eaten.value)} − {f.energy(Number(other))} = <b>{signed(f.energy(eaten.value - Number(other)))}</b></span></div>] : []
          })}
        </div>
      )}
      {(id === 'steps' || id === 'bodyfat' || measurement) && <MetricEditor metric={metricName} label={title} />}
      {(id === 'goal') && goal && <p className="muted small">Started {goal.start_date}, {dayNumber(today) - dayNumber(goal.start_date)} days ago.</p>}
    </Sheet>
  )
}
