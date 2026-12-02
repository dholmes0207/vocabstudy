import { describe, expect, it } from 'vitest'
import type { PosCategory, Word } from '@/types'
import {
  DISTRACTOR_NEIGHBOURS,
  buildSkeleton,
  checkFillAnswer,
  gapSentence,
  generateQuiz,
  makeQuestion,
} from './quiz'

function word(over: Partial<Word> & Pick<Word, 'id' | 'word'>): Word {
  return {
    ipa: '',
    viRead: '',
    pos: 'n.',
    posCategory: 'noun' as PosCategory,
    meaning: `nghĩa ${over.id}`,
    exampleEn: '',
    exampleVi: '',
    ...over,
  }
}

const pool: Word[] = Array.from({ length: 20 }, (_, i) =>
  word({ id: i + 1, word: `word${i + 1}`, meaning: `nghĩa ${i + 1}` })
)

describe('gapSentence', () => {
  const gapExample = (w: Word) => gapSentence(w)?.gapped ?? null

  it('blanks the headword out of its example sentence', () => {
    const w = word({ id: 1, word: 'ability', exampleEn: 'She has the ability to lead.' })
    expect(gapExample(w)).toBe('She has the _____ to lead.')
  })

  it('matches case-insensitively', () => {
    const w = word({ id: 1, word: 'ability', exampleEn: 'Ability matters.' })
    expect(gapExample(w)).toBe('_____ matters.')
  })

  it('matches whole words only, so "an" does not gut "another"', () => {
    const w = word({ id: 1, word: 'an', exampleEn: 'Another day, an apple.' })
    expect(gapExample(w)).toBe('Another day, _____ apple.')
  })

  it('tries each form of a slashed headword', () => {
    const w = word({ id: 1, word: 'a / an', exampleEn: 'I ate an apple.' })
    expect(gapExample(w)).toBe('I ate _____ apple.')
  })

  it('returns null when there is no example or the word is absent from it', () => {
    expect(gapExample(word({ id: 1, word: 'ability' }))).toBeNull()
    expect(gapExample(word({ id: 1, word: 'ability', exampleEn: 'Nothing here.' }))).toBeNull()
  })

  it('blanks an inflected form too — "hands" is the word "hand" in use', () => {
    const w = word({ id: 1, word: 'hand', exampleEn: 'She washed her hands before dinner.' })
    expect(gapExample(w)).toBe('She washed her _____ before dinner.')
  })

  it('blanks an irregular form', () => {
    const w = word({
      id: 1,
      word: 'go',
      pos: 'v.',
      posCategory: 'verb',
      exampleEn: 'They went home.',
    })
    expect(gapExample(w)).toBe('They _____ home.')
  })

  it('does not blow up on a headword containing regex metacharacters', () => {
    const w = word({ id: 1, word: 'e.g.', exampleEn: 'Use e.g. sparingly.' })
    expect(() => gapExample(w)).not.toThrow()
  })
})

describe('buildSkeleton', () => {
  it('is deterministic — the same word always yields the same skeleton', () => {
    expect(buildSkeleton('ability')).toEqual(buildSkeleton('ability'))
  })

  it('keeps the first and last letter and hides alternating middle letters', () => {
    const cells = buildSkeleton('ability')
    // a b i l i t y -> middle letters are b,i,l,i,t; the 2nd and 4th go away.
    const rendered = cells.map((c) => (c.revealed ? c.ch : '_')).join('')
    expect(rendered).toBe('ab_l_ty')
    expect(cells).toHaveLength('ability'.length)
    expect(cells[0].revealed).toBe(true)
    expect(cells[cells.length - 1].revealed).toBe(true)
  })

  it('always leaves something to recall for words of 3+ letters', () => {
    for (const w of ['cat', 'door', 'ability', 'understand']) {
      expect(buildSkeleton(w).some((c) => !c.revealed)).toBe(true)
    }
  })

  it('hides the last letter of a two-letter word, so "is" is not given away', () => {
    const rendered = buildSkeleton('is')
      .map((c) => (c.revealed ? c.ch : '_'))
      .join('')
    expect(rendered).toBe('i_')
  })

  it('hides part of a Korean word too, one block counting as one letter', () => {
    const show = (w: string) =>
      buildSkeleton(w)
        .map((c) => (c.revealed ? c.ch : '_'))
        .join('')
    expect(show('사람')).toBe('사_')
    expect(show('도서관')).toBe('도_관')
  })

  it('never hides a non-letter character', () => {
    for (const c of buildSkeleton('ice cream')) {
      if (!c.isLetter) expect(c.revealed).toBe(true)
    }
  })

  it('uses the first form of a slashed headword', () => {
    expect(
      buildSkeleton('a / an')
        .map((c) => c.ch)
        .join('')
    ).toBe('a')
  })
})

describe('checkFillAnswer', () => {
  const w = word({ id: 1, word: 'a / an' })

  it('accepts any form of a slashed headword', () => {
    expect(checkFillAnswer(w, 'a')).toBe(true)
    expect(checkFillAnswer(w, 'an')).toBe(true)
  })

  it('ignores case, surrounding space and repeated inner spaces', () => {
    const ice = word({ id: 2, word: 'ice cream' })
    expect(checkFillAnswer(ice, '  ICE   cream ')).toBe(true)
  })

  it('accepts the form used in the sentence as well as the headword', () => {
    const hand = word({ id: 3, word: 'hand' })
    expect(checkFillAnswer(hand, 'hands', 'hands')).toBe(true)
    expect(checkFillAnswer(hand, 'hand', 'hands')).toBe(true)
    expect(checkFillAnswer(hand, 'hans', 'hands')).toBe(false)
  })

  it('rejects empty, whitespace-only and wrong answers', () => {
    expect(checkFillAnswer(w, '')).toBe(false)
    expect(checkFillAnswer(w, '   ')).toBe(false)
    expect(checkFillAnswer(w, 'the')).toBe(false)
  })
})

describe('makeQuestion', () => {
  it('offers 4 options with exactly one correct answer', () => {
    for (const mode of ['en-to-vi', 'vi-to-en', 'listen'] as const) {
      const q = makeQuestion(pool[0], pool, mode)
      expect(q.options).toHaveLength(4)
      expect(q.options.filter((o) => o.correct)).toHaveLength(1)
    }
  })

  it('never repeats an option label — duplicates would make two answers right', () => {
    // Many Vietnamese meanings collide in the real dataset; distractors must be
    // deduplicated on the text actually shown, not on word id.
    const colliding = [
      word({ id: 1, word: 'big', meaning: 'to lớn' }),
      word({ id: 2, word: 'large', meaning: 'to lớn' }),
      word({ id: 3, word: 'huge', meaning: 'to lớn' }),
      word({ id: 4, word: 'small', meaning: 'nhỏ' }),
      word({ id: 5, word: 'tiny', meaning: 'bé xíu' }),
      word({ id: 6, word: 'fast', meaning: 'nhanh' }),
    ]
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion(colliding[0], colliding, 'en-to-vi')
      const labels = q.options.map((o) => o.text)
      expect(new Set(labels).size).toBe(labels.length)
    }
  })

  it('never offers the target word itself as a distractor', () => {
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion(pool[0], pool, 'vi-to-en')
      const wrong = q.options.filter((o) => !o.correct)
      expect(wrong.every((o) => o.wordId !== pool[0].id)).toBe(true)
    }
  })

  it('asks for the meaning in en-to-vi and for the word in vi-to-en', () => {
    const target = word({ id: 1, word: 'ability', meaning: 'khả năng' })
    const p = [target, ...pool]
    expect(makeQuestion(target, p, 'en-to-vi')).toMatchObject({
      prompt: 'ability',
      answer: 'khả năng',
    })
    expect(makeQuestion(target, p, 'vi-to-en')).toMatchObject({
      prompt: 'khả năng',
      answer: 'ability',
    })
  })

  it('produces no options for typing modes', () => {
    for (const mode of ['fill', 'spell'] as const) {
      expect(makeQuestion(pool[0], pool, mode).options).toEqual([])
    }
  })

  it('records the hidden form so the checker and the feedback can use it', () => {
    const hand = word({ id: 50, word: 'hand', exampleEn: 'Wash your hands.' })
    expect(makeQuestion(hand, [hand, ...pool], 'fill')).toMatchObject({
      prompt: 'Wash your _____.',
      surface: 'hands',
    })
  })

  describe('context mode (pick the word that fits the sentence)', () => {
    const hand = word({
      id: 50,
      word: 'hand',
      meaning: 'bàn tay',
      exampleEn: 'Wash your hands.',
      exampleVi: 'Rửa tay đi.',
    })
    const p = [hand, ...pool]

    it('shows the gapped sentence and offers four English words', () => {
      const q = makeQuestion(hand, p, 'context')
      expect(q.prompt).toBe('Wash your _____.')
      expect(q.answer).toBe('hand')
      expect(q.surface).toBe('hands')
      expect(q.options).toHaveLength(4)
      expect(q.options.find((o) => o.correct)?.text).toBe('hand')
    })

    it('gives the Vietnamese sentence as the hint, so the learner reasons from meaning', () => {
      expect(makeQuestion(hand, p, 'context').hint).toBe('Rửa tay đi.')
    })

    it('falls back to picking the English word when the example cannot be gapped', () => {
      const bare = word({ id: 51, word: 'ability', meaning: 'khả năng' })
      const q = makeQuestion(bare, [bare, ...pool], 'context')
      expect(q.mode).toBe('vi-to-en')
      expect(q.prompt).toBe('khả năng')
    })
  })

  it('falls back to the meaning when fill mode cannot gap the example', () => {
    const noExample = word({ id: 99, word: 'ability', meaning: 'khả năng' })
    expect(makeQuestion(noExample, pool, 'fill').prompt).toBe('khả năng')
  })
})

describe("distractors at the learner's level", () => {
  // 200 nouns in course order; the pack is ordered the same way.
  const course: Word[] = Array.from({ length: 200 }, (_, i) =>
    word({ id: i + 1, word: `noun${i + 1}`, meaning: `nghĩa ${i + 1}` })
  )

  it('draws wrong options from the words next to the target in course order', () => {
    for (let run = 0; run < 30; run++) {
      const q = makeQuestion(course[99], course, 'en-to-vi')
      const others = q.options.filter((o) => !o.correct)
      expect(others).toHaveLength(3)
      for (const o of others)
        expect(Math.abs(o.wordId! - 100)).toBeLessThanOrEqual(DISTRACTOR_NEIGHBOURS)
    }
  })

  it('never offers another form of the same word ("went" also fits a gap for "go")', () => {
    const verb = (id: number, w: string) => word({ id, word: w, pos: 'v.', posCategory: 'verb' })
    const go = word({
      id: 1,
      word: 'go',
      pos: 'v.',
      posCategory: 'verb',
      exampleEn: 'We go to the beach every summer.',
    })
    const verbs = [
      go,
      verb(2, 'went'),
      verb(3, 'goes'),
      verb(4, 'eat'),
      verb(5, 'see'),
      verb(6, 'run'),
    ]
    for (let run = 0; run < 20; run++) {
      const texts = makeQuestion(go, verbs, 'context').options.map((o) => o.text)
      expect(texts).not.toContain('went')
      expect(texts).not.toContain('goes')
    }
    const said = verb(7, 'said')
    for (let run = 0; run < 20; run++) {
      const texts = makeQuestion(
        said,
        [said, verb(8, 'say'), ...verbs.slice(3)],
        'vi-to-en'
      ).options
      expect(texts.map((o) => o.text)).not.toContain('say')
    }
  })

  it('still finds three for a target outside the pool or in a tiny pool', () => {
    const stranger = word({ id: 999, word: 'stranger' })
    expect(makeQuestion(stranger, course, 'en-to-vi').options).toHaveLength(4)
    expect(makeQuestion(course[0], course.slice(0, 4), 'en-to-vi').options).toHaveLength(4)
  })
})

describe('a gap for a grammar word', () => {
  const grammar = (id: number, w: string, posCategory: PosCategory) =>
    word({ id, word: w, pos: 'x', posCategory, meaning: `nghĩa ${w}` })
  const aAn = word({
    id: 1,
    word: 'a / an',
    pos: 'art.',
    posCategory: 'article',
    exampleEn: 'She has a book and an apple.',
    exampleVi: 'Cô ấy có một quyển sách và một quả táo.',
  })
  const pack = [
    grammar(2, 'the', 'article'),
    aAn,
    grammar(3, 'this', 'determiner'),
    grammar(4, 'his', 'determiner'),
    grammar(5, 'of', 'preposition'),
    grammar(6, 'you', 'pronoun'),
    ...Array.from({ length: 10 }, (_, i) => word({ id: 10 + i, word: `noun${i}` })),
  ]

  it('offers the form the gap needs and no other word that could fill it', () => {
    for (let run = 0; run < 20; run++) {
      const q = makeQuestion(aAn, pack, 'context')
      expect(q.prompt).toBe('She has _____ book and an apple.')
      expect(q.options.find((o) => o.correct)?.text).toBe('a')
      const wrong = q.options.filter((o) => !o.correct).map((o) => o.text)
      expect(wrong).toHaveLength(3)
      for (const t of wrong) expect(t).toMatch(/^noun/)
    }
  })
})

describe('generateQuiz', () => {
  it('asks one question per word, capped by limit', () => {
    expect(generateQuiz({ words: pool, pool })).toHaveLength(pool.length)
    expect(generateQuiz({ words: pool, pool, limit: 5 })).toHaveLength(5)
  })

  it('does not ask about the same word twice', () => {
    const ids = generateQuiz({ words: pool, pool }).map((q) => q.wordId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('only uses the requested modes', () => {
    const qs = generateQuiz({ words: pool, pool, modes: ['spell'] })
    expect(qs.every((q) => q.mode === 'spell')).toBe(true)
  })

  it('falls back to the multiple-choice modes when given an empty list', () => {
    const qs = generateQuiz({ words: pool, pool, modes: [] })
    expect(qs.every((q) => ['en-to-vi', 'vi-to-en', 'listen'].includes(q.mode))).toBe(true)
  })

  it('handles an empty word list', () => {
    expect(generateQuiz({ words: [], pool })).toEqual([])
  })
})

describe('checkFillAnswer in pinyin', () => {
  const xiexie = word({ id: 50, word: '谢谢', viRead: 'xièxie' })
  it('accepts a Chinese word typed in pinyin, tones aside', () => {
    expect(checkFillAnswer(xiexie, '谢谢')).toBe(true)
    expect(checkFillAnswer(xiexie, 'xiexie')).toBe(true)
    expect(checkFillAnswer(xiexie, 'xie4 xie')).toBe(true)
    expect(checkFillAnswer(xiexie, 'xie')).toBe(false)
  })
  it('never reads a Vietnamese-style respelling as an answer', () => {
    const ko = word({ id: 51, word: '사람', viRead: 'xa-ram' })
    expect(checkFillAnswer(ko, 'xaram')).toBe(false)
  })
})
