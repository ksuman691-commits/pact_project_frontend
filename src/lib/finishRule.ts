// What a pact needs to finish, in the unit it asks for: 75% of its days (rest days count), or
// 75% of its weeks or months for a weekly or monthly pact. The same rule as the server's finaliser
// (app/services/pact_days.py); every screen that shows or judges progress reads it from here.
import { finishLine, type FinishLine } from '@/lib/finishLine'

export type FinishUnit = 'day' | 'week' | 'month'

/**
 * How often a pact asks for a post when it isn't every day: once in each 'week' (7 days) or
 * 'month' (30 days), counted from its start. False for a daily pact, so `per ? … : …` reads well.
 */
export type Per = false | 'week' | 'month'

export interface FinishRule {
  unit: FinishUnit
  /** Length of the pact in that unit. */
  total: number
  needed: number
  /** Days posted plus rest days, or weeks or months with a moment. */
  done: number
}

const FREQUENCY: Record<string, FinishUnit> = { weekly: 'week', monthly: 'month' }

/** Works on a full pact and on the short rows of /me/today, moments, chat and profiles. */
export function perOf(pact: any): Per {
  const unit: FinishUnit | undefined = pact?.period ?? pact?.pact_period ?? FREQUENCY[pact?.proof_submission_frequency]
  if (unit) return unit === 'day' ? false : unit
  // An older server only says weekly or not.
  return pact?.weekly === true || pact?.pact_weekly === true ? 'week' : false
}

/** Days one post covers. */
export const spanOf = (per: Per): number => (per === 'month' ? 30 : per === 'week' ? 7 : 1)

/** 0-based week, month (or day) of a 1-based pact day. */
export const pactWindow = (day: number, per: Per): number => Math.floor((day - 1) / spanOf(per))

/** 0-based pact week of a 1-based pact day. */
export const pactWeek = (day: number): number => pactWindow(day, 'week')

/** A rule's unit as a Per. */
export const rulePer = (rule: { unit: FinishUnit } | null | undefined): Per => (!rule || rule.unit === 'day' ? false : rule.unit)

export const unitWord = (n: number, unit: FinishUnit): string => (n === 1 ? unit : `${unit}s`)

const pactDays = (pact: any): number => Math.max(1, Number(pact?.total_days ?? pact?.duration_days ?? 0) || 1)

const postedWindows = (pact: any, per: Per): Set<number> =>
  new Set((Array.isArray(pact?.moment_days) ? pact.moment_days : []).map((day: any) => pactWindow(Number(day), per)))

/**
 * mine: judge a pact you joined by your own days (my_* from the server), not the creator's.
 * fallbackPosted: days posted, when the pact object doesn't carry them.
 */
export function finishRule(pact: any, { mine = false, fallbackPosted = 0 }: { mine?: boolean; fallbackPosted?: number } = {}): FinishRule {
  const useMine = mine && pact?.my_days_completed != null
  const mineTotal = useMine && Number(pact?.my_finish_total) > 0 ? Number(pact.my_finish_total) : null
  // Someone who joined late needs 75% of the days they were in, which only the server knows.
  const neededOf = (total: number) => Number((useMine ? pact?.my_finish_needed : null) ?? Math.ceil(0.75 * total))
  const per = perOf(pact)
  if (per) {
    const total = mineTotal ?? Math.ceil(pactDays(pact) / spanOf(per))
    const sent = useMine ? pact?.my_finish_done : pact?.finish_unit === per ? pact?.finish_done : null
    // An older server doesn't count weeks: work them out from the creator's days.
    return { unit: per, total, needed: neededOf(total), done: Number(sent ?? postedWindows(pact, per).size) }
  }
  const total = mineTotal ?? pactDays(pact)
  const rests = useMine ? pact?.my_rest_days : pact?.rest_days
  const posted = Number((useMine ? pact.my_days_completed : pact?.days_completed) ?? fallbackPosted)
  // Your own days from joining on, worked out by the server; an older one sends only the parts.
  if (mineTotal != null && pact?.my_finish_done != null) return { unit: 'day', total, needed: neededOf(total), done: Number(pact.my_finish_done) }
  return { unit: 'day', total, needed: neededOf(total), done: posted + (Array.isArray(rests) ? rests.length : 0) }
}

/** The finish line for a running pact on `dayNo`, or null when it has none. */
export function finishLineFor(pact: any, { dayNo, postedToday, fallbackPosted = 0 }: { dayNo: number; postedToday: boolean; fallbackPosted?: number }): FinishLine | null {
  const rule = finishRule(pact, { fallbackPosted })
  const per = rulePer(rule)
  return finishLine({
    needed: rule.needed,
    done: rule.done,
    dayNo: per ? pactWindow(dayNo, per) + 1 : dayNo,
    totalDays: rule.total,
    postedToday: per ? postedWindows(pact, per).has(pactWindow(dayNo, per)) : postedToday,
    unit: rule.unit,
  })
}

/**
 * How many days (or weeks, or months) can still be missed from `day` on when nothing is posted yet.
 * The first missed day of each pact week is a rest day and counts, so it costs nothing.
 */
export function canStillMiss(rule: FinishRule, day: number): number {
  if (rule.unit !== 'day') {
    const left = rule.total - pactWindow(day, rule.unit)
    return Math.min(left, Math.max(0, left - rule.needed))
  }
  const left = rule.total - day + 1
  const rested = Math.ceil((day - 1) / 7)
  // Even posting every day from here wouldn't reach it.
  if (rested + left < rule.needed) return 0
  const freeWeeks = pactWeek(rule.total) + 1 - Math.max(rested, pactWeek(day))
  return Math.min(left, rested + left - rule.needed + freeWeeks)
}

/**
 * Weekly and monthly pacts: a day with nothing on it isn't missed while its week or month is
 * open, or once that has its moment. Marks those days the way a rest day is marked.
 */
export function withQuietDays<T extends { day: number; date: string; has_moment: boolean; is_rest?: boolean }>(entries: T[], localToday: string, ended: boolean, per: Per): T[] {
  const kept = new Set(entries.filter((entry) => entry.has_moment).map((entry) => pactWindow(entry.day, per)))
  const open = ended ? null : entries.find((entry) => entry.date === localToday)
  const openWindow = open ? pactWindow(open.day, per) : null
  return entries.map((entry) => (entry.has_moment ? entry : { ...entry, is_rest: kept.has(pactWindow(entry.day, per)) || pactWindow(entry.day, per) === openWindow }))
}
