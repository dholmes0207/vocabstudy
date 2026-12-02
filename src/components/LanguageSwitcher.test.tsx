/** @vitest-environment jsdom */
import { readFileSync } from 'node:fs'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { useData } from '@/store/dataStore'
import { useSettings } from '@/store/settingsStore'
import LanguageSwitcher from './LanguageSwitcher'

const manifest = JSON.parse(readFileSync('public/data/index.json', 'utf8'))

afterEach(cleanup)

describe('LanguageSwitcher', () => {
  it('names the button by the language being learned, not just its flag', () => {
    useData.setState({ manifest })
    useSettings.setState({ uiLang: 'en', currentLang: 'zh' })
    render(<LanguageSwitcher />)
    expect(screen.getByRole('button', { name: 'Learning: Chinese' })).toHaveAttribute(
      'aria-haspopup',
      'listbox'
    )
  })
})
