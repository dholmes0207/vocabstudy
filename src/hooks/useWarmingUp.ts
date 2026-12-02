import { useSettings } from '@/store/settingsStore'
import { useStudy } from '@/store/studyStore'
import { isWarmingUp } from '@/lib/beginner'

/** Whether the learner is still in the warm-up of the language they study now (lib/beginner.ts). */
export function useWarmingUp(): boolean {
  const code = useSettings((s) => s.currentLang)
  const started = useStudy((s) => Object.keys(s.progress[code]?.cards ?? {}).length)
  return isWarmingUp(started)
}
