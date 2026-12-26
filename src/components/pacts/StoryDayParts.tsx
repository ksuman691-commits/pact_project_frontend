'use client'

import { CalendarDays, Coffee, Moon, Pencil, Play, RotateCcw, Sparkles } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { FEELINGS, chapterLine, dayDate, formatMetric, type Chapter, type DayState, type StoryDay } from '@/lib/pactStory'
import { slot, slotOf } from '@/lib/pactWhen'
import { pactWeek } from '@/lib/finishRule'

/**
 * The pieces of a pact's story on the pact page (claude/circlepact-storytelling-journey-plan.md):
 * the day line with its milestone, honest pages for days with no moment, who showed up,
 * and the jump chips.
 */

/**
 * "Day 15 of 30 · Came back after 3 days". `tone="light"` is for under the photo,
 * on the page's paper; `hideComeback` when the comeback already sits on the photo as a sticker.
 */
export function DayLine({
  day,
  total,
  story,
  feeling = null,
  metric = null,
  unit = null,
  tone = 'dark',
  hideComeback = false,
  hideDay = false,
  className = 'mt-2.5',
}: {
  day: number
  total: number
  story?: StoryDay
  feeling?: number | null
  metric?: number | null
  unit?: string | null
  tone?: 'dark' | 'light'
  hideComeback?: boolean
  /** The day is already said above: only what's special about it, or nothing. */
  hideDay?: boolean
  className?: string
}) {
  const felt = FEELINGS.find((f) => f.value === feeling)
  const found = story?.milestones.find((m) => m.kind === 'comeback') ?? story?.milestones.find((m) => m.kind !== 'first' || day !== 1)
  const milestone = hideComeback && found?.kind === 'comeback' ? undefined : found
  const comeback = milestone?.kind === 'comeback'
  const plain = tone === 'light' ? 'bg-[var(--card-muted)] text-[var(--ink)]' : 'bg-white/[0.22]'
  if (hideDay && !milestone && !felt && metric == null) return null
  return (
    <div className={`${className} flex flex-wrap items-center gap-1.5 text-[12px] font-extrabold`}>
      {!hideDay && (
        <span className={`rounded-[8px] px-2 py-[3px] ${plain}`}>
          {day === 0 ? 'Day 0 · before the start' : `Day ${day} of ${total}`}
          {story?.date ? ` · ${dayDate(story.date)}` : ''}
        </span>
      )}
      {milestone && (
        <span
          className={`flex items-center gap-1 rounded-[8px] px-2 py-[3px] ${comeback ? '' : plain}`}
          style={comeback ? { background: '#FFE08A', color: '#17181D', textShadow: 'none' } : undefined}
        >
          {comeback ? <RotateCcw className="size-3" strokeWidth={3} aria-hidden="true" /> : <Sparkles className="size-3" strokeWidth={2.6} aria-hidden="true" />}
          {milestone.label}
        </span>
      )}
      {felt && (
        <span className="rounded-[8px] px-2 py-[3px]" style={{ background: felt.color, color: '#FFFFFF', textShadow: 'none' }}>
          Felt {felt.label.toLowerCase()}
        </span>
      )}
      {metric != null && <span className={`rounded-[8px] px-2 py-[3px] ${plain}`}>{formatMetric(metric, unit)}</span>}
    </div>
  )
}

const EMPTY_COPY: Record<DayState, (day: number, away: number) => { title: string; body: string }> = {
  missed: (day) => ({ title: `No moment on Day ${day}`, body: 'Missed days are part of the story too.' }),
  rest: () => ({ title: 'Rest day', body: 'One rest day a week counts toward finishing.' }),
  today: (day) => ({ title: `Day ${day} is today`, body: 'Nothing posted yet.' }),
  future: (day, away) => ({ title: `Day ${day} opens ${away === 1 ? 'tomorrow' : `in ${away} days`}`, body: '' }),
  moment: (day) => ({ title: `Day ${day}`, body: '' }),
}

/** A day with no moment still opens: missed, rest, today or still to come. */
export function EmptyDay({
  day,
  total,
  state,
  date,
  daysAway,
  chapter,
  canPost,
  notes = [],
  myNote = null,
  onNote,
  weekly = false,
}: {
  day: number
  total: number
  state: DayState
  date: string | null
  daysAway: number
  chapter?: Chapter
  canPost: boolean
  /** Notes people left on this day ("Fever. Back tomorrow."). */
  notes?: { name: string | null; text: string; mine: boolean }[]
  myNote?: string | null
  /** An "Every week" pact: a quiet day in a week that's open or done isn't a rest day, just free. */
  weekly?: boolean
  /** Set when I can write a note on this day. */
  onNote?: () => void
}) {
  const copy =
    weekly && state === 'rest'
      ? { title: 'Nothing due', body: 'This pact asks for one moment a week.' }
      : weekly && state !== 'moment'
        ? state === 'today'
          ? { title: `${slot(day, true)} is open`, body: 'Nothing posted yet.' }
          : state === 'future'
            ? { title: `${slot(day, true)} opens ${daysAway <= 1 ? 'tomorrow' : `in ${daysAway} days`}`, body: '' }
            : { title: `Nothing in week ${Math.ceil(day / 7)}`, body: 'Missed weeks are part of the story too.' }
        : EMPTY_COPY[state](day, Math.max(1, daysAway))
  const Icon = state === 'rest' ? Coffee : state === 'future' ? CalendarDays : Moon
  return (
    // pt-12: clear of the back button and menu.
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(120%_90%_at_25%_15%,#2E4DB3_0%,#456BDD_55%,#3558C4_100%)] px-8 pb-4 pt-12 text-center text-white">
      <span
        className="mb-5 flex size-20 items-center justify-center rounded-full"
        style={state === 'rest' ? { background: '#FFE08A', color: '#17181D' } : state === 'missed' ? { border: '2.5px solid rgba(255,255,255,0.75)' } : { border: '2.5px dashed rgba(255,255,255,0.6)' }}
        aria-hidden="true"
      >
        <Icon className="size-8" strokeWidth={2} />
      </span>
      <h3 className="text-[22px] font-extrabold leading-[1.1] tracking-[-0.015em] text-white">{copy.title}</h3>
      {date && <p className="mt-1 text-[13.5px] font-bold text-white/80">{weekly ? slotOf(day, total, true) : `${dayDate(date)} · Day ${day} of ${total}`}</p>}
      {(copy.body || (state === 'today' && canPost)) && (
        <p className="mt-2 max-w-[270px] text-[13px] leading-[1.4] text-white/80">{state === 'today' && canPost ? (weekly ? 'One post any day this week counts.' : 'Post today’s moment below.') : copy.body}</p>
      )}
      {notes.length > 0 && (
        <div className="mt-4 flex w-full max-w-[300px] flex-col gap-2">
          {notes.map((n, i) => (
            <p key={i} className="rounded-[16px] bg-white/[0.12] px-3.5 py-2.5 text-left text-[13.5px] font-semibold leading-[1.35]">
              “{n.text}”
              {!n.mine && n.name && <span className="mt-0.5 block text-[12px] font-bold text-white/70">{n.name}</span>}
            </p>
          ))}
        </div>
      )}
      {onNote && (
        <button type="button" onClick={onNote} className="relative z-20 mt-3 flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-extrabold text-[#456BDD]">
          <Pencil className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {myNote ? 'Edit your note' : `Add a note for this ${weekly ? 'week' : 'day'}`}
        </button>
      )}
      {chapter && !weekly && <p className="mt-3 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-bold text-white/85">{chapterLine(chapter, weekly)}</p>}
    </div>
  )
}

/** "3 of 5 showed up on Day 12", with faces; tap one to see their moment. */
export function ShowedUpRow({
  people,
  members,
  day,
  currentId,
  onPick,
  weekly = false,
  tone = 'dark',
}: {
  people: { id: string; name: string; avatarUrl?: string | null; momentId: number | string }[]
  members: number
  day: number
  currentId: number | string | null
  onPick: (momentId: number | string) => void
  weekly?: boolean
  tone?: 'dark' | 'light'
}) {
  const light = tone === 'light'
  return (
    <div className="flex min-h-[52px] items-center gap-2 px-4">
      {people.length > 0 && (
        <div className="flex -space-x-1.5">
          {people.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPick(p.momentId)}
              aria-label={`${p.name}'s moment, ${slot(day, weekly)}`}
              aria-pressed={currentId === p.momentId}
              className="flex size-9 items-center justify-center"
              style={{ textShadow: 'none' }}
            >
              <span className={`rounded-full ${currentId === p.momentId ? 'ring-2 ring-[#FFE08A]' : light ? 'ring-[1.5px] ring-[var(--card)]' : 'ring-[1.5px] ring-white/80'}`}>
                <Avatar name={p.name} avatarUrl={p.avatarUrl ?? null} size={26} />
              </span>
            </button>
          ))}
        </div>
      )}
      <span className={`text-[12.5px] font-bold ${light ? 'text-[var(--muted)]' : 'text-white/90'}`}>
        {day === 0 ? `${people.length} posted on Day 0` : `${people.length} of ${members} showed up ${weekly ? 'in' : 'on'} ${weekly ? slot(day, true).toLowerCase() : `Day ${day}`}`}
      </span>
    </div>
  )
}

/** Day 1 · Today · Comeback · Best day, above the strip. */
export function JumpChips({
  current,
  today,
  comebacks,
  bestDay,
  onJump,
  onAllDays,
  onStory,
  weekly = false,
}: {
  /** An "Every week" pact: `current` and the rest are matched by week. */
  weekly?: boolean
  current: number
  today: number | null
  comebacks: number[]
  bestDay: number | null
  onJump: (day: number) => void
  onAllDays?: () => void
  /** "Story so far": plays the pact as a story (Phase 3). */
  onStory?: () => void
}) {
  const same = (a: number, b: number) => (weekly ? pactWeek(a) === pactWeek(b) && a > 0 && b > 0 : a === b)
  const nextComeback = comebacks.find((d) => d > current) ?? comebacks[0]
  const chips: { label: string; day: number | null; strong?: boolean }[] = [
    // On the first day, Today says it.
    { label: slot(1, weekly), day: today != null && same(today, 1) ? null : 1 },
    { label: weekly ? 'This week' : 'Today', day: today },
    { label: comebacks.length > 1 ? `Comebacks · ${comebacks.length}` : 'Comeback', day: nextComeback ?? null, strong: true },
    { label: 'Most talked about', day: bestDay },
  ]
  const shown = chips.filter((chip) => chip.day != null)
  // Nowhere else to jump to: no row at all.
  if (!onStory && !onAllDays && shown.every((chip) => same(chip.day as number, current))) return null
  return (
    <div className="scrollbar-hide -mx-1 flex items-center gap-0.5 overflow-x-auto px-1">
      {onStory && (
        <button type="button" onClick={onStory} className="mr-1 flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-extrabold" style={{ background: 'var(--navy)', color: '#fff' }}>
          <Play className="size-3 fill-current" aria-hidden="true" />
          Story so far
        </button>
      )}
      {shown.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => onJump(chip.day as number)}
            aria-pressed={same(chip.day as number, current)}
            className="flex h-11 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-extrabold"
            style={
              same(chip.day as number, current)
                ? { color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 4, textDecorationThickness: 2 }
                : chip.strong
                  ? { color: '#8A6A00' }
                  : { color: 'var(--navy)' }
            }
          >
            {chip.strong && <RotateCcw className="size-3" strokeWidth={3} aria-hidden="true" />}
            {chip.label}
          </button>
        ))}
      {onAllDays && (
        <button type="button" onClick={onAllDays} className="flex h-11 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-extrabold" style={{ color: 'var(--navy)' }}>
          <CalendarDays className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          All days
        </button>
      )}
    </div>
  )
}
