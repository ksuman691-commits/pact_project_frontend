import { finishRule } from '@/lib/finishRule'
// How close a pact is to its finish line, in one place, so the feed card and the
// pact page say the same thing.
//
// A pact finishes when `needed` days are posted (75% of its days; rest days count).
// Near the end that can stop being possible: on Day 28 of 30 with 6 of 23 posted,
// "17 more to finish" can't happen in the 2 days left. Then we say what was posted
// instead of asking for something that can't be done.

export interface FinishLineInput {
  /** Days needed to finish (days_required, or 75% of the pact). 0 when the pact has no finish rule. */
  needed: number
  /** Days counted so far: posted days plus rest days. */
  done: number
  /** Today's pact day, 1-based. */
  dayNo: number
  totalDays: number
  /** Whether today's day is already posted (then today can't add another day). */
  postedToday: boolean
  /** "week" or "month" for a weekly or monthly pact, where every number above counts those (lib/finishRule.ts). */
  unit?: 'day' | 'week' | 'month'
}

export interface FinishLine {
  /** Days still needed. */
  left: number
  /** Whether the days left in the pact can still cover them. */
  reachable: boolean
  /** Short line for the feed card: "17 more to finish", "6 of 23 days posted", "Finish line reached". */
  short: string
  /** Line for the card and the pact page: "Post 23 days to finish", "6 of 23 days posted", "Finish line reached". */
  long: string
}

export function finishLine({ needed, done, dayNo, totalDays, postedToday, unit = 'day' }: FinishLineInput): FinishLine | null {
  if (!needed || needed <= 0) return null
  const counted = Math.max(0, Math.min(needed, done))
  const left = needed - counted
  if (left === 0) return { left, reachable: true, short: 'Finish line reached', long: 'Finish line reached' }
  // Days still open: the ones after today, plus today if it isn't posted yet.
  const open = Math.max(0, totalDays - Math.max(1, dayNo)) + (postedToday ? 0 : 1)
  const posted = `${counted} of ${needed} ${unit}s posted`
  if (left > open) {
    return { left, reachable: false, short: posted, long: posted }
  }
  return { left, reachable: true, short: unit !== 'day' ? `${left} more ${unit}${left === 1 ? '' : 's'} to finish` : `${left} more to finish`, long: counted ? posted : unit !== 'day' ? `Post in ${needed} ${unit}${needed === 1 ? '' : 's'} to finish` : `Post ${needed} days to finish` }
}
