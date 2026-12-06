import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useSettings } from '@/store/settingsStore'
import { useVisited } from '@/store/visitedStore'
import { PRACTICE, entryDesc, suggestable } from '@/features/practice/entries'
import { availableIn } from '@/lib/packContent'
import { pickDiscovery } from '@/lib/discover'
import { today } from '@/lib/date'
import { useT } from '@/lib/i18n'
import { useWarmingUp } from '@/hooks/useWarmingUp'

/**
 * "Hôm nay thử gì mới?": one practice screen this device has not opened yet
 * (counted from when the app started keeping track), a different one each
 * day, until all have been tried. A learner still warming up is only offered
 * the screens that suit a first week.
 */
export default function DiscoverCard() {
  const t = useT()
  const code = useSettings((s) => s.currentLang)
  const seen = useVisited((s) => s.seen)
  const warmingUp = useWarmingUp()
  const entries = PRACTICE.filter((e) => availableIn(e.to, code))
  // During the warm-up only screens that suit a first week (practice/entries.ts).
  const pick = pickDiscovery(
    suggestable(entries, warmingUp).map((e) => e.to),
    seen,
    today()
  )
  const entry = entries.find((e) => e.to === pick)
  if (!entry) return null
  const desc = entryDesc(entry, code)
  return (
    <Link
      to={entry.to}
      className="card flex items-center gap-4 p-4 transition hover:border-brand-300 dark:hover:border-brand-700"
    >
      <span
        className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-2xl text-brand-700 dark:bg-brand-950/60 dark:text-brand-200"
        aria-hidden="true"
      >
        {typeof entry.icon === 'string' ? entry.icon : <entry.icon className="h-6 w-6" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">
          {t('Hôm nay thử gì mới?', 'Try something new today')}
        </span>
        <span className="block font-bold">{t(entry.title, entry.titleEn)}</span>
        <span className="block truncate text-sm text-slate-500 dark:text-slate-400">
          {t(desc.desc, desc.descEn)}
        </span>
      </span>
      <ArrowRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
    </Link>
  )
}
