/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { useSettings } from '@/store/settingsStore'
import { useVisited } from '@/store/visitedStore'
import { useStudy } from '@/store/studyStore'
import { PRACTICE, WARMUP_FRIENDLY } from '@/features/practice/entries'
import { WARMUP_WORDS } from '@/lib/beginner'
import { availableIn } from '@/lib/packContent'
import DiscoverCard from './DiscoverCard'

beforeEach(() => {
  useSettings.setState({ uiLang: 'en', currentLang: 'en' })
  useVisited.setState({ seen: [] })
  useStudy.setState({ progress: {} })
})
afterEach(cleanup)

const show = () =>
  render(
    <MemoryRouter>
      <DiscoverCard />
    </MemoryRouter>
  )

describe('DiscoverCard', () => {
  it('links to a practice screen of this pack that has not been opened', () => {
    show()
    const link = screen.getByRole('link', { name: /Try something new today/ })
    const to = link.getAttribute('href')!
    expect(availableIn(to, 'en')).toBe(true)
    expect(PRACTICE.some((e) => e.to === to)).toBe(true)
  })

  it('describes a shared screen with the current pack’s own examples', () => {
    // Everything but the collocations page has been opened: it is today's pick
    // for a learner past the warm-up.
    useSettings.setState({ currentLang: 'zh' })
    for (let id = 1; id <= WARMUP_WORDS; id++) useStudy.getState().recordAnswer('zh', id, true)
    useVisited.setState({ seen: PRACTICE.map((e) => e.to).filter((to) => to !== '/collocations') })
    show()
    const link = screen.getByRole('link', { name: /Try something new today/ })
    expect(link).toHaveAttribute('href', '/collocations')
    expect(link).toHaveTextContent('吃药')
    expect(link).not.toHaveTextContent('turn on the light')
  })

  it('offers a newcomer only a screen that suits a first week', () => {
    for (const code of ['en', 'zh', 'ko']) {
      useSettings.setState({ currentLang: code })
      show()
      const to = screen.getByRole('link', { name: /Try something new today/ }).getAttribute('href')!
      expect(WARMUP_FRIENDLY.has(to), `${code}: ${to}`).toBe(true)
      cleanup()
    }
  })

  it('leaves once every screen has been opened', () => {
    useVisited.setState({ seen: PRACTICE.map((e) => e.to) })
    const { container } = show()
    expect(container).toBeEmptyDOMElement()
  })

  it('remembers a visit only once', () => {
    useVisited.getState().visit('/roleplay')
    useVisited.getState().visit('/roleplay')
    expect(useVisited.getState().seen).toEqual(['/roleplay'])
  })
})
