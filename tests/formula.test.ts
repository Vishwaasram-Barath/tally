import { describe, expect, it } from 'vitest'
import { formulaUsed } from '../src/lib/expenditure'

describe('BMR formula', () => {
  it('falls back to Mifflin-St Jeor, and says so, until Cunningham has a body fat figure', () => {
    expect(formulaUsed({ formula: 'cunningham' })).toBe('mifflin')
    expect(formulaUsed({ formula: 'cunningham', bodyFat: 15 })).toBe('cunningham')
    expect(formulaUsed({ formula: 'mifflin', bodyFat: 15 })).toBe('mifflin')
  })
})
