import { titleCase } from '@/lib/titleCase'

/**
 * Reads a plain sentence ("run 5 km every morning for 30 days") into the
 * pieces a pact needs. Anything it can't find is left for the person to tap.
 */
export type Frequency = 'Every day' | 'Every morning' | 'Every night' | 'Weekdays' | 'Every week'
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
  if (/every\s*morning|each morning|mornings/.test(t)) frequency = 'Every morning'
  else if (/every\s*(night|evening)|each night|nightly/.test(t)) frequency = 'Every night'
  else if (/weekday/.test(t)) frequency = 'Weekdays'
  else if (/every\s*week|weekly|a week|per week/.test(t)) frequency = 'Every week'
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

/** Placeholder lines that rotate in the "I will…" box. */
export const PLACEHOLDERS = [
  'finish my thesis chapter',
  'learn Tamil every day',
  'ship my app in 30 days',
  'no phone after 10 pm',
  'save ₹100 a day',
  'cook for Amma on Sundays',
  'practise guitar daily',
  'run 5 km every morning',
]
