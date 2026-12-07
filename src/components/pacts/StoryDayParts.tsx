'use client'

import { CalendarDays, Coffee, Moon, Pencil, Play, RotateCcw, Sparkles } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { FEELINGS, chapterLine, dayDate, formatMetric, type Chapter, type DayState, type StoryDay } from '@/lib/pactStory'

/**
 * The pieces of a pact's story on the pact page (claude/circlepact-storytelling-journey-plan.md):
 * the day line with its milestone, honest pages for days with no moment, who showed up,
 * and the jump chips.
 */

/** "Day 15 of 30 · Came back after 3 days" over the picture. */
export function DayLine({
  day,
  total,
  story,
  feeling = null,
  metric = null,
  unit = null,
}: {
  day: number
  total: number
  story?: StoryDay
  feeling?: number | null
  metric?: number | null
  unit?: string | null
}) {
  const felt = FEELINGS.find((f) => f.value === feeling)
  const milestone = story?.milestones.find((m) => m.kind === 'comeback') ?? story?.milestones.find((m) => m.kind !== 'first' || day !== 1)
  const comeback = milestone?.kind === 'comeback'
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12.5px] font-extrabold">
      <span className="rounded-[8px] bg-white/[0.22] px-2 py-[3px]">
        Day {day} of {total}
        {story?.date ? ` · ${dayDate(story.date)}` : ''}
      </span>
      {milestone && (
        <span className="flex items-center gap-1 rounded-[8px] px-2 py-[3px]" style={comeback ? { background: '#FFD23F', color: '#17181D', textShadow: 'none' } : { background: 'rgba(255,255,255,0.22)' }}>
          {comeback ? <RotateCcw className="size-3" strokeWidth={3} aria-hidden="true" /> : <Sparkles className="size-3" strokeWidth={2.6} aria-hidden="true" />}
          {milestone.label}
        </span>
      )}
      {felt && (
        <span className="rounded-[8px] px-2 py-[3px]" style={{ background: felt.color, textShadow: 'none' }}>
          Felt {felt.label.toLowerCase()}
        </span>
      )}
      {metric != null && <span className="rounded-[8px] bg-white/[0.22] px-2 py-[3px]">{formatMetric(metric, unit)}</span>}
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
  /** Set when I can write a note on this day. */
  onNote?: () => void
}) {
  const copy = EMPTY_COPY[state](day, Math.max(1, daysAway))
  const Icon = state === 'rest' ? Coffee : state === 'future' ? CalendarDays : Moon
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(120%_90%_at_25%_15%,#2E4DB3_0%,#1F3A93_55%,#142766_100%)] px-8 pb-40 text-center text-white">
      <span
        className="mb-5 flex size-20 items-center justify-center rounded-full"
        style={state === 'rest' ? { background: '#FFD23F', color: '#17181D' } : state === 'missed' ? { border: '2.5px solid rgba(255,255,255,0.75)' } : { border: '2.5px dashed rgba(255,255,255,0.6)' }}
        aria-hidden="true"
      >
        <Icon className="size-8" strokeWidth={2} />
      </span>
      <h3 className="text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em]">{copy.title}</h3>
      {date && <p className="mt-1 text-[15px] font-bold text-white/80">{dayDate(date)} · Day {day} of {total}</p>}
      {(copy.body || (state === 'today' && canPost)) && (
        <p className="mt-2 max-w-[270px] text-[14.5px] leading-[1.4] text-white/80">{state === 'today' && canPost ? 'Post today’s moment below.' : copy.body}</p>
      )}
      {notes.length > 0 && (
        <div className="mt-4 flex w-full max-w-[300px] flex-col gap-2">
          {notes.map((n, i) => (
            <p key={i} className="rounded-[16px] bg-white/[0.12] px-3.5 py-2.5 text-left text-[15px] font-semibold leading-[1.35]">
              “{n.text}”
              {!n.mine && n.name && <span className="mt-0.5 block text-[12px] font-bold text-white/70">{n.name}</span>}
            </p>
          ))}
        </div>
      )}
      {onNote && (
        <button type="button" onClick={onNote} className="relative z-20 mt-3 flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-extrabold text-[#1F3A93]">
          <Pencil className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {myNote ? 'Edit your note' : 'Add a note for this day'}
        </button>
      )}
      {chapter && <p className="mt-3 rounded-full bg-white/10 px-3 py-1 text-[12.5px] font-bold text-white/85">{chapterLine(chapter)}</p>}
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
}: {
  people: { id: string; name: string; avatarUrl?: string | null; momentId: number | string }[]
  members: number
  day: number
  currentId: number | string | null
  onPick: (momentId: number | string) => void
}) {
  return (
    <div className="mt-1.5 flex items-center gap-2">
      {people.length > 0 && (
        <div className="flex -space-x-1.5">
          {people.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPick(p.momentId)}
              aria-label={`${p.name}'s moment on Day ${day}`}
              aria-pressed={currentId === p.momentId}
              className="flex size-9 items-center justify-center"
              style={{ textShadow: 'none' }}
            >
              <span className={`rounded-full ${currentId === p.momentId ? 'ring-2 ring-[#FFD23F]' : 'ring-[1.5px] ring-white/80'}`}>
                <Avatar name={p.name} avatarUrl={p.avatarUrl ?? null} size={26} />
              </span>
            </button>
          ))}
        </div>
      )}
      <span className="text-[13px] font-bold text-white/90">
        {people.length} of {members} showed up on Day {day}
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
}: {
  current: number
  today: number | null
  comebacks: number[]
  bestDay: number | null
  onJump: (day: number) => void
  onAllDays?: () => void
  /** "Story so far": plays the pact as a story (Phase 3). */
  onStory?: () => void
}) {
  const nextComeback = comebacks.find((d) => d > current) ?? comebacks[0]
  const chips: { label: string; day: number | null; strong?: boolean }[] = [
    { label: 'Day 1', day: 1 },
    { label: 'Today', day: today },
    { label: comebacks.length > 1 ? `Comebacks · ${comebacks.length}` : 'Comeback', day: nextComeback ?? null, strong: true },
    { label: 'Most talked about', day: bestDay },
  ]
  return (
    <div className="scrollbar-hide -mx-1 flex gap-1.5 overflow-x-auto px-1">
      {onStory && (
        <button type="button" onClick={onStory} className="flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-extrabold" style={{ background: 'var(--navy)', color: '#fff' }}>
          <Play className="size-3 fill-current" aria-hidden="true" />
          Story so far
        </button>
      )}
      {chips
        .filter((chip) => chip.day != null)
        .map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => onJump(chip.day as number)}
            aria-pressed={current === chip.day}
            className="flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-extrabold"
            style={
              current === chip.day
                ? { background: 'var(--ink)', color: '#fff' }
                : chip.strong
                  ? { background: '#FFF3C2', color: '#17181D', border: '1px solid #F0D978' }
                  : { background: 'var(--card)', color: 'var(--ink)', border: '1px solid var(--hairline)' }
            }
          >
            {chip.strong && <RotateCcw className="size-3" strokeWidth={3} aria-hidden="true" />}
            {chip.label}
          </button>
        ))}
      {onAllDays && (
        <button type="button" onClick={onAllDays} className="flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-extrabold" style={{ background: 'var(--card)', color: 'var(--navy)', border: '1px solid var(--hairline)' }}>
          <CalendarDays className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          All days
        </button>
      )}
    </div>
  )
}
