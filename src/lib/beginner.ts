// The warm-up stretch (docs/design/learner-walkthrough.md): until a learner has
// started this many words, the app keeps things light: a shorter word card,
// suggestions that suit a first week, the exam practice further down.

/** Words started before a learner counts as past the warm-up (level 1 of the English path). */
export const WARMUP_WORDS = 150

/** Whether a learner who has started `started` words is still warming up. */
export function isWarmingUp(started: number): boolean {
  return started < WARMUP_WORDS
}
