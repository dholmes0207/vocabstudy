import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// pronounce() after prefetchAudio(): a clip warmed ahead plays on the element
// made for it (no new <audio> at the tap), and a clip the server does not have
// goes straight to the browser's voice instead of waiting for a 404.

const { speak } = vi.hoisted(() => ({ speak: vi.fn() }))
vi.mock('./tts', () => ({ speak, stopSpeaking: () => {} }))

class FakeAudio {
  static made: FakeAudio[] = []
  preload = ''
  currentTime = 0
  playbackRate = 1
  private listeners = new Map<string, Set<() => void>>()
  constructor(public src: string) {
    FakeAudio.made.push(this)
  }
  addEventListener(type: string, fn: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(fn)
  }
  removeEventListener(type: string, fn: () => void) {
    this.listeners.get(type)?.delete(fn)
  }
  emit(type: string) {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn()
  }
  play() {
    return Promise.resolve()
  }
  pause() {}
}

const flush = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  vi.resetModules()
  FakeAudio.made = []
  vi.stubGlobal('Audio', FakeAudio)
})
afterEach(() => {
  vi.unstubAllGlobals()
  speak.mockReset()
})

describe('prefetchAudio + pronounce', () => {
  it('plays a warmed clip on its ready element, and again on the next tap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 200 }))
    )
    const { prefetchAudio, pronounce } = await import('./audio')
    prefetchAudio(['/audio/en/aria/w1.mp3'])
    await flush()
    expect(FakeAudio.made).toHaveLength(1)
    expect(FakeAudio.made[0].preload).toBe('auto')

    const onStart = vi.fn()
    pronounce({ audioSrc: '/audio/en/aria/w1.mp3', text: 'one', lang: 'en-US', onStart })
    expect(FakeAudio.made).toHaveLength(1)
    FakeAudio.made[0].emit('playing')
    expect(onStart).toHaveBeenCalledTimes(1)
    FakeAudio.made[0].emit('ended')

    pronounce({ audioSrc: '/audio/en/aria/w1.mp3', text: 'one', lang: 'en-US', onStart })
    expect(FakeAudio.made).toHaveLength(1)
    expect(speak).not.toHaveBeenCalled()
  })

  it('reads a clip the server does not have with the browser voice at once', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 404 }))
    )
    const { prefetchAudio, pronounce } = await import('./audio')
    prefetchAudio(['/audio/en/aria/t/abc-def.mp3'])
    await flush()
    pronounce({ audioSrc: '/audio/en/aria/t/abc-def.mp3', text: 'Hello there.', lang: 'en-US' })
    expect(FakeAudio.made).toHaveLength(0)
    expect(speak).toHaveBeenCalledWith('Hello there.', expect.objectContaining({ lang: 'en-US' }))
  })

  it('tells the clip it cuts off that it stopped, so its button stops showing "playing"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 200 }))
    )
    const { pronounce } = await import('./audio')
    const first = { onStart: vi.fn(), onEnd: vi.fn(), onStop: vi.fn() }
    pronounce({ audioSrc: '/audio/en/aria/t/a.mp3', text: 'the sun', lang: 'en-US', ...first })
    FakeAudio.made[0].emit('playing')
    expect(first.onStart).toHaveBeenCalledTimes(1)

    const second = { onEnd: vi.fn(), onStop: vi.fn() }
    pronounce({
      audioSrc: '/audio/en/aria/t/b.mp3',
      text: 'the first time',
      lang: 'en-US',
      ...second,
    })
    expect(first.onStop).toHaveBeenCalledTimes(1)
    // Cut off is not "played to the end": that would start the next clip of a chain.
    expect(first.onEnd).not.toHaveBeenCalled()
    FakeAudio.made[1].emit('ended')
    expect(second.onEnd).toHaveBeenCalledTimes(1)
    expect(second.onStop).not.toHaveBeenCalled()
  })

  it('does not let a cut-off question start its answer over the next clip', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 200 }))
    )
    const { pronounce } = await import('./audio')
    // HSK question and answer: the answer plays once the question has ended.
    pronounce({
      audioSrc: '/audio/zh/t/q.mp3',
      text: '你去哪儿？',
      lang: 'zh-CN',
      onEnd: () => pronounce({ audioSrc: '/audio/zh/t/a.mp3', text: '我去学校。', lang: 'zh-CN' }),
    })
    pronounce({ audioSrc: '/audio/zh/t/next.mp3', text: '你好吗？', lang: 'zh-CN' })
    expect(FakeAudio.made.map((a) => a.src)).toEqual(['/audio/zh/t/q.mp3', '/audio/zh/t/next.mp3'])
  })

  it('treats a cancelled browser voice as stopped, not finished', async () => {
    const { pronounce, stopPronounce } = await import('./audio')
    const opts = { onEnd: vi.fn(), onStop: vi.fn() }
    pronounce({ text: 'hello', lang: 'en-US', ...opts })
    const utterance = speak.mock.calls[0][1] as { onEnd: () => void }
    stopPronounce()
    utterance.onEnd() // the browser reports the cancelled utterance as ended
    expect(opts.onStop).toHaveBeenCalledTimes(1)
    expect(opts.onEnd).not.toHaveBeenCalled()

    pronounce({ text: 'again', lang: 'en-US', ...opts })
    ;(speak.mock.calls[1][1] as { onEnd: () => void }).onEnd()
    expect(opts.onEnd).toHaveBeenCalledTimes(1)
  })

  it('never reads a clip cut off before it started with the browser voice', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 200 }))
    )
    const { pronounce, stopPronounce } = await import('./audio')
    let reject: (e: Error) => void = () => {}
    vi.spyOn(FakeAudio.prototype, 'play').mockImplementationOnce(
      () => new Promise((_, r) => (reject = r))
    )
    pronounce({ audioSrc: '/audio/en/aria/t/c.mp3', text: 'in the morning', lang: 'en-US' })
    stopPronounce()
    reject(new Error('The play() request was interrupted by a call to pause().'))
    await flush()
    expect(speak).not.toHaveBeenCalled()
  })

  it('fetches nothing ahead when the learner saves data', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('navigator', { connection: { saveData: true } })
    const { prefetchAudio } = await import('./audio')
    prefetchAudio(['/audio/en/aria/w2.mp3'])
    await flush()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('textAudio with a speaker', () => {
  it('keeps the chosen voice when it matches, else takes one of that gender', async () => {
    const audio = await import('./audio')
    audio.setAudioVoices(['aria', 'guy'], 'aria', { aria: 'female', guy: 'male' })
    expect(audio.textAudio('Hello.', 'female')).toContain('/aria/t/')
    expect(audio.textAudio('Hello.', 'male')).toContain('/guy/t/')
    expect(audio.textAudio('Hello.')).toContain('/aria/t/')
    audio.setAudioVoiceKey('guy')
    expect(audio.textAudio('Hello.', 'male')).toContain('/guy/t/')
    expect(audio.textAudio('Hello.', 'female')).toContain('/aria/t/')
    // A pack whose voices say nothing about gender: the learner's voice.
    audio.setAudioVoices(['aria', 'guy'], 'aria')
    expect(audio.textAudio('Hello.', 'male')).toContain('/guy/t/')
    audio.setAudioVoiceKey(null)
    expect(audio.textAudio('Hello.', 'male')).toContain('/aria/t/')
  })
})
