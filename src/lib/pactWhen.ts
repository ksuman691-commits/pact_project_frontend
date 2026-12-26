// What to call a day of a pact. An "Every week" pact is counted in weeks, so everything on it says
// "Week 2", never "Day 9" (tester feedback, 26 Dec 2026). The server still stores days; this is
// only the wording, plus the week tiles that take the place of day tiles.
import { isWeeklyPact, pactWeek } from '@/lib/finishRule'
import type { StoryDay } from '@/lib/pactStory'

/** Works on a full pact and on the short rows of /me/today, moments and chat (they send `weekly`). */
export const countsWeeks = (pact: any): boolean => pact?.weekly === true || pact?.pact_weekly === true || isWeeklyPact(pact)

/** "Week 2", "Day 9", or "Day 0" for before the start (on any pact). */
export const slot = (day: number, weekly: boolean): string => (day <= 0 ? 'Day 0' : weekly ? `Week ${pactWeek(day) + 1}` : `Day ${day}`)

/** "Week 2 of 12", "Day 9 of 30". */
export function slotOf(day: number, totalDays: number | null | undefined, weekly: boolean): string {
  if (!totalDays || day <= 0) return slot(day, weekly)
  return weekly ? `${slot(Math.min(day, totalDays), true)} of ${Math.ceil(totalDays / 7)}` : `Day ${Math.min(day, totalDays)} of ${totalDays}`
}

/** "W2", "D9", for small squares. */
export const slotShort = (day: number, weekly: boolean): string => (day <= 0 ? 'D0' : weekly ? `W${pactWeek(day) + 1}` : `D${day}`)

export interface WeekTile {
  /** 0-based. */
  week: number
  /** The day that opens this week: its first post, today, or its first day. */
  day: number
  state: 'moment' | 'today' | 'missed' | 'future'
}

/** One tile per pact week. */
export function weekTiles(story: StoryDay[]): WeekTile[] {
  const out: WeekTile[] = []
  for (let from = 0; from < story.length; from += 7) {
    const days = story.slice(from, from + 7)
    const posted = days.find((d) => d.state === 'moment')
    const open = days.find((d) => d.state === 'today')
    const state = posted ? 'moment' : open ? 'today' : days[0].state === 'future' ? 'future' : 'missed'
    out.push({ week: from / 7, day: (posted ?? open ?? days[0]).day, state })
  }
  return out
}
