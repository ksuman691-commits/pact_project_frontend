/**
 * A pact told as a story (claude/circlepact-storytelling-journey-plan.md, Phase 3).
 * Beats, in order: the title and why → each week (chapter card, then its days) →
 * quiet days (missed and rest days flashing together, with their notes) →
 * comebacks → the last day and the verdict → who was there.
 * The same beats drive the player on screen and the video made on the phone.
 * Only the creator's own moments and notes are used.
 */
import { chapterLine, type Chapter, type StoryDay } from '@/lib/pactStory'
import { pactWindow, type FinishUnit, type Per } from '@/lib/finishRule'
import { windowTiles } from '@/lib/pactWhen'

export interface StoryMoment {
  day?: number | null
  url?: string | null
  type?: string | null
  description?: string | null
  feeling?: number | null
  metric?: number | null
}

export interface QuietDay {
  day: number
  state: 'rest' | 'missed'
  note: string | null
}

export type Beat =
  | { kind: 'title'; title: string; why: string | null; total: number; name: string; dates: string }
  | { kind: 'chapter'; label: string; line: string; posted: number; length: number; per: Per }
  | { kind: 'day'; day: number; date: string; total: number; url: string | null; video: boolean; note: string | null; feeling: number | null; metric: number | null; unit: string | null; milestone: string | null; per?: Per }
  | { kind: 'quiet'; days: QuietDay[]; per?: Per }
  | { kind: 'comeback'; missed: number; day: number; per?: Per }
  | { kind: 'verdict'; ended: boolean; kept: boolean; counted: number; total: number; needed: number | null; unit: FinishUnit; states: StoryDay['state'][] }
  | { kind: 'circle'; people: { name: string; avatarUrl?: string | null }[]; comments: number; name: string }

export interface StoryInput {
  title: string
  why?: string | null
  name: string
  dates?: string
  story: StoryDay[]
  chapters: Chapter[]
  moments: StoryMoment[] // the creator's, oldest first
  notes: Map<number, string> // the creator's day notes
  ended: boolean
  kept: boolean
  counted: number
  needed: number | null
  /** What counted and needed count, and how many of them the pact has (weeks or months when it asks once in each). */
  countUnit?: FinishUnit
  countTotal?: number
  people: { name: string; avatarUrl?: string | null }[]
  comments: number
  /** The unit in the title (km, pages), for the day's number. */
  unit?: string | null
}

export interface StoryOptions {
  notes: boolean
  missed: boolean
  feelings: boolean
  /** At most this many day beats (long pacts keep the days that matter most). */
  maxDays: number
}

export const DEFAULT_OPTIONS: StoryOptions = { notes: true, missed: true, feelings: true, maxDays: 30 }

const MS: Record<Beat['kind'], number> = { title: 3000, chapter: 1600, day: 1200, quiet: 1800, comeback: 1800, verdict: 3200, circle: 2600 }

export function beatMs(beat: Beat): number {
  if (beat.kind === 'day') return MS.day + (beat.note ? 600 : 0) + (beat.milestone ? 200 : 0)
  if (beat.kind === 'quiet') return MS.quiet + Math.min(3, beat.days.filter((d) => d.note).length) * 300
  return MS[beat.kind]
}

/** Which days get a beat of their own, when there are more than maxDays. */
function pickDays(days: number[], score: (day: number) => number, max: number): Set<number> {
  if (days.length <= max) return new Set(days)
  const ranked = [...days].sort((a, b) => score(b) - score(a) || a - b)
  const keep = new Set(ranked.filter((d) => score(d) >= 3).slice(0, max))
  // Fill the rest evenly across the pact.
  const rest = days.filter((d) => !keep.has(d))
  const room = max - keep.size
  for (let i = 0; i < room && rest.length; i++) keep.add(rest[Math.floor((i * rest.length) / room)])
  return keep
}

export function buildBeats(input: StoryInput, options: StoryOptions = DEFAULT_OPTIONS): Beat[] {
  const total = input.story.length
  const per: Per = !input.countUnit || input.countUnit === 'day' ? false : input.countUnit
  const byDay = new Map<number, StoryMoment>()
  input.moments.forEach((m) => {
    if (m.day == null || byDay.has(m.day)) return
    byDay.set(m.day, m)
  })
  const momentDays = input.story.filter((d) => d.state === 'moment').map((d) => d.day)
  const noteFor = (day: number) => (options.notes ? byDay.get(day)?.description?.trim() || input.notes.get(day)?.trim() || null : null)
  const score = (day: number) => {
    const sd = input.story[day - 1]
    return (sd?.milestones.length ? 3 : 0) + (noteFor(day) ? 2 : 0) + (byDay.get(day)?.url ? 1 : 0) + (day === 1 || day === total ? 5 : 0)
  }
  const shown = pickDays(momentDays, score, options.maxDays)

  const beats: Beat[] = [{ kind: 'title', title: input.title, why: input.why?.trim() || null, total, name: input.name, dates: input.dates || '' }]
  const groups = input.chapters.length ? input.chapters : [{ label: '', from: 1, to: total, posted: 0, rests: 0, sofar: total }]
  for (const chapter of groups) {
    const slice = input.story.slice(chapter.from - 1, chapter.to).filter((d) => d.state !== 'future' && d.state !== 'today')
    if (!slice.length) continue
    if (chapter.label) beats.push({ kind: 'chapter', label: chapter.label, line: chapterLine(chapter, per), posted: chapter.posted, length: chapter.to - chapter.from + 1, per })
    let quiet: QuietDay[] = []
    const flush = () => {
      if (quiet.length && options.missed) beats.push({ kind: 'quiet', days: quiet, per })
      quiet = []
    }
    for (const sd of slice) {
      // Weekly or monthly: the free days of a week or month that has its moment aren't worth a card.
      if (per && sd.state === 'rest') continue
      if (sd.state === 'rest' || sd.state === 'missed') {
        // A missed week or month is one line, not one per day; it keeps the first note left in it.
        const last = quiet[quiet.length - 1]
        if (per && last && pactWindow(last.day, per) === pactWindow(sd.day, per)) {
          last.note = last.note ?? (options.notes ? input.notes.get(sd.day)?.trim() || null : null)
          continue
        }
        quiet.push({ day: sd.day, state: sd.state, note: options.notes ? input.notes.get(sd.day)?.trim() || null : null })
        continue
      }
      flush()
      if (sd.comebackAfter && options.missed) beats.push({ kind: 'comeback', missed: sd.comebackAfter, day: sd.day, per })
      if (!shown.has(sd.day)) continue
      const m = byDay.get(sd.day)
      const milestone = sd.milestones.find((x) => x.kind !== 'comeback' && x.kind !== 'first')?.label ?? (sd.day === 1 && !per ? 'Day 1' : null)
      beats.push({
        kind: 'day',
        day: sd.day,
        date: sd.date,
        total,
        url: m?.url || null,
        video: m?.type === 'video',
        note: noteFor(sd.day),
        feeling: options.feelings ? m?.feeling ?? null : null,
        metric: m?.metric ?? null,
        unit: input.unit ?? null,
        milestone,
        per,
      })
    }
    flush()
  }
  beats.push({ kind: 'verdict', ended: input.ended, kept: input.kept, counted: input.counted, total: input.countTotal ?? total, needed: input.needed, unit: input.countUnit ?? 'day', states: per ? windowTiles(input.story, per).map((w) => w.state) : input.story.map((d) => d.state) })
  if (input.ended) beats.push({ kind: 'circle', people: input.people.slice(0, 8), comments: input.comments, name: input.name })
  return beats
}

/**
 * Fit a story into a video of `seconds`: drop the least important day beats until it
 * fits, then stretch or squeeze every beat to land on the length exactly.
 */
export function fitBeats(beats: Beat[], seconds: number): { beat: Beat; ms: number }[] {
  const target = seconds * 1000
  let list = [...beats]
  const sum = () => list.reduce((s, b) => s + beatMs(b), 0)
  // What goes first when there isn't room: chapter cards, quiet days without notes,
  // the circle card, then the plainest days. The title and the verdict always stay.
  const keep = (b: Beat): number => {
    switch (b.kind) {
      case 'chapter':
        return 0
      case 'quiet':
        return b.days.some((d) => d.note) ? 5 : 1
      case 'circle':
        return 1.5
      case 'comeback':
        return 6
      case 'day':
        return 2 + (b.url ? 1 : 0) + (b.note ? 2 : 0) + (b.milestone ? 2 : 0) + (b.day === 1 || b.day === b.total ? 9 : 0)
      default:
        return 99
    }
  }
  while (sum() > target * 1.15) {
    const droppable = list.filter((b) => keep(b) < 99)
    if (!droppable.length) break
    const lowest = Math.min(...droppable.map(keep))
    const candidates = droppable.filter((b) => keep(b) === lowest)
    const drop = candidates[Math.floor(candidates.length / 2)]
    list = list.filter((b) => b !== drop)
  }
  const scale = target / Math.max(1, sum())
  return list.map((beat) => ({ beat, ms: Math.max(500, Math.round(beatMs(beat) * scale)) }))
}
