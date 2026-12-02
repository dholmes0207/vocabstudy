/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { useSettings } from '@/store/settingsStore'
import PosBadge from './PosBadge'

beforeEach(() => useSettings.setState({ uiLang: 'en' }))
afterEach(cleanup)

describe('PosBadge', () => {
  it('names a real part of speech', () => {
    render(<PosBadge category="verb" />)
    expect(screen.getByText('Verb')).toBeInTheDocument()
  })

  it('shows nothing for "other" (你好, 谢谢): the label tells a learner nothing', () => {
    const { container } = render(<PosBadge category="other" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('still shows the word’s own label when it has one', () => {
    render(<PosBadge category="other" raw="interj." />)
    expect(screen.getByText('interj.')).toBeInTheDocument()
  })
})
