/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { useData } from '@/store/dataStore'
import { useSettings } from '@/store/settingsStore'
import { DataGate } from './DataGate'

afterEach(cleanup)

describe('DataGate', () => {
  it('explains a failed load in plain words, with the browser’s message aside', () => {
    useSettings.setState({ uiLang: 'en', currentLang: 'en' })
    useData.setState({
      status: 'error',
      error: 'Failed to fetch',
      ensureManifest: async () => {},
      loadLanguage: async () => {},
    })
    render(
      <DataGate>
        <p>lesson</p>
      </DataGate>
    )
    expect(screen.getByRole('heading', { name: "Couldn't load the word list" })).toBeInTheDocument()
    expect(screen.getByText(/Check your internet connection/)).toBeInTheDocument()
    expect(screen.getByText('(Failed to fetch)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.queryByText('lesson')).toBeNull()
  })
})
