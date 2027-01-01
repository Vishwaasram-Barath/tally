import { describe, expect, it } from 'vitest'
import { foodEmoji } from '../src/lib/foodEmoji'

describe('food emoji', () => {
  it('matches whole words, dishes before ingredients', () => {
    expect(['Banana (medium)', 'Yogurt Greek Style', 'Egg fried rice', 'Eggs', 'Steak', 'Green tea', 'Brinjal', 'Something odd'].map((n) => foodEmoji(n)))
      .toEqual(['🍌', '🥣', '🍚', '🍳', '🥩', '🍵', '🍆', '🍽️'])
    expect([foodEmoji('Dal', '🍽️'), foodEmoji('Dal', '🥗')]).toEqual(['🍛', '🥗'])
    expect(foodEmoji('Nature 125g x 4', null, 'Activia yoghurt')).toBe('🥣')
  })
})
