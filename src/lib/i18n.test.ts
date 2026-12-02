import { describe, expect, it } from 'vitest'
import { aOrAn, pick, tx, voiceLabel } from './i18n'
import { useSettings } from '@/store/settingsStore'

describe('i18n', () => {
  it('picks the pair member for a language', () => {
    expect(pick('vi', 'Cài đặt', 'Settings')).toBe('Cài đặt')
    expect(pick('en', 'Cài đặt', 'Settings')).toBe('Settings')
  })

  it('defaults to English and follows the setting', () => {
    expect(useSettings.getState().uiLang).toBe('en')
    expect(tx('Học', 'Learn')).toBe('Learn')
    useSettings.getState().setUiLang('vi')
    expect(tx('Học', 'Learn')).toBe('Học')
    useSettings.getState().setUiLang('en')
  })
})

describe('aOrAn', () => {
  it('puts "an" before a vowel and "a" before the rest', () => {
    expect(aOrAn('English')).toBe('an English')
    expect(aOrAn('Korean')).toBe('a Korean')
    expect(aOrAn('Chinese')).toBe('a Chinese')
  })
})

describe('voiceLabel', () => {
  it('reads the Vietnamese voice labels in English for the English interface', () => {
    expect(voiceLabel('Aria — Nữ (Mỹ) 🇺🇸', 'en')).toBe('Aria — Female (US) 🇺🇸')
    expect(voiceLabel('Yunxi — Nam (Phổ thông) 🇨🇳', 'en')).toBe('Yunxi — Male (Mandarin) 🇨🇳')
    expect(voiceLabel('SunHi — Nữ (Seoul) 🇰🇷', 'en')).toBe('SunHi — Female (Seoul) 🇰🇷')
    expect(voiceLabel('Aria — Nữ (Mỹ) 🇺🇸', 'vi')).toBe('Aria — Nữ (Mỹ) 🇺🇸')
  })
})
