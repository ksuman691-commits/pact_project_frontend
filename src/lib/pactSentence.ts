import type { Per } from '@/lib/finishRule'
import { lengthOf } from '@/lib/pactRhythm'
import { titleCase } from '@/lib/titleCase'

/**
 * Reads a plain sentence ("run 5 km every morning for 30 days") into the
 * pieces a pact needs. Anything it can't find is left for the person to tap.
 */
export type Frequency = 'Every day' | 'Every week' | 'Every month'
export type BackendCategory = 'fitness' | 'startup' | 'coding' | 'creator' | 'study' | 'habits' | 'social'

export interface ParsedSentence {
  days: number | null
  frequency: Frequency | null
  category: BackendCategory
  categoryLabel: string
}

const CATEGORY_RULES: [RegExp, BackendCategory, string][] = [
  [/\b(run|ran|gym|walk|km|yoga|workout|steps|swim|cycle|push ?ups?|squats?|lift|fit)/, 'fitness', 'Fitness'],
  [/\b(code|coding|leetcode|github|program|commit)/, 'coding', 'Coding'],
  [/\b(read|pages|book|study|learn|course|practice|language|exam)/, 'study', 'Learning'],
  [/\b(post|reel|video|youtube|write|blog|draw|paint|design|create|podcast|content|photo)/, 'creator', 'Create'],
  [/\b(ship|launch|startup|customers?|revenue|sell|sales|build|business|pitch|save|₹|invest|money)/, 'startup', 'Build & Money'],
  [/\b(meet|call|friends?|people|family|date|network|speak|stage)/, 'social', 'Social'],
]

export function parseSentence(text: string): ParsedSentence {
  const t = (text || '').toLowerCase()
  let days: number | null = null
  const d = t.match(/(\d+)\s*(day|days|night|nights)\b/)
  if (d) days = parseInt(d[1], 10)
  const w = t.match(/(\d+)\s*(week|weeks)\b/)
  if (!days && w) days = parseInt(w[1], 10) * 7
  const m = t.match(/(\d+)\s*(month|months)\b/)
  if (!days && m) days = parseInt(m[1], 10) * 30
  if (days != null && (days < 1 || days > 365)) days = null

  let frequency: Frequency | null = null
  // "Every morning" and "every night" are daily: the time of day stays in their own words.
  if (/(every|each)\s*(morning|evening|night)|nightly|mornings/.test(t)) frequency = 'Every day'
  else if (/every\s*week(end)?\b|weekly|a week|per week/.test(t)) frequency = 'Every week'
  else if (/(every|each|per)\s*month\b|monthly|(?<!\b(?:in|for|within|over|under)\s)\ba month\b/.test(t)) frequency = 'Every month'
  else if (/every\s*day|daily|a day|each day|per day/.test(t)) frequency = 'Every day'

  const rule = CATEGORY_RULES.find(([pattern]) => pattern.test(t))
  return { days, frequency, category: rule ? rule[1] : 'habits', categoryLabel: rule ? rule[2] : 'Habits' }
}

const LENGTH_PHRASE = /\s*\b(?:for|in|over|within)?\s*(?:the\s+next\s+)?\d+\s*(?:day|days|night|nights|week|weeks|month|months)\b/gi

/**
 * The title exactly as the person typed it: only extra spaces, a leading "I will" and a
 * trailing full stop are tidied. Their capitals stay theirs, and nothing is added.
 */
export function typedTitle(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ').replace(/^i will\s+/i, '').replace(/[.!]+$/, '').trim()
  return clean || text.trim()
}

/**
 * (Older behaviour, kept for reference.) The title always states the length the pact will actually run for. Any length typed in the
 * sentence is taken out first, so picking 7 days after typing "30 days" can't give
 * "No Junk Food 30 Days In 7 Days".
 * "run 5 km every morning for 30 days" + 30 -> "Run 5 Km Every Morning For 30 Days".
 */
export function sentenceTitle(text: string, days: number): string {
  const clean = text.trim().replace(/\s+/g, ' ').replace(/^i will\s+/i, '').replace(/[.!]+$/, '')
  const action = clean.replace(LENGTH_PHRASE, '').replace(/\s+/g, ' ').replace(/\s+(for|in|over|within)$/i, '').trim() || clean
  // Every pact has a cadence (the "How often" chip), so it runs FOR its length. Only when the person
  // typed "in 30 days" themselves ("journal 7 entries in 30 days") is it a total done IN that time.
  const habit = /\b(every|each|daily|nightly|weekly|weekdays|a day|a night|a week|per)\b/i.test(action)
  const total = !habit && /\bin\s+(?:the\s+next\s+)?\d+\s*(?:day|days|week|weeks|month|months)\b/i.test(clean)
  const inWeeks = days % 7 === 0 && /\bweeks?\b/i.test(clean)
  const length = inWeeks ? `${days / 7} ${days === 7 ? 'week' : 'weeks'}` : `${days} ${days === 1 ? 'day' : 'days'}`
  return titleCase(`${action} ${total ? 'in' : 'for'} ${length}`)
}

// Very different examples on purpose: CirclePact is for anything people want to show up for
// (owner, 29 Nov), not only fitness.
export const IDEAS = [
  'write 300 words every day for 30 days',
  'learn 10 Tamil words every day for 21 days',
  'ship one feature every week for 8 weeks',
  'keep my phone away after 10 pm for 14 days',
  'save ₹100 every day for 60 days',
  'practise guitar every evening for 30 days',
]

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * A date the person aims for, written in the sentence: "launch by 26th Jan", "till 14 Feb",
 * "before jan 26". Returns the date and how many days from today it covers (today = Day 1).
 */
export function deadlineIn(text: string, today = new Date()): { date: Date; days: number; label: string } | null {
  const t = (text || '').toLowerCase()
  const dayFirst = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/)
  const monthFirst = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/)
  let day: number | null = null
  let month: number | null = null
  if (dayFirst) {
    day = Number(dayFirst[1])
    month = MONTHS.indexOf(dayFirst[2])
  } else if (monthFirst) {
    day = Number(monthFirst[2])
    month = MONTHS.indexOf(monthFirst[1])
  }
  if (day == null || month == null || month < 0 || day < 1 || day > 31) return null
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let date = new Date(start.getFullYear(), month, day)
  if (date.getMonth() !== month) return null // 31 Feb
  if (date < start) date = new Date(start.getFullYear() + 1, month, day)
  const days = Math.round((date.getTime() - start.getTime()) / 86_400_000) + 1
  if (days < 2 || days > 365) return null
  return { date, days, label: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }
}

// Whole month names only: "mark" and "marathon" aren't March.
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?'
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?'
const TO = '\\s*(?:to|till?|until|upto|up to|through|se|[-–—])\\s*(?:the\\s+)?'
// "1 Jan to 21 Jan", "Jan 1 - Jan 21", "1 to 21 Jan", "Jan 1 to 21": which group holds what.
const RANGES: { pattern: RegExp; at: [fromDay: number, fromMonth: number, toDay: number, toMonth: number] }[] = [
  { pattern: new RegExp(`\\b${DAY}\\s+(?:of\\s+)?${MONTH}${TO}${DAY}\\s+(?:of\\s+)?${MONTH}\\b`), at: [1, 2, 3, 4] },
  { pattern: new RegExp(`\\b${MONTH}\\s+${DAY}${TO}${MONTH}\\s+${DAY}\\b`), at: [2, 1, 4, 3] },
  { pattern: new RegExp(`\\b${DAY}${TO}${DAY}\\s+(?:of\\s+)?${MONTH}\\b`), at: [1, 3, 2, 3] },
  { pattern: new RegExp(`\\b${MONTH}\\s+${DAY}${TO}${DAY}\\b(?!\\s*(?:days?|weeks?|months?|km|am|pm|pages?|min))`), at: [2, 1, 3, 1] },
]
const STARTING = [
  { pattern: new RegExp(`\\b(?:from|starting|starts?|beginning)\\s+(?:on\\s+|from\\s+)?${DAY}\\s+(?:of\\s+)?${MONTH}\\b`), at: [1, 2] },
  { pattern: new RegExp(`\\b(?:from|starting|starts?|beginning)\\s+(?:on\\s+|from\\s+)?${MONTH}\\s+${DAY}\\b`), at: [2, 1] },
]

/** A real date, or null for 31 Feb. */
function dateOf(year: number, month: string, day: string): Date | null {
  const date = new Date(year, MONTHS.indexOf(month), Number(day))
  return date.getMonth() === MONTHS.indexOf(month) && date.getDate() === Number(day) ? date : null
}

/**
 * The dates written in the sentence: "1 Jan to 21 Jan" gives both, "from 5 Jan" only the start.
 * Before this, 1 Jan was ignored as a start, and a pact written on 31 Dec said Day 2 on New Year's
 * Day (tester feedback, 1 Jan 2027). A range that is already on starts today and keeps its end.
 * Starts can be up to 90 days ahead, as in the picker.
 */
export function datesIn(text: string, now = new Date()): { start: Date; end: Date | null; days: number | null } | null {
  const t = (text || '').toLowerCase()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const apart = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86_400_000)
  for (const { pattern, at } of RANGES) {
    const m = t.match(pattern)
    if (!m) continue
    // Last year's too: "25 Dec to 5 Jan" read on 1 Jan is still going.
    for (const year of [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]) {
      const from = dateOf(year, m[at[1]], m[at[0]])
      let to = dateOf(year, m[at[3]], m[at[2]])
      if (from && to && to < from) to = dateOf(year + 1, m[at[3]], m[at[2]])
      if (!from || !to || to < today) continue
      const start = from < today ? today : from
      const days = apart(start, to) + 1
      return days >= 2 && days <= 365 && apart(today, start) <= 90 ? { start, end: to, days } : null
    }
    return null
  }
  for (const { pattern, at } of STARTING) {
    const m = t.match(pattern)
    if (!m) continue
    const thisYear = dateOf(today.getFullYear(), m[at[1]], m[at[0]])
    const start = thisYear && thisYear < today ? dateOf(today.getFullYear() + 1, m[at[1]], m[at[0]]) : thisYear
    return start && apart(today, start) <= 90 ? { start, end: null, days: null } : null
  }
  return null
}

/** "#buildinpublic" written in the sentence: the tags, and the sentence without them. */
export function hashtagsIn(text: string): { tags: string[]; rest: string } {
  const tags: string[] = []
  const rest = (text || '').replace(/(^|\s)#([\p{L}\p{N}\p{M}_]{2,32})/gu, (_match: string, space: string, tag: string) => {
    tags.push(tag)
    return space
  })
  return { tags, rest: rest.replace(/\s+/g, ' ').trim() }
}

/** When a length is picked, a length typed in the sentence follows it, so the title never says 60 days on a 30-day pact. */
export function withLength(text: string, days: number, per: Per = false): string {
  const pattern = /\b(\d+)\s*(day|days|week|weeks|month|months)\b/i
  if (!pattern.test(text)) return text
  // In the pact's own unit; "2 weeks" typed on a daily pact stays in weeks when it can.
  const unit = per || (days % 7 === 0 && /\bweeks?\b/i.test(text) ? 'week' : false)
  return text.replace(pattern, lengthOf(days, unit))
}
