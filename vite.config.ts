import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from 'tailwindcss'
import tailwindColors from 'tailwindcss/colors'
import type { Config as TailwindConfig } from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import type { ContentStats, PackStats } from './src/lib/contentStats'
import { splitPack } from './src/lib/packDetails'

// public/data/**/*.json stays pretty-printed in the repo (readable diffs for the
// word scripts); the copy we ship is minified. A third smaller to download and,
// more importantly on phones, to JSON.parse before the app can start.
// A language pack (<code>.json) also leaves its card details (collocations,
// tip, family) in <code>.details.json, fetched after the first screen: over
// half of the English pack (src/lib/packDetails.ts).
function minifyPacks(): Plugin {
  let dataDir = ''
  return {
    name: 'minify-language-packs',
    apply: 'build',
    configResolved(config) {
      dataDir = path.resolve(config.root, config.build.outDir, 'data')
    },
    async closeBundle() {
      let files: string[]
      try {
        files = await readdir(dataDir, { recursive: true })
      } catch {
        return
      }
      for (const name of files.filter((f) => f.endsWith('.json'))) {
        const file = path.join(dataDir, name)
        const data = JSON.parse(await readFile(file, 'utf8'))
        if (/^[a-z]{2,3}\.json$/.test(name) && Array.isArray(data.words)) {
          const { core, details } = splitPack(data)
          await writeFile(file, JSON.stringify(core))
          await writeFile(file.replace(/\.json$/, '.details.json'), JSON.stringify(details))
        } else {
          await writeFile(file, JSON.stringify(data))
        }
      }
    },
  }
}

// With AUDIO_FROM_R2=1 (set on Cloudflare Pages once the bucket is ready, see
// docs/design/audio-r2.md) the clips are served from R2 by
// functions/audio/[[path]].ts, so the deploy leaves them out: Pages allows
// 20,000 files per deploy on the free plan and the clips alone are over 17,000.
function audioFromR2(): Plugin {
  let audioDir = ''
  return {
    name: 'audio-from-r2',
    apply: 'build',
    configResolved(config) {
      audioDir = path.resolve(config.root, config.build.outDir, 'audio')
    },
    async closeBundle() {
      if (process.env.AUDIO_FROM_R2 !== '1') return
      await rm(audioDir, { recursive: true, force: true })
    },
  }
}

// Tailwind's config lives here with the rest of the build setup, handed straight
// to its PostCSS plugin. Content paths resolve from the repo root.
const tailwind: TailwindConfig = {
  darkMode: 'class',
  // Touch screens keep a :hover state after a tap, leaving cards "lifted" as if
  // selected. Only apply hover styles where a real pointer can hover.
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Fresh emerald (docs/design/visual-refresh.md): 600 reads 5.5:1 on white.
        brand: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#047857',
          700: '#065f46',
          800: '#064e3b',
          900: '#053b2d',
          950: '#022c22',
        },
        // Neutral greys instead of Tailwind's blue-tinted slate: next to the
        // greens and the warm paper, slate read as a dull navy in dark mode.
        slate: tailwindColors.zinc,
        // Paper and the red of a seal: page background and the rare accent.
        paper: '#fcfaf6',
        seal: '#b83a1e',
      },
      fontFamily: {
        sans: [
          '"Be Vietnam Pro"',
          'system-ui',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        display: ['Lora', 'Georgia', '"Times New Roman"', 'serif'],
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pop: {
          '0%': { transform: 'scale(0.96)' },
          '60%': { transform: 'scale(1.02)' },
          '100%': { transform: 'scale(1)' },
        },
        'flip-in': {
          '0%': { transform: 'rotateY(90deg)', opacity: '0' },
          '100%': { transform: 'rotateY(0)', opacity: '1' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-5px)' },
          '40%, 80%': { transform: 'translateX(5px)' },
        },
        'chat-in': {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        // 'backwards', not 'both': a transform left on a page wrapper after the
        // animation would make it the containing block for every position:fixed
        // child (popovers, sheets) and pin them to the page instead of the screen.
        'fade-in': 'fade-in 0.35s ease-out backwards',
        pop: 'pop 0.25s ease-out',
        'flip-in': 'flip-in 0.3s ease-out both',
        'chat-in': 'chat-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both',
        shake: 'shake 0.4s ease-in-out',
      },
    },
  },
  plugins: [],
}

// What ships in public/data, counted once per build for the landing page (via
// `define`, see src/lib/contentStats.ts). Numbers on the page then follow the
// data by themselves, and PRs that add content don't all edit the same sentence.
function contentStats(): ContentStats {
  const dataDir = path.resolve(__dirname, 'public/data')
  const read = (file: string) => JSON.parse(readFileSync(path.join(dataDir, file), 'utf8'))
  const length = (file: string, key: string): number => {
    try {
      return read(file)[key]?.length ?? 0
    } catch {
      return 0 // this pack has no such section (yet)
    }
  }
  const phrases = (code: string): number => {
    try {
      const topics: { phrases: unknown[] }[] = read(`phrases/${code}.json`).topics
      return topics.reduce((n, t) => n + t.phrases.length, 0)
    } catch {
      return 0
    }
  }
  const languages: { code: string; file?: string }[] = read('index.json').languages
  const packs: Record<string, PackStats> = {}
  for (const { code, file } of languages) {
    packs[code] = {
      words: length(file ?? `${code}.json`, 'words'),
      stories: length(`reading/${code}.json`, 'stories'),
      grammar: length(`grammar/${code}.json`, 'units'),
      topics: length(`topics/${code}.json`, 'topics'),
      phrases: phrases(code),
      audio: existsSync(path.resolve(__dirname, `public/audio/${code}/index.json`)),
    }
  }
  const total = (key: 'words' | 'stories') => Object.values(packs).reduce((n, p) => n + p[key], 0)
  return { languages: languages.length, words: total('words'), stories: total('stories'), packs }
}

// Root base: the app uses clean paths (vocastudy.app/phrases/food), so every
// asset must resolve from the domain root, not from the current page's folder.
// Cloudflare Pages serves index.html for unknown paths (no top-level 404.html).
export default defineConfig({
  base: '/',
  plugins: [react(), minifyPacks(), audioFromR2()],
  // Which build an error report came from: Cloudflare Pages sets the commit.
  define: {
    __BUILD_ID__: JSON.stringify((process.env.CF_PAGES_COMMIT_SHA ?? 'local').slice(0, 7)),
    __CONTENT_STATS__: JSON.stringify(contentStats()),
  },
  build: {
    // The service worker precaches every emitted chunk at install so the app
    // boots offline; this manifest is the only list that stays correct as
    // code-split routes come and go. Named without a leading dot because hosts
    // (Cloudflare Pages among them) can skip dot-directories.
    manifest: 'asset-manifest.json',
  },
  css: {
    postcss: {
      plugins: [tailwindcss(tailwind), autoprefixer()],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  // Most tests cover pure logic and run in Node. Component tests opt into a DOM
  // per file with a `@vitest-environment jsdom` docblock, so the fast majority
  // never pays for jsdom startup.
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
