import { describe, expect, it } from 'vitest'
import { calmEffects } from './settingsStore'

describe('settings version 2: calm page by default', () => {
  it('switches the old default effects off', () => {
    expect(
      calmEffects({ skyEffects: 'auto', snow: true, cursorTrail: true, theme: 'dark' })
    ).toEqual({ skyEffects: 'off', snow: false, cursorTrail: false, theme: 'dark' })
  })

  it('keeps a choice the learner made', () => {
    expect(calmEffects({ skyEffects: 'full', snow: false, cursorTrail: true })).toEqual({
      skyEffects: 'full',
      snow: false,
      cursorTrail: false,
    })
    expect(calmEffects({ skyEffects: 'lite' })).toMatchObject({ skyEffects: 'lite' })
  })

  it('leaves anything that is not saved settings alone', () => {
    expect(calmEffects(null)).toBeNull()
    expect(calmEffects('x')).toBe('x')
  })
})
