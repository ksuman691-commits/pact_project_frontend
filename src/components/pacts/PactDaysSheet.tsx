'use client'

import { useEffect, useRef, useState } from 'react'
import Sheet, { SheetTitle } from '@/components/ui/Sheet'
import { FEELINGS, formatMetric, type StoryDay } from '@/lib/pactStory'
import { pactWindow, type Per } from '@/lib/finishRule'
import { slot, windowTiles } from '@/lib/pactWhen'

type Tile = { day: number; thumbnail_url?: string | null; video_url?: string | null; type?: string | null }

const STATE_LABEL: Record<StoryDay['state'], string> = { moment: 'posted', rest: 'rest day', missed: 'missed', today: 'today', future: 'still to come' }

/**
 * All days of a pact, a week per row. How it felt as bars on top, the weeks so far under it,
 * and the ones still to come folded away. Tap a day to open it.
 */
export default function PactDaysSheet({
  open,
  onClose,
  story,
  tiles,
  selected,
  onPick,
  feelings = [],
  metrics = [],
  unit = null,
  mine,
  name,
  per = false,
}: {
  open: boolean
  onClose: () => void
  story: StoryDay[]
  tiles: Tile[]
  selected: number
  onPick: (day: number) => void
  /** Per day (index 0 = Day 1): how it felt (1–4) and the day's number. */
  feelings?: (number | null)[]
  metrics?: (number | null)[]
  unit?: string | null
  /** The feelings are the viewer's own; otherwise they're `name`'s. */
  mine: boolean
  name: string
  /** A weekly or monthly pact: one tile per week or month. */
  per?: Per
}) {
  const [showNext, setShowNext] = useState(false)
  const pickedRef = useRef<HTMLButtonElement>(null)
  const weeks: StoryDay[][] = []
  for (let i = 0; i < story.length; i += 7) weeks.push(story.slice(i, i + 7))
  const started = weeks.filter((week) => week.some((d) => d.state !== 'future'))
  // Nothing has happened yet: show the first week rather than only a button.
  const now = started.length ? started : weeks.slice(0, 1)
  const later = weeks.slice(now.length)
  const laterDays = later.reduce((n, week) => n + week.length, 0)
  const posted = story.filter((d) => d.state === 'moment').length
  const long = now.length > 5
  useEffect(() => {
    // Months in, the sheet opens at the day you were looking at.
    if (open && long) pickedRef.current?.scrollIntoView({ block: 'center' })
  }, [open, long])

  const weekRow = (week: StoryDay[], index: number) => {
    const togo = week.filter((d) => d.state === 'future').length
    const done = week.filter((d) => d.state === 'moment').length
    const current = togo > 0 && togo < week.length
    return (
      <div key={index}>
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h3 className="text-[13.5px] font-extrabold tracking-[-0.005em]">Week {index + 1}</h3>
          {togo < week.length && <span className="text-[13px] text-[var(--muted)]">{current ? `${togo} ${togo === 1 ? 'day' : 'days'} to go` : `${done} of ${week.length}`}</span>}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {week.map((d) => {
            const tile = tiles[d.day - 1]
            const thumb = d.state === 'moment' && tile?.type !== 'video' ? tile?.thumbnail_url : null
            const picked = d.day === selected
            const look =
              d.state === 'moment'
                ? 'bg-[var(--navy)] text-white'
                : d.state === 'rest'
                  ? 'bg-[#E9EEF8] text-[12.5px]'
                  : d.state === 'missed'
                    ? 'bg-[#ECEEF2] text-[var(--muted)]'
                    : d.state === 'today'
                      ? 'border border-[var(--navy)] bg-white text-[var(--navy)]'
                      : 'border border-dashed border-[#C3C8D0] text-[var(--muted)]'
            return (
              <button
                key={d.day}
                ref={picked ? pickedRef : undefined}
                type="button"
                onClick={() => {
                  onPick(d.day)
                  onClose()
                }}
                aria-label={`Day ${d.day}, ${STATE_LABEL[d.state]}${d.comebackAfter ? ', came back' : ''}`}
                aria-pressed={picked}
                className={`relative flex h-[54px] items-center justify-center overflow-hidden rounded-[13px] text-[13.5px] font-bold tabular-nums ${look}`}
                style={picked ? { boxShadow: '0 0 0 2px var(--card), 0 0 0 4px var(--ink)' } : undefined}
              >
                {d.state === 'rest' ? 'Rest' : d.day}
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                )}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  if (per) {
    const all = windowTiles(story, per)
    return (
      <Sheet open={open} onClose={onClose} label={`All ${per}s`}>
        <SheetTitle sub={`${all.filter((w) => w.state === 'moment').length} of ${all.length} posted`}>All {per}s</SheetTitle>
        {metrics.filter((m) => m != null).length >= 2 && <MetricLine metrics={metrics} total={story.length} unit={unit} />}
        <div className="grid grid-cols-4 gap-2">
          {all.map((w) => {
            const tile = tiles[w.day - 1]
            const thumb = w.state === 'moment' && tile?.type !== 'video' ? tile?.thumbnail_url : null
            const picked = pactWindow(selected, per) === w.at && selected > 0
            const look = w.state === 'moment' ? 'bg-[var(--navy)] text-white' : w.state === 'missed' ? 'bg-[#ECEEF2] text-[var(--muted)]' : w.state === 'today' ? 'border border-[var(--navy)] bg-white text-[var(--navy)]' : 'border border-dashed border-[#C3C8D0] text-[var(--muted)]'
            return (
              <button
                key={w.at}
                ref={picked ? pickedRef : undefined}
                type="button"
                onClick={() => {
                  onPick(w.day)
                  onClose()
                }}
                aria-label={`${slot(w.day, per)}, ${w.state === 'today' ? `this ${per}` : STATE_LABEL[w.state]}`}
                aria-pressed={picked}
                className={`relative flex h-[76px] items-end justify-center overflow-hidden rounded-[15px] pb-2 text-[12.5px] font-extrabold ${look}`}
                style={picked ? { boxShadow: '0 0 0 2px var(--card), 0 0 0 4px var(--ink)' } : undefined}
              >
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                )}
                <span className={`relative ${w.state === 'moment' ? '[text-shadow:0_1px_4px_rgba(0,0,0,0.75)]' : ''}`}>{slot(w.day, per)}</span>
              </button>
            )
          })}
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} label="All days">
      <SheetTitle sub={`${posted} of ${story.length} posted`}>All days</SheetTitle>
      {feelings.filter((f) => f != null).length >= 3 && <FeltChart feelings={feelings} upTo={now.flat().filter((d) => d.state !== 'future').length} mine={mine} name={name} />}
      {metrics.filter((m) => m != null).length >= 2 && <MetricLine metrics={metrics} total={story.length} unit={unit} />}
      {now.map(weekRow)}
      {showNext && later.map((week, i) => weekRow(week, now.length + i))}
      {!showNext && laterDays > 0 && (
        <button type="button" onClick={() => setShowNext(true)} className="h-11 w-full shrink-0 text-[13.5px] font-bold text-[var(--navy)]">
          Show the next {laterDays === 1 ? 'day' : `${laterDays} days`}
        </button>
      )}
    </Sheet>
  )
}

/** What the bars say, in words: the feeling most days had, or that there wasn't one. */
function feltLine(counts: { value: number; n: number }[], mine: boolean, name: string): string {
  const total = counts.reduce((n, c) => n + c.n, 0)
  const top = [...counts].sort((a, b) => b.n - a.n)
  const tough = counts.filter((c) => c.value >= 3).reduce((n, c) => n + c.n, 0)
  const kept = mine ? 'and you kept going' : `and ${name} kept going`
  if (top[0].n > top[1].n && top[0].n >= total / 2) return top[0].value === 1 ? 'Mostly easy so far' : top[0].value === 2 ? 'Mostly okay so far' : `Mostly ${top[0].value === 3 ? 'hard' : 'brutal'}, ${kept}`
  if (tough > total / 2) return `Mostly hard, ${kept}`
  if (tough === 0) return 'Easy or okay so far'
  return 'Some easy days, some hard ones'
}

/** How each day felt: the taller the bar, the harder the day. */
function FeltChart({ feelings, upTo, mine, name }: { feelings: (number | null)[]; upTo: number; mine: boolean; name: string }) {
  const days = feelings.slice(0, Math.max(upTo, 1))
  const counts = FEELINGS.map((f) => ({ ...f, n: feelings.filter((v) => v === f.value).length }))
  const felt = counts.filter((c) => c.n > 0)
  return (
    <div className="rounded-[20px] border border-[var(--hairline)] bg-white p-4">
      <h3 className="text-[14.5px] font-extrabold leading-snug tracking-[-0.0075em]">{feltLine(counts, mine, name)}</h3>
      <div className="mt-3.5 flex h-[88px] items-end" style={{ gap: days.length > 60 ? 1 : days.length > 24 ? 2 : days.length > 14 ? 4 : 7 }} role="img" aria-label={`How each day felt: ${felt.map((c) => `${c.label} ${c.n}`).join(', ')}`}>
        {days.map((f, i) => (
          <span
            key={i}
            className="min-w-0 max-w-9 flex-1"
            style={f == null ? { height: 6, borderRadius: 3, background: '#ECEEF2' } : { height: `${[30, 53, 76, 100][f - 1]}%`, borderRadius: days.length > 24 ? 3 : 7, background: FEELINGS[f - 1].color }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-medium text-[var(--muted)]">
        {felt.map((c) => (
          <span key={c.value} className="flex items-center gap-1.5">
            <i className="block size-2.5 rounded-full" style={{ background: c.color }} />
            {c.label} {c.n}
          </span>
        ))}
      </div>
    </div>
  )
}

const CHART_W = 320
const CHART_H = 64

/** The day's number across the pact ("5 km → 8.2 km"). */
function MetricLine({ metrics, total, unit }: { metrics: (number | null)[]; total: number; unit: string | null }) {
  const values = metrics.filter((m): m is number => m != null)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  // Spread over the days so far, so a few days don't bunch up on the left.
  const lastIndex = Math.max(1, Math.min(total - 1, metrics.reduce<number>((n, m, i) => (m == null ? n : i), 0)))
  const points = metrics
    .map((m, i) => (m == null ? null : { x: (i / lastIndex) * CHART_W, y: CHART_H - 6 - ((m - min) / span) * (CHART_H - 12) }))
    .filter(Boolean) as { x: number; y: number }[]
  const first = values[0]
  const last = values[values.length - 1]
  return (
    <div className="rounded-[20px] border border-[var(--hairline)] bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[14.5px] font-extrabold tracking-[-0.0075em]">{first === last ? formatMetric(last, unit) : `From ${formatMetric(first, unit)} to ${formatMetric(last, unit)}`}</h3>
        <span className="shrink-0 text-[12.5px] text-[var(--muted)]">Best {formatMetric(max, unit)}</span>
      </div>
      <svg viewBox={`-6 0 ${CHART_W + 12} ${CHART_H}`} className="mt-3 w-full" role="img" aria-label={`From ${formatMetric(first, unit)} to ${formatMetric(last, unit)}, best ${formatMetric(max, unit)}`}>
        <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--navy)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="var(--navy)" />
        ))}
      </svg>
    </div>
  )
}
