// What to call a day of a pact. A weekly pact is counted in weeks and a monthly one in months, so
// everything on them says "Week 2" or "Month 2", never "Day 9" (tester feedback, 26 Dec 2026). The
// server still stores days; this is only the wording, plus the week or month tiles that take the
// place of day tiles.
import { pactWindow, spanOf, type Per } from '@/lib/finishRule'
import type { StoryDay } from '@/lib/pactStory'

export { perOf } from '@/lib/finishRule'

const NAME = { week: 'Week', month: 'Month' } as const

/** "Week 2", "Month 2", "Day 9", or "Day 0" for before the start (on any pact). */
export const slot = (day: number, per: Per): string => (day <= 0 ? 'Day 0' : per ? `${NAME[per]} ${pactWindow(day, per) + 1}` : `Day ${day}`)

/** "Week 2 of 12", "Day 9 of 30". */
export function slotOf(day: number, totalDays: number | null | undefined, per: Per): string {
  if (!totalDays || day <= 0) return slot(day, per)
  return per ? `${slot(Math.min(day, totalDays), per)} of ${Math.ceil(totalDays / spanOf(per))}` : `Day ${Math.min(day, totalDays)} of ${totalDays}`
}

/** "W2", "M2", "D9", for small squares. */
export const slotShort = (day: number, per: Per): string => (day <= 0 ? 'D0' : per ? `${NAME[per][0]}${pactWindow(day, per) + 1}` : `D${day}`)

export interface WindowTile {
  /** 0-based week or month. */
  at: number
  /** The day that opens it: its first post, today, or its first day. */
  day: number
  state: 'moment' | 'today' | 'missed' | 'future'
}

/** One tile per pact week or month. */
export function windowTiles(story: StoryDay[], per: Per): WindowTile[] {
  const span = spanOf(per)
  const out: WindowTile[] = []
  for (let from = 0; from < story.length; from += span) {
    const days = story.slice(from, from + span)
    const posted = days.find((d) => d.state === 'moment')
    const open = days.find((d) => d.state === 'today')
    const state = posted ? 'moment' : open ? 'today' : days[0].state === 'future' ? 'future' : 'missed'
    out.push({ at: from / span, day: (posted ?? open ?? days[0]).day, state })
  }
  return out
}
