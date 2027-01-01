// A pact's dates, and when its creator can still change them (tester feedback, 1 Jan 2027).
// The server decides (app/services/pact_dates.py in the backend); this only keeps the screen from
// offering what it would refuse.
import { spanOf, type Per } from '@/lib/finishRule'
import { pactLocalToday } from '@/lib/pactCompletionState'

/** The start can move, and the pact get shorter, until the end of this day. Same as FREE_DAYS on the server. */
export const FREE_DAYS = 3
export const MAX_PACT_DAYS = 365
/** How far ahead a start can be picked. */
export const MAX_AHEAD = 90

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)

/** "2027-01-01" and 20 -> "2027-01-21". */
export const addIsoDays = (iso: string, n: number): string => new Date(utc(iso) + n * 86_400_000).toISOString().slice(0, 10)

/** Days from one date to another, both counted: 1 to 21 Jan is 21. */
export const daysCovered = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / 86_400_000) + 1

/** "1 Jan". The year only when it isn't the one `near` is in. */
export function sayDate(iso: string, near?: string): string {
  const year = near && near.slice(0, 4) !== iso.slice(0, 4) ? ({ year: 'numeric' } as const) : {}
  return new Date(utc(iso)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC', ...year })
}

/** "Fri, 1 Jan": with the weekday, where a date is being picked. */
export const sayDay = (iso: string): string => new Date(utc(iso)).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

/** "1 Jan to 21 Jan", "31 Dec to 20 Jan". */
export const sayDates = (start: string, last: string): string => `${sayDate(start)} to ${sayDate(last)}`

export interface PactDates {
  start: string
  last: string
  /** Today, on the pact's own calendar. */
  today: string
  /** Today's day of the pact: 0 or less before it starts. */
  day: number
  started: boolean
  /** Its last day is over. */
  over: boolean
  /** Still in the first days, when the start can move and the pact can get shorter. */
  open: boolean
}

/** Null when the pact doesn't carry its dates. */
export function pactDates(pact: any, now = new Date()): PactDates | null {
  const start = String(pact?.start_date ?? '').slice(0, 10)
  const length = Number(pact?.total_days ?? pact?.duration_days ?? 0)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !length) return null
  let today: string
  try {
    today = pactLocalToday(pact, now)
  } catch {
    today = now.toLocaleDateString('en-CA')
  }
  const day = daysCovered(start, today)
  return { start, last: addIsoDays(start, length - 1), today, day, started: day >= 1, over: day > length, open: day <= FREE_DAYS }
}

/** Weekly and monthly pacts end with a whole week or month: the last day of the one `last` is in. */
export function wholeEnd(start: string, last: string, per: Per): string {
  const span = spanOf(per)
  const whole = Math.min(Math.ceil(daysCovered(start, last) / span), Math.floor(MAX_PACT_DAYS / span))
  return addIsoDays(start, Math.max(1, whole) * span - 1)
}
