import { describe, expect, it } from 'vitest'
import { parseAmount, switchUnit } from '../src/lib/units'

const units = [{ id: 'g', label: 'g', size: 1 }, { id: 'oz', label: 'oz', size: 28.3495 }, { id: 'piece', label: 'piece', size: 12.5 }, { id: 'serving', label: 'serving', size: 50 }]
const by = (id: string) => units.find((u) => u.id === id)!

describe('switching unit', () => {
  it('does not drift through a chain of units', () => {
    let held = null as ReturnType<typeof switchUnit> | null
    let item = { amount: 1, unit: 'serving', units }
    for (const id of ['g', 'oz', 'piece']) {
      held = switchUnit(held, item, by(id))
      item = { ...item, ...held.shown }
    }
    expect(item.amount).toBe(4)
  })
  it('starts again from an amount typed after switching', () => {
    const first = switchUnit(null, { amount: 1, unit: 'serving', units }, by('oz'))
    expect(switchUnit(first, { amount: 2, unit: 'oz', units }, by('g')).shown.amount).toBe(56.699)
  })
})

describe('typed amounts', () => {
  it('refuses nonsense and typing slips', () => {
    for (const text of ['abc', '-2', '1e9', '1/0', '999999999']) expect(parseAmount(text), text).toBeNull()
    expect(parseAmount('100000')).toBe(100000)
  })
})
