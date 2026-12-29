import { pactWindow, spanOf, withQuietDays, type Per } from '@/lib/finishRule'
/**
 * The story of a pact, worked out on the phone from the days we already have
 * (claude/circlepact-storytelling-journey-plan.md, Phase 1): the state of every day,
 * milestones (first post, streaks, halfway, comebacks, last day), chapters, and the
 * prompt for the day note.
 */

export type DayState = 'moment' | 'rest' | 'missed' | 'today' | 'future'

export interface StoryDayInput {
  day: number
  date: string // yyyy-mm-dd
  has_moment: boolean
  is_rest?: boolean
}

export type MilestoneKind = 'first' | 'streak' | 'halfway' | 'comeback' | 'last'

export interface Milestone {
  kind: MilestoneKind
  /** One short line: "Came back after 2 days", "7 days in a row", "Halfway". */
  label: string
}

export interface StoryDay {
  day: number
  date: string
  state: DayState
  milestones: Milestone[]
  /** First moment after one or more missed days (weeks or months on a weekly or monthly pact): how many were missed. */
  comebackAfter: number | null
}

export interface Chapter {
  label: string // "Week 2", "Quarter 3"
  from: number
  to: number
  posted: number
  rests: number
  /** Days in the chapter that are over or today (the rest are still to come). */
  sofar: number
}

const STREAK_MARKS = [3, 7, 14, 21, 30, 50, 75, 100]

/** per: a weekly or monthly pact, whose run counts weeks or months (entries come through withQuietDays). */
export function storyDays(entries: StoryDayInput[], localToday: string, ended: boolean, per: Per = false): StoryDay[] {
  const total = entries.length
  const half = Math.ceil(total / 2)
  let run = 0
  let missedRun = 0
  let posted = 0
  let lastWindow = -1
  return entries.map((entry) => {
    const isToday = !ended && entry.date === localToday
    const isPast = entry.date < localToday || ended
    const state: DayState = entry.has_moment ? 'moment' : isToday ? 'today' : !isPast ? 'future' : entry.is_rest ? 'rest' : 'missed'
    const milestones: Milestone[] = []
    let comebackAfter: number | null = null
    if (state === 'moment') {
      posted += 1
      if (posted === 1) milestones.push({ kind: 'first', label: entry.day === 1 && !per ? 'Day 1' : 'First moment' })
      if (missedRun > 0 && posted > 1) {
        comebackAfter = per ? Math.ceil(missedRun / spanOf(per)) : missedRun
        milestones.push({ kind: 'comeback', label: `Came back after ${comebackAfter} ${per || 'day'}${comebackAfter === 1 ? '' : 's'}` })
      }
      missedRun = 0
      const window = pactWindow(entry.day, per)
      const adds = !per || window !== lastWindow
      lastWindow = window
      if (adds) run += 1
      if (adds && STREAK_MARKS.includes(run)) milestones.push({ kind: 'streak', label: `${run} ${per || 'day'}s in a row` })
    } else if (state === 'rest') {
      // A rest day doesn't break a run, and doesn't add to it.
    } else if (state === 'missed') {
      run = 0
      if (posted > 0) missedRun += 1
    }
    if (entry.day === half && total >= 6) milestones.push({ kind: 'halfway', label: 'Halfway' })
    if (entry.day === total && total > 1) milestones.push({ kind: 'last', label: per ? `Last ${per}` : 'Last day' })
    return { day: entry.day, date: entry.date, state, milestones, comebackAfter }
  })
}

/** Weeks for pacts up to 8 weeks, quarters for longer ones; a monthly pact's own months. */
export function chapters(days: StoryDay[], per: Per = false): Chapter[] {
  const total = days.length
  if (total < 8) return []
  const size = per === 'month' ? spanOf(per) : total <= 56 ? 7 : Math.ceil(total / 4)
  const word = per === 'month' ? 'Month' : total <= 56 ? 'Week' : 'Quarter'
  const out: Chapter[] = []
  for (let from = 1, n = 1; from <= total; from += size, n += 1) {
    const to = Math.min(total, from + size - 1)
    const slice = days.slice(from - 1, to)
    out.push({
      label: `${word} ${n}`,
      from,
      to,
      posted: slice.filter((d) => d.state === 'moment').length,
      rests: slice.filter((d) => d.state === 'rest').length,
      sofar: slice.filter((d) => d.state !== 'future').length,
    })
  }
  return out
}

export function chapterLine(c: Chapter, per: Per = false): string {
  if (c.sofar === 0) return `${c.label} · to come`
  const length = c.to - c.from + 1
  if (per) return `${c.label} · ${c.posted ? `${c.posted} posted` : c.sofar < length ? 'nothing yet' : 'missed'}`
  return `${c.label} · ${c.posted} of ${c.sofar < length ? c.sofar : length} days${c.rests ? ` · ${c.rests} rest` : ''}`
}

export function chapterOf(chapterList: Chapter[], day: number): Chapter | undefined {
  return chapterList.find((c) => day >= c.from && day <= c.to)
}

/** "Tue 17 Nov" */
export function dayDate(date: string): string {
  const d = new Date(`${date}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

/**
 * The placeholder for the one-line day note, by where the pact is:
 * Day 1, the first days, a comeback, halfway, the hard middle, the last day.
 */
export function notePrompt(day: number, total: number, cameBack: boolean): string {
  if (day <= 1) return 'Why are you starting?'
  if (day >= total) return 'What would you tell Day-1 you?'
  if (cameBack) return 'What brought you back?'
  if (day === Math.ceil(total / 2) && total >= 6) return 'What’s changed since Day 1?'
  if (day <= 6) return 'How did today go?'
  if (day > total / 4 && day <= (total * 3) / 4) return 'What nearly stopped you today?'
  return 'How did today go?'
}

/** Whether posting today would be a comeback: the last day before today was missed (after a first post). */
export function wouldComeBack(days: StoryDay[], today: number): boolean {
  let sawMissed = false
  for (let i = today - 2; i >= 0; i--) {
    const d = days[i]
    if (!d) break
    if (d.state === 'rest') continue
    if (d.state === 'missed') {
      sawMissed = true
      continue
    }
    return sawMissed && d.state === 'moment'
  }
  return false
}

/** The day note prompt for a pact object as the API sends it (with or without its day strip). */
export function dayNotePromptFor(pact: any, localToday?: string): string {
  if (!pact?.start_date) return 'How did today go?'
  const strip: StoryDayInput[] | null = Array.isArray(pact.day_strip) ? pact.day_strip : null
  const total = Math.max(1, Number(pact.duration_days || strip?.length || 1))
  const today = localToday || new Date().toLocaleDateString('en-CA')
  const day = Math.min(total, Math.max(1, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${pact.start_date}T00:00:00Z`)) / 86400000) + 1))
  const cameBack = strip ? wouldComeBack(storyDays(strip, today, false), day) : false
  return notePrompt(day, total, cameBack)
}

/** How the day felt, 1 to 4. */
export const FEELINGS = [
  { value: 1, label: 'Easy', color: '#2E7D5B' },
  { value: 2, label: 'Okay', color: '#243B70' },
  { value: 3, label: 'Hard', color: '#C4661F' },
  { value: 4, label: 'Brutal', color: '#E5363B' },
] as const

export const feelingLabel = (n?: number | null) => FEELINGS.find((f) => f.value === n)?.label ?? null

const UNITS: Record<string, string> = {
  km: 'km', kms: 'km', kilometre: 'km', kilometres: 'km', kilometer: 'km', kilometers: 'km',
  mi: 'miles', mile: 'miles', miles: 'miles',
  m: 'm', metres: 'm', meters: 'm',
  page: 'pages', pages: 'pages', pg: 'pages',
  min: 'min', mins: 'min', minute: 'min', minutes: 'min',
  hr: 'hours', hrs: 'hours', hour: 'hours', hours: 'hours',
  kg: 'kg', kgs: 'kg',
  step: 'steps', steps: 'steps',
  rep: 'reps', reps: 'reps', pushups: 'push-ups', 'push-ups': 'push-ups', situps: 'sit-ups',
  word: 'words', words: 'words',
  chapter: 'chapters', chapters: 'chapters',
  litre: 'litres', litres: 'litres', liter: 'litres', liters: 'litres', l: 'litres',
  glass: 'glasses', glasses: 'glasses',
  problem: 'problems', problems: 'problems', question: 'questions', questions: 'questions',
  lesson: 'lessons', lessons: 'lessons',
}

/** The unit in a pact's title, when it has one: "Run 5 km" → km, "Read 20 pages" → pages. */
export function metricUnit(title?: string | null): string | null {
  if (!title) return null
  const match = title.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*([a-z-]+)/)
  if (!match) return null
  return UNITS[match[2]] ?? null
}

export function formatMetric(value: number, unit: string | null): string {
  const n = Number.isInteger(value) ? String(value) : value.toFixed(value < 10 ? 1 : 0)
  return unit ? `${n} ${unit}` : n
}
