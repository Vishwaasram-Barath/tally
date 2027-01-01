// The cards below the swipe pages, by id, so that they can be reordered and hidden.
import type { ReactNode } from 'react'
import { currentExpenditure, type Data } from '../../lib/expenditure'
import { currentGoal, progress } from '../../lib/goals'
import { ROWS, summarise, targetFor } from '../../lib/overview'
import { dates, dayMark, dayValue, energyBalance, expenditureSeries, habit, loggedDays, metric, scaleWeight, weighDays, weightTrend, type FoodKey } from '../../lib/series'
import { marked } from '../../lib/nutrients'
import { targetOn } from '../../lib/targets'
import type { Formats } from '../../lib/useUnits'
import { format } from '../nutrition/NutrientList'
import { fatRange } from '../onboarding/BodyShape'
import { Spark } from './Spark'

export const signed = (n: number | null) => (n == null ? 'N/A' : `${n > 0 ? '+' : ''}${n}`)

export interface CardBody { period: string; picture: ReactNode; value: ReactNode; unit?: string }
export interface CardDef { id: string; title: string; section: SectionId; body: (data: Data, today: string, f: Formats) => CardBody }

export const SECTIONS = [
  { id: 'insights', title: 'Insights & Analytics', choose: 'Insights' }, { id: 'habits', title: 'Habits', choose: 'Habits' },
  { id: 'body', title: 'Body Metrics', choose: 'Body Metrics' }, { id: 'nutrition', title: 'Nutrition', choose: 'Nutrients' },
  { id: 'general', title: 'General', choose: 'General' },
] as const
export type SectionId = (typeof SECTIONS)[number]['id']

const NONE = '---'
const bar = (share: number, tone: string, mark?: boolean) => (
  <div className="cardbar"><span className={`fill ${tone}`} style={{ width: `${Math.max(0, Math.min(100, share))}%` }} />{mark && <i />}</div>
)
const habitCard = (done: Set<string>, today: string): CardBody => {
  const h = habit(done, today)
  return {
    period: 'Last 30 Days', value: `${h.thisWeek}/7`, unit: 'this week',
    picture: <div className="squares">{h.squares.map((s) => <span key={s.date} className={s.done ? 'done' : ''} title={s.date} />)}</div>,
  }
}
const values = (points: { value: number }[]) => points.map((p) => p.value)
const spark = (list: number[], tone: string, band?: boolean) => (list.length ? <Spark values={list} tone={tone} band={band} /> : <div className="spark" />)

const macro = (key: FoodKey, title: string): CardDef => ({
  id: key, title, section: 'nutrition', body: (data, today, f) => {
    const eaten = dayValue(data, today, key)
    const target = targetOn(data, today)
    const shown = key === 'kcal' ? f.energy(eaten ?? 0) : Math.round(eaten ?? 0)
    return { period: 'Today', value: marked(dayMark(data, today, key), shown), unit: key === 'kcal' ? f.eu : 'g', picture: bar(target ? ((eaten ?? 0) / (Number(target[key]) * 1.25)) * 100 : 0, key, !!target) }
  },
})

const FIXED: CardDef[] = [
  { id: 'expenditure', title: 'Expenditure', section: 'insights', body: (data, today, f) => {
    const now = currentExpenditure(data, today).kcal
    return { period: 'Last 7 Days', picture: spark(values(expenditureSeries(data, dates(today, 7))), 'protein', true), value: now == null ? NONE : f.energy(now), unit: f.eu }
  } },
  { id: 'trend', title: 'Weight Trend', section: 'insights', body: (data, _today, f) => {
    const points = values(weightTrend(data))
    return { period: 'Last 7 Days', picture: spark(points, 'trend'), value: points.length ? f.weight(points.at(-1)!).toFixed(1) : NONE, unit: f.wu }
  } },
  { id: 'balance', title: 'Energy Balance', section: 'insights', body: (data, today, f) => {
    const b = energyBalance(data, today)
    const n = b.expenditure == null ? null : f.energy(b.expenditure)
    return {
      period: `${b.days} of 30 Days`, value: n == null ? NONE : Math.abs(n), unit: n == null ? f.eu : `${f.eu} ${n > 0 ? 'surplus' : 'deficit'}`,
      picture: <div className="dotted" />,
    }
  } },
  { id: 'goal', title: 'Goal Progress', section: 'insights', body: (data, today) => {
    const goal = currentGoal(data.goals)
    const kg = weightTrend(data).at(-1)?.value
    const p = goal && kg ? progress(goal, kg, today) : null
    return { period: p ? `Last ${p.spent} Days` : 'No goal set', picture: bar(p?.percent ?? 0, 'carbs'), value: p?.percent ?? NONE, unit: '%' }
  } },
  { id: 'weighin', title: 'Weigh-In', section: 'habits', body: (data, today) => habitCard(weighDays(data), today) },
  { id: 'logging', title: 'Food Logging', section: 'habits', body: (data, today) => habitCard(loggedDays(data), today) },
  { id: 'scale', title: 'Scale Weight', section: 'body', body: (data, _today, f) => {
    const points = values(scaleWeight(data))
    return { period: 'Last 7 Entries', picture: spark(points, 'carbs'), value: points.length ? f.weight(points.at(-1)!).toFixed(1) : NONE, unit: f.wu }
  } },
  { id: 'bodyfat', title: 'Visual Body Fat', section: 'body', body: (data) => {
    const points = values(metric(data, 'body_fat_percent'))
    return { period: 'Last 7 Entries', picture: spark(points, 'carbs'), value: points.length ? fatRange(points.at(-1)!).replace('%', '') : NONE, unit: '%' }
  } },
  macro('kcal', 'Calories'), macro('protein', 'Protein'), macro('fat', 'Fat'), macro('carbs', 'Carbs'),
  { id: 'steps', title: 'Steps', section: 'general', body: (data) => {
    const points = values(metric(data, 'steps'))
    return { period: 'Last 7 Days', picture: spark(points, 'protein'), value: points.length ? points.at(-1)! : NONE, unit: 'steps' }
  } },
]

/** Other nutrients the user added as tiles, with the last seven days. */
export const tileCard = (key: string): CardDef | undefined => {
  const row = ROWS.find((r) => r.key === key)
  return row && {
    id: `tile:${key}`, title: row.label, section: 'nutrition', body: (data, today) => {
      const day = (d: string) => summarise(data.diary_entries.filter((e) => e.date === d), row.key)
      const s = day(today)
      const goal = targetFor(row.key, targetOn(data, today))
      return {
        period: 'Last 7 Days', value: s.have ? format(s.total) : NONE, unit: `${row.unit}${goal != null ? ` of ${format(goal)}` : ''}`,
        picture: <span className="muted small" aria-label="Last 7 days">{dates(today, 7).map((d) => { const x = day(d); return x.have ? format(x.total) : '–' }).join(' · ')}</span>,
      }
    },
  }
}

export const CARDS = FIXED
/** Shown until the user chooses otherwise. */
export const DEFAULT_LAYOUT = { order: [] as string[], hidden: ['balance', 'goal'] }
export const NUTRIENT_CHOICES = ROWS.filter((r) => !['kcal', 'protein', 'fat', 'carbs'].includes(r.key))
