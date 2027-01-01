import { describe, expect, it } from 'vitest'
import { flux, rows, spanDates, stats } from '../src/lib/chart'
import { eta } from '../src/lib/goals'

const points = [{ date: '2026-12-28', value: 100 }, { date: '2026-12-30', value: 300 }]
const week = spanDates('1W', '2027-01-01', undefined)

describe('charts', () => {
  it('leaves empty days as gaps and averages without them', () => {
    const r = rows(week, 'day', { v: points })
    expect(r).toHaveLength(7)
    expect(r.filter((x) => x.v === null)).toHaveLength(5)
    expect(stats(points, week)).toEqual({ average: 200, difference: 200, count: 2 })
    expect(stats([], week)).toEqual({ average: null, difference: null, count: 0 })
  })
  it('groups by week and month', () => {
    expect(rows(week, 'week', { v: points }).map((x) => [x.date, x.v])).toEqual([['2026-12-21', null], ['2026-12-28', 200]])
    expect(rows(week, 'month', { v: points }).map((x) => x.date)).toEqual(['2026-12-01', '2027-01-01'])
  })
  it('covers all data for All', () => {
    expect(spanDates('All', '2027-01-01', '2026-12-01')).toHaveLength(32)
    expect(spanDates('1Y', '2027-01-01', undefined)).toHaveLength(365)
  })
  it('narrows the expenditure range as the data steadies', () => {
    const series = [1800, 2400, 1900, 2300, ...Array(16).fill(2100)].map((value, i) => ({ date: String(i), value }))
    const width = flux(series).map(([a, b]) => b - a)
    expect(width.at(-1)!).toBeLessThan(width[3])
  })
  it('gives the goal ETA of 10 May 2027', () => {
    expect(eta(52, 57, 0.5, '2027-01-01')).toBe('2027-05-10')
  })
})
