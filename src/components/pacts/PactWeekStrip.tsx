'use client'

import type { StoryDay } from '@/lib/pactStory'

const weekday = (date: string) => {
  const d = new Date(`${date}T00:00:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { weekday: 'short' })
}

const SQUARE: Record<StoryDay['state'], string> = {
  moment: 'bg-[var(--navy)] text-white',
  rest: 'bg-[#FFE9A3] text-[var(--ink)]',
  missed: 'bg-[#E8E2D4] text-[var(--muted)]',
  today: 'border-2 border-[var(--navy)] bg-white text-[var(--navy)]',
  future: 'border-[1.5px] border-dashed border-[#CFC5B0] text-[var(--muted)]',
}

/** The seven days of the pact around today, as one button that opens all of them. */
export default function PactWeekStrip({ story, today, onOpen }: { story: StoryDay[]; today: number; onOpen: () => void }) {
  if (story.length === 0) return null
  const from = Math.max(0, Math.min(Math.floor((today - 1) / 7) * 7, story.length - 7))
  const week = story.slice(from, from + 7)
  return (
    <button type="button" onClick={onOpen} aria-label={`Day ${today} of ${story.length}. See all days`} className="grid w-full grid-cols-7 gap-1.5">
      {week.map((d) => (
        <span key={d.day} className={`flex min-w-0 flex-col items-center gap-[5px] text-[12.5px] font-semibold ${d.state === 'today' ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}`}>
          <span className={`flex h-11 w-full items-center justify-center rounded-[13px] text-[15px] font-extrabold tabular-nums ${SQUARE[d.state]}`}>{d.day}</span>
          {d.state === 'today' ? 'Today' : d.state === 'rest' ? 'Rest' : weekday(d.date)}
        </span>
      ))}
    </button>
  )
}
