import { describe, expect, it } from 'vitest'
import { WARMUP_WORDS, isWarmingUp } from './beginner'

describe('isWarmingUp', () => {
  it('holds until the warm-up words have all been started', () => {
    expect(isWarmingUp(0)).toBe(true)
    expect(isWarmingUp(WARMUP_WORDS - 1)).toBe(true)
    expect(isWarmingUp(WARMUP_WORDS)).toBe(false)
  })
})
