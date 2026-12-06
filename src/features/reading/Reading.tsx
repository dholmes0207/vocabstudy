import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  Square,
  Baseline,
  Languages,
  Mic,
  Snail,
  PenLine,
  Volume2,
  X,
} from 'lucide-react'
import type { CardPhase, Word } from '@/types'
import { useData } from '@/store/dataStore'
import { useSettings } from '@/store/settingsStore'
import { NO_CARDS, useStudy } from '@/store/studyStore'
import { useReading } from '@/store/readingStore'
import { prefetchAudio, pronounce, stopPronounce, textAudio, wordAudio } from '@/lib/audio'
import {
  buildGlossary,
  glossInLine,
  loadReadingPack,
  phaseCounts,
  storyWords,
  readingXp,
  shuffleOptions,
  type ReadingPack,
  type Story,
} from '@/lib/reading'
import { buzz } from '@/lib/sound'
import { useT } from '@/lib/i18n'
import { useTargetLang } from '@/hooks/useTargetLang'
import { CenterSpinner } from '@/components/DataGate'
import SessionComplete from '@/components/SessionComplete'
import SaveWordButton from '@/components/SaveWordButton'
import { DictationRound } from '@/features/dictation/Dictation'
import SpeakAloud from '@/components/SpeakAloud'
import { useReadingLabel } from '@/hooks/useReadingLabel'
import { tokenize } from '@/lib/games'
import { phaseOf } from '@/lib/srs'

// "Đọc truyện ngắn" (docs/design/reading.md): short graded stories in the
// language being learned (public/data/reading/<code>.json). Tap any word from
// the pack to see what it means, show the Vietnamese line by line when you need
// it, then answer a few questions.

function useReadingPack(): { pack: ReadingPack | null; error: boolean } {
  const code = useSettings((s) => s.currentLang)
  const [state, setState] = useState<{ pack: ReadingPack | null; error: boolean }>({
    pack: null,
    error: false,
  })
  useEffect(() => {
    let alive = true
    loadReadingPack(code)
      .then((pack) => alive && setState({ pack, error: false }))
      .catch(() => alive && setState({ pack: null, error: true }))
    return () => {
      alive = false
    }
  }, [code])
  return state
}

export default function Reading() {
  const t = useT()
  const { storyId } = useParams()
  const { pack, error } = useReadingPack()
  if (error)
    return (
      <p className="card p-6 text-slate-500 dark:text-slate-400">
        {t('Ngôn ngữ này chưa có truyện đọc.', 'There are no stories for this language yet.')}
      </p>
    )
  if (!pack) return <CenterSpinner />
  const story = storyId ? pack.stories.find((s) => s.id === storyId) : undefined
  if (storyId && !story)
    return (
      <p className="card p-6">
        {t('Không tìm thấy truyện này.', 'This story was not found.')}{' '}
        <Link to="/reading" className="font-medium text-brand-600 dark:text-brand-300">
          {t('Về danh sách truyện', 'Back to the stories')}
        </Link>
      </p>
    )
  // The next story in the list, offered when this one is finished (Du Chinese's
  // "next lesson", docs/design/reading.md).
  const next = story ? pack.stories[pack.stories.indexOf(story) + 1] : undefined
  return story ? <StoryView key={story.id} story={story} next={next} /> : <StoryList pack={pack} />
}

function StoryList({ pack }: { pack: ReadingPack }) {
  const t = useT()
  const L = useTargetLang()
  const progress = useReading((s) => s.progress)
  return (
    <div className="space-y-6 animate-fade-in">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight">
          <span className="text-aurora">{t('Đọc truyện ngắn', 'Short stories')}</span>{' '}
          <span aria-hidden="true">📖</span>
        </h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {t(
            `Truyện ngắn bằng ${L.vi} dễ hiểu. Chạm vào một từ để xem nghĩa, mở bản dịch khi cần, rồi trả lời vài câu hỏi.`,
            `Short stories in easy ${L.en}. Tap a word to see its meaning, open the translation when you need it, then answer a few questions.`
          )}
        </p>
      </header>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {pack.stories.map((s) => {
          const rec = progress[s.id]
          return (
            <li key={s.id} className="min-w-0">
              <Link
                to={`/reading/${s.id}`}
                className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5"
              >
                <span
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-2xl dark:bg-brand-950"
                  aria-hidden="true"
                >
                  {s.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {s.level} · {t(`${s.sentences.length} câu`, `${s.sentences.length} sentences`)}
                  </span>
                  <span className="block font-bold">{t(...s.title)}</span>
                </span>
                {rec ? (
                  rec.best === 100 ? (
                    <CheckCircle2
                      className="h-6 w-6 shrink-0 text-emerald-500"
                      aria-label={t('Hiểu trọn', 'Fully understood')}
                    />
                  ) : (
                    <span className="shrink-0 text-sm font-bold tabular-nums text-slate-500 dark:text-slate-400">
                      {rec.best}%
                    </span>
                  )
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** How a story word is underlined at each stage of learning it (task 4.3 in docs/PLAN.md). */
const PHASE_UNDERLINE: Record<CardPhase, string> = {
  new: 'decoration-slate-400 decoration-dotted',
  learning: 'decoration-amber-500 decoration-2',
  review: 'decoration-sky-500 decoration-2',
  mastered: 'decoration-emerald-500 decoration-2',
}
const PHASE_DOT: Record<CardPhase, string> = {
  new: 'bg-slate-400',
  learning: 'bg-amber-500',
  review: 'bg-sky-500',
  mastered: 'bg-emerald-500',
}
const PHASE_LABEL: Record<CardPhase, [string, string]> = {
  new: ['Chưa học', 'Not learned yet'],
  learning: ['Đang học', 'Learning'],
  review: ['Đang ôn', 'Reviewing'],
  mastered: ['Thành thạo', 'Mastered'],
}
const PHASES: CardPhase[] = ['mastered', 'review', 'learning', 'new']

/** "You know 12 of the 30 course words in this story", with the colour key. */
function WordLegend({ counts, total }: { counts: Record<CardPhase, number>; total: number }) {
  const t = useT()
  if (total === 0) return null
  const met = total - counts.new
  return (
    <div className="text-sm text-slate-600 dark:text-slate-300">
      <p>
        {t(
          `Truyện có ${total} từ của khoá; bạn đã học ${met} từ.`,
          `This story has ${total} course words; you have learned ${met}.`
        )}
      </p>
      <ul
        className="mt-1 flex flex-wrap gap-x-3 gap-y-1"
        aria-label={t('Chú thích màu', 'Colour key')}
      >
        {PHASES.map((p) => (
          <li key={p} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${PHASE_DOT[p]}`} aria-hidden="true" />
            {t(...PHASE_LABEL[p])} ({counts[p]})
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Read-aloud speed when "Đọc chậm" is on, relative to the learner's own rate. */
const SLOW = 0.7

function StoryView({ story, next }: { story: Story; next?: Story }) {
  const t = useT()
  const readLabel = useReadingLabel('đọc gần giống', 'sounds like')
  const pack = useData((s) => s.pack)!
  const rate = useSettings((s) => s.ttsRate)
  const glossary = useMemo(() => buildGlossary(pack.words), [pack.words])
  const byId = useMemo(() => new Map(pack.words.map((w) => [w.id, w])), [pack.words])
  // Words coloured by how far the learner has got with them (task 4.3).
  const code = useSettings((s) => s.currentLang)
  const cards = useStudy((s) => s.progress[code]?.cards ?? NO_CARDS)
  const words = useMemo(() => storyWords(story, glossary, byId), [story, glossary, byId])
  const counts = phaseCounts(words, cards)
  const [showVi, setShowVi] = useState(false)
  // One sentence's translation at a time, for a reader who only needs help here
  // and there (Du Chinese's "sentence meaning").
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set())
  const toggleLine = (i: number) =>
    setOpened((o) => {
      const n = new Set(o)
      if (!n.delete(i)) n.add(i)
      return n
    })
  const [slow, setSlow] = useState(false)
  // "Nghe – chép" the whole story, sentence by sentence (Daily Dictation's way).
  const [dictate, setDictate] = useState(false)
  // "Đọc theo": say each sentence after the model, scored line by line.
  const [speak, setSpeak] = useState(false)
  // Chinese stories carry a pinyin line per sentence; other packs read as written.
  const hasRead = story.sentences.some((s) => s.read)
  const readName = useReadingLabel('cách đọc', 'reading')
  const [showRead, setShowRead] = useState(false)
  const [gloss, setGloss] = useState<Word | null>(null)
  const [quiz, setQuiz] = useState(false)

  // The line being read aloud. "Nghe cả bài" reads one sentence after another,
  // so the line lights up as it is spoken; a newer play or Stop bumps `run` and
  // the old chain's callbacks (a cancelled utterance still fires onEnd) do nothing.
  const [reading, setReading] = useState<{ line: number; all: boolean } | null>(null)
  const run = useRef(0)
  const lineRefs = useRef<(HTMLDivElement | null)[]>([])

  const playLine = (line: number, all: boolean) => {
    const id = ++run.current
    setReading({ line, all })
    lineRefs.current[line]?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    pronounce({
      audioSrc: textAudio(story.sentences[line].en),
      text: story.sentences[line].en,
      lang: pack.meta.ttsLang,
      rate: slow ? rate * SLOW : rate,
      onEnd: () => {
        if (id !== run.current) return
        if (all && line + 1 < story.sentences.length) playLine(line + 1, true)
        else setReading(null)
      },
    })
  }
  const stop = () => {
    run.current++
    stopPronounce()
    setReading(null)
  }

  // Leaving the story (or opening the quiz) stops the voice.
  useEffect(
    () => () => {
      run.current++
      stopPronounce()
    },
    []
  )

  // Every sentence's clip as the story opens, and a tapped word's: the first
  // tap otherwise waits 1–2 s on mobile data.
  useEffect(() => prefetchAudio(story.sentences.map((s) => textAudio(s.en))), [story])
  useEffect(() => prefetchAudio([gloss && wordAudio(gloss.id)]), [gloss])
  // Escape closes the word's meaning, as with the app's other pop-ups.
  useEffect(() => {
    if (!gloss) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setGloss(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [gloss])

  if (quiz) return <StoryQuiz story={story} nextStory={next} onBack={() => setQuiz(false)} />
  if (dictate)
    return (
      <DictationRound
        items={story.sentences.map((s, i) => ({
          key: `${story.id}-${i}`,
          text: s.en,
          vi: s.vi,
          read: s.read,
          audioSrc: textAudio(s.en),
        }))}
        caption={`${story.emoji} ${story.title[1]}`}
        onExit={() => setDictate(false)}
      />
    )
  if (speak)
    return (
      <article className="mx-auto max-w-2xl space-y-5 animate-fade-in">
        <button
          type="button"
          onClick={() => setSpeak(false)}
          className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-brand-600"
        >
          <ArrowLeft className="h-4 w-4" /> {t('Về truyện', 'Back to the story')}
        </button>
        <h1 className="text-2xl font-extrabold tracking-tight">
          {story.emoji} {story.title[1]}
        </h1>
        <SpeakAloud
          key={story.id}
          examples={story.sentences}
          count={story.sentences.length}
          lang={pack.meta.ttsLang}
        />
      </article>
    )

  return (
    <article className="mx-auto max-w-2xl space-y-5 animate-fade-in">
      <Link
        to="/reading"
        className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" /> {t('Tất cả truyện', 'All stories')}
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">
            {story.emoji} {story.level}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{story.title[1]}</h1>
          <p className="text-slate-500 dark:text-slate-400">{story.title[0]}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {reading?.all ? (
            <button
              className="btn-secondary !border-brand-400 !text-brand-700 dark:!text-brand-300"
              onClick={stop}
            >
              <Square className="h-4 w-4" /> {t('Dừng', 'Stop')}
            </button>
          ) : (
            <button className="btn-secondary" onClick={() => playLine(0, true)}>
              <Volume2 className="h-4 w-4" /> {t('Nghe cả bài', 'Listen')}
            </button>
          )}
          <button
            className={`btn-secondary ${showVi ? '!border-brand-400 !text-brand-700 dark:!text-brand-300' : ''}`}
            onClick={() => setShowVi((v) => !v)}
            aria-pressed={showVi}
          >
            <Languages className="h-4 w-4" /> {t('Bản dịch', 'Translation')}
          </button>
          {hasRead && (
            <button
              className={`btn-secondary ${showRead ? '!border-brand-400 !text-brand-700 dark:!text-brand-300' : ''}`}
              onClick={() => setShowRead((v) => !v)}
              aria-pressed={showRead}
            >
              <Baseline className="h-4 w-4" /> {readName}
            </button>
          )}
          <button
            className={`btn-secondary ${slow ? '!border-brand-400 !text-brand-700 dark:!text-brand-300' : ''}`}
            onClick={() => setSlow((v) => !v)}
            aria-pressed={slow}
          >
            <Snail className="h-4 w-4" /> {t('Đọc chậm', 'Slow')}
          </button>
          <button
            className="btn-secondary"
            onClick={() => {
              stop()
              setDictate(true)
            }}
          >
            <PenLine className="h-4 w-4" /> {t('Nghe – chép', 'Dictation')}
          </button>
          <button
            className="btn-secondary"
            onClick={() => {
              stop()
              setSpeak(true)
            }}
          >
            <Mic className="h-4 w-4" /> {t('Đọc theo', 'Read aloud')}
          </button>
        </div>
      </header>

      <p className="text-sm text-slate-500 dark:text-slate-400">
        {t(
          'Chạm vào từ có gạch chân để xem nghĩa.',
          'Tap an underlined word to see what it means.'
        )}
      </p>
      <WordLegend counts={counts} total={words.length} />

      <section className="card space-y-4 p-5 text-lg leading-relaxed">
        {story.sentences.map((line, i) => (
          <div
            key={i}
            ref={(el) => {
              lineRefs.current[i] = el
            }}
            className={`-mx-2 rounded-xl px-2 transition-colors ${
              reading?.line === i ? 'bg-brand-50 dark:bg-brand-950/60' : ''
            }`}
            aria-current={reading?.line === i ? 'true' : undefined}
          >
            <p>
              {tokenize(line.en).map((token, j) => {
                const w = glossInLine(token, line, glossary, byId)
                return (
                  <span key={j}>
                    {w ? (
                      <button
                        type="button"
                        onClick={() => setGloss(w)}
                        title={t(...PHASE_LABEL[phaseOf(cards[w.id])])}
                        className={`min-w-6 rounded text-center underline underline-offset-4 hover:bg-brand-50 dark:hover:bg-brand-950 ${PHASE_UNDERLINE[phaseOf(cards[w.id])]}`}
                      >
                        {token}
                      </button>
                    ) : (
                      token
                    )}
                    {/* Chinese is written without spaces (its words are split by
                        invisible breaks); every other language gets one back. */}
                    {line.en.includes(' ') ? ' ' : ''}
                  </span>
                )
              })}
              <button
                type="button"
                onClick={() => playLine(i, false)}
                className="ml-1 inline-grid h-7 w-7 place-items-center rounded-full align-middle text-slate-500 dark:text-slate-400 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800"
                aria-label={t('Nghe câu này', 'Listen to this sentence')}
              >
                <Volume2 className="h-4 w-4" />
              </button>
              {!showVi && (
                <button
                  type="button"
                  onClick={() => toggleLine(i)}
                  aria-pressed={opened.has(i)}
                  className={`inline-grid h-7 w-7 place-items-center rounded-full align-middle hover:bg-slate-100 dark:hover:bg-slate-800 ${
                    opened.has(i) ? 'text-brand-600 dark:text-brand-300' : 'text-slate-500'
                  }`}
                  aria-label={t('Nghĩa của câu này', "This sentence's meaning")}
                >
                  <Languages className="h-4 w-4" />
                </button>
              )}
            </p>
            {showRead && line.read && (
              <p className="mt-0.5 text-base text-slate-600 dark:text-slate-300">{line.read}</p>
            )}
            {(showVi || opened.has(i)) && (
              <p className="mt-0.5 text-base text-slate-500 dark:text-slate-400">{line.vi}</p>
            )}
          </div>
        ))}
      </section>

      <button
        className="btn-primary h-12 w-full"
        onClick={() => {
          setGloss(null)
          setQuiz(true)
        }}
      >
        <BookOpenText className="h-5 w-5" />
        {t(
          `Trả lời ${story.questions.length} câu hỏi`,
          `Answer ${story.questions.length} questions`
        )}
      </button>

      {/* The meaning card floats over the bottom of the screen: room to scroll
          the last lines and the questions button above it. */}
      {gloss && <div aria-hidden="true" className="h-40" />}

      {gloss &&
        createPortal(
          <div
            role="dialog"
            aria-label={gloss.word}
            className="card fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-40 mx-auto max-w-md !bg-white p-4 shadow-xl animate-fade-in dark:!bg-slate-900 lg:bottom-6"
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => {
                  // The word's own voice ends the story read-through first.
                  stop()
                  pronounce({
                    audioSrc: wordAudio(gloss.id),
                    text: gloss.word,
                    lang: pack.meta.ttsLang,
                    rate,
                  })
                }}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300"
                aria-label={t('Nghe từ này', 'Listen to this word')}
              >
                <Volume2 className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold">
                  {gloss.emoji && <span aria-hidden="true">{gloss.emoji} </span>}
                  {gloss.word}
                </p>
                {gloss.viRead && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {readLabel} <b>{gloss.viRead}</b>
                  </p>
                )}
                <p className="mt-1 font-semibold text-brand-700 dark:text-brand-300">
                  {gloss.meaning}
                </p>
                <div className="mt-3">
                  <SaveWordButton wordId={gloss.id} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGloss(null)}
                className="btn-ghost -m-1 h-8 w-8 shrink-0 !p-0"
                aria-label={t('Đóng', 'Close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </article>
  )
}

function StoryQuiz({
  story,
  nextStory,
  onBack,
}: {
  story: Story
  nextStory?: Story
  onBack: () => void
}) {
  const t = useT()
  const code = useSettings((s) => s.currentLang)
  const soundOn = useSettings((s) => s.soundEnabled)
  const record = useReading((s) => s.record)
  const addPlayXp = useStudy((s) => s.addPlayXp)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const [finished, setFinished] = useState<{ xp: number } | null>(null)
  const [questions] = useState(() => story.questions.map((x) => shuffleOptions(x)))
  const q = questions[idx]

  const choose = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    const ok = i === q.answer
    if (ok) setCorrect((c) => c + 1)
    if (soundOn) buzz(ok)
  }

  const next = () => {
    if (idx + 1 < story.questions.length) {
      setIdx(idx + 1)
      setPicked(null)
      return
    }
    record(story.id, correct, story.questions.length)
    const xp = readingXp(correct, story.questions.length)
    addPlayXp(code, xp)
    setFinished({ xp })
  }

  if (finished)
    return (
      <SessionComplete
        emoji={story.emoji}
        title={t('Đọc xong rồi!', 'Story finished!')}
        correct={correct}
        total={story.questions.length}
      >
        <p className="w-full text-sm font-semibold text-brand-600 dark:text-brand-300">
          +{finished.xp} XP ⭐
        </p>
        {nextStory ? (
          <Link to={`/reading/${nextStory.id}`} className="btn-primary">
            {t('Truyện tiếp theo', 'Next story')}: {nextStory.emoji} {nextStory.title[1]}
          </Link>
        ) : (
          <Link to="/reading" className="btn-primary">
            {t('Truyện khác', 'Another story')}
          </Link>
        )}
        <button className="btn-secondary" onClick={onBack}>
          {t('Đọc lại truyện', 'Read it again')}
        </button>
      </SessionComplete>
    )

  return (
    <div className="mx-auto max-w-xl space-y-4 animate-fade-in">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400 hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" /> {t('Xem lại truyện', 'Back to the story')}
      </button>
      <div className="card space-y-4 p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {t('Câu hỏi', 'Question')} {idx + 1}/{story.questions.length}
        </p>
        <p className="text-lg font-semibold">{q.q}</p>
        <div className="grid gap-2">
          {q.options.map((opt, i) => {
            const tone =
              picked === null
                ? 'border-slate-200 hover:border-brand-400 dark:border-slate-700'
                : i === q.answer
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50'
                  : i === picked
                    ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40'
                    : 'border-slate-200 opacity-50 dark:border-slate-700'
            return (
              <button
                key={opt}
                onClick={() => choose(i)}
                disabled={picked !== null}
                className={`rounded-xl border-2 px-4 py-3 text-left font-medium transition ${tone}`}
              >
                {opt}
              </button>
            )
          })}
        </div>
      </div>
      {picked !== null && (
        <button onClick={next} className="btn-primary h-12 w-full">
          {idx + 1 < story.questions.length
            ? t('Câu tiếp theo', 'Next')
            : t('Xem kết quả', 'See results')}{' '}
          <ArrowRight className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}
