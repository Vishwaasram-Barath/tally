import { describe, expect, it } from 'vitest'
import { DEFAULT_UNITS, formats } from '../src/lib/format'

const other = formats({ weight: 'lb', energy: 'kJ', length: 'in', height: 'ft', clock: 12, distance: 'miles' })

describe('units', () => {
  it('only change what is shown', () => {
    expect([other.weight(52), other.energy(100), other.time('13:05'), other.time('00:00')]).toEqual([114.6, 418, '1:05 pm', '12:00 am'])
    const back = formats(DEFAULT_UNITS)
    expect([back.weight(52), back.energy(100), back.time('13:05:00')]).toEqual([52, 100, '13:05'])
  })
  it('turns a typed pound value back into kg that shows the same', () => {
    for (const shown of [114.6, 150, 203.5]) expect(other.weight(other.toKg(shown))).toBe(shown)
  })
})
