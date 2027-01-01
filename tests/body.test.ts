import { describe, expect, it } from 'vitest'
import { fromShownLength, stepsFromCsv, toShownLength } from '../src/lib/body'

describe('body', () => {
  it('stores cm whatever unit is typed', () => {
    const cm = fromShownLength(14, 'in')
    expect(cm).toBe(35.56)
    expect(toShownLength(cm, 'in')).toBe(14)
    expect(toShownLength(cm, 'cm')).toBe(35.6)
  })
  it('reads steps from a CSV, adding rows of the same day', () => {
    expect(stepsFromCsv('Date,Step count\n2027-01-01,"1,200"\n2027-01-01,300\nbad,5\n2027-01-02,\n2027-01-03,0')).toEqual([{ date: '2027-01-01', value: 1500 }, { date: '2027-01-03', value: 0 }])
    expect(() => stepsFromCsv('a,b')).toThrow(/date column/)
  })
})
