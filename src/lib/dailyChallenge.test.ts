import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { LanguagePack } from '@/types'
import {
  CHALLENGE_SIZE,
  CHALLENGE_POOL,
  challengeQuestions,
  challengeWords,
  recordChallenge,
} from './dailyChallenge'

const en = JSON.parse(readFileSync('public/data/en.json', 'utf8')) as LanguagePack

describe('the daily challenge', () => {
  it('gives everyone the same five words on a day, and other words the next day', () => {
    const a = challengeWords(en.words, 'en', 20000).map((w) => w.id)
    const b = challengeWords(en.words, 'en', 20000).map((w) => w.id)
    expect(a).toEqual(b)
    expect(new Set(a).size).toBe(CHALLENGE_SIZE)
    expect(challengeWords(en.words, 'en', 20001).map((w) => w.id)).not.toEqual(a)
    expect(challengeWords(en.words, 'zh', 20000).map((w) => w.id)).not.toEqual(a)
  })

  it('picks the day words among the most common ones', () => {
    const common = new Set(en.words.slice(0, CHALLENGE_POOL).map((w) => w.id))
    for (let day = 20000; day < 20060; day++)
      for (const w of challengeWords(en.words, 'en', day)) expect(common.has(w.id)).toBe(true)
  })

  it('asks the day words in reading, listening and recall questions', () => {
    const qs = challengeQuestions(en.words, 'en', 20000)
    expect(qs.map((q) => q.mode)).toEqual(['en-to-vi', 'listen', 'vi-to-en', 'en-to-vi', 'listen'])
  })

  it('keeps the better score of a day, and the best score ever', () => {
    let rec = recordChallenge(undefined, 10, 3, 5)
    rec = recordChallenge(rec, 11, 4, 5)
    rec = recordChallenge(rec, 11, 2, 5)
    expect(rec).toMatchObject({ day: 11, correct: 4, best: 4 })
    expect(recordChallenge(rec, 14, 2, 5)).toMatchObject({ day: 14, correct: 2, best: 4 })
  })
})
