import { describe, expect, it } from 'vitest'
import { EMPTY_LAYOUT, move, toggle, visible } from '../src/lib/layout'

const ids = ['a', 'b', 'c']

describe('layout', () => {
  it('reorders, hides and survives being saved and read back', () => {
    let layout = move(ids, EMPTY_LAYOUT, 'c', -1)
    layout = toggle(layout, 'a')
    const restored = JSON.parse(JSON.stringify(layout))
    expect(visible(ids, restored)).toEqual(['c', 'b'])
    expect(visible([...ids, 'new'], restored)).toEqual(['c', 'b', 'new'])
    expect(visible(ids, toggle(restored, 'a'))).toEqual(['a', 'c', 'b'])
  })
  it('ignores moves off the end and resets', () => {
    expect(move(ids, EMPTY_LAYOUT, 'a', -1)).toBe(EMPTY_LAYOUT)
    expect(visible(ids, EMPTY_LAYOUT)).toEqual(ids)
  })
})
