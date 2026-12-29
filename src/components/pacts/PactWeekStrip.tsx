'use client'

import type { StoryDay } from '@/lib/pactStory'
import type { Per } from '@/lib/finishRule'
import { slot, slotOf, windowTiles } from '@/lib/pactWhen'

const weekday = (date: string) => {
  const d = new Date(`${date}T00:00:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { weekday: 'short' })
}

const SQUARE: Record<StoryDay['state'], string> = {
  moment: 'bg-[var(--navy)] text-white',
  rest: 'bg-[#E9EEF8] text-[var(--ink)]',
  missed: 'bg-[#ECEEF2] text-[var(--muted)]',
  today: 'border border-[var(--navy)] bg-white text-[var(--navy)]',
  future: 'border border-dashed border-[#C3C8D0] text-[var(--muted)]',
}

/** The seven days of the pact around today, as one button that opens all of them. */
export default function PactWeekStrip({ story, today, per = false, onOpen }: { story: StoryDay[]; today: number; /** Weeks or months instead of days. */ per?: Per; onOpen: () => void }) {
  if (story.length === 0) return null
  if (per) {
    const weeks = windowTiles(story, per)
    const at = Math.max(0, weeks.findIndex((w) => w.state === 'today'))
    const start = Math.max(0, Math.min(at - 1, weeks.length - 4))
    return (
      <button type="button" onClick={onOpen} aria-label={`${slotOf(today, story.length, per)}. See all ${per}s`} className="grid w-full auto-cols-fr grid-flow-col gap-1.5">
        {weeks.slice(start, start + 4).map((w) => (
          <span key={w.at} className={`flex min-w-0 flex-col items-center gap-[5px] text-[12.5px] font-semibold ${w.state === 'today' ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}>
            <span className={`flex h-11 w-full items-center justify-center rounded-[13px] text-[13px] font-extrabold ${SQUARE[w.state]}`}>{slot(w.day, per)}</span>
            {w.state === 'today' ? 'Now' : w.state === 'missed' ? 'Missed' : ''}
          </span>
        ))}
      </button>
    )
  }
  const from = Math.max(0, Math.min(Math.floor((today - 1) / 7) * 7, story.length - 7))
  const week = story.slice(from, from + 7)
  return (
    <button type="button" onClick={onOpen} aria-label={`Day ${today} of ${story.length}. See all days`} className="grid w-full grid-cols-7 gap-1.5">
      {week.map((d) => (
        <span key={d.day} className={`flex min-w-0 flex-col items-center gap-[5px] text-[12.5px] font-semibold ${d.state === 'today' ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}>
          <span className={`flex h-11 w-full items-center justify-center rounded-[13px] text-[13.5px] font-extrabold tabular-nums ${SQUARE[d.state]}`}>{d.day}</span>
          {d.state === 'today' ? 'Today' : d.state === 'rest' ? 'Rest' : weekday(d.date)}
        </span>
      ))}
    </button>
  )
}
