'use client'

import { useEffect, useState } from 'react'
import { CalendarCheck, Camera, Clock, HeartPulse } from 'lucide-react'

/** Minutes left in today, in the pact's own time zone (a day closes at its midnight). */
function minutesLeftToday(timeZone?: string | null): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
    const hour = Number(parts.find((part) => part.type === 'hour')?.value)
    const minute = Number(parts.find((part) => part.type === 'minute')?.value)
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null
    return 24 * 60 - (hour * 60 + minute)
  } catch {
    return null
  }
}

function leftValue(minutes: number | null): string | null {
  if (minutes == null) return null
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return hours > 0 ? `${hours}h ${mins}m` : `${Math.max(1, mins)}m`
}

/** "Mon 21 Dec" for today in the pact's time zone; "19 Jan" for a plain date. */
function todayLabel(timeZone?: string | null): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || undefined, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date()).replace(',', '')
  } catch {
    return ''
  }
}

function shortDate(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(date)
}

type Props = {
  day: number
  totalDays: number
  /** Days with a moment needed to finish (the 75% rule); the full length when every day counts. */
  daysRequired: number
  /** The pact's last day (YYYY-MM-DD). */
  endDate?: string | null
  /** The pact's "why", in the creator's own words. */
  why?: string | null
  timeZone?: string | null
  onPost: () => void
}

/**
 * The pact page before anyone has posted: what today is, how long is left, what it
 * counts towards and who will see it, with one clear way to post.
 */
export default function PostDayCard({ day, totalDays, daysRequired, endDate, why, timeZone, onPost }: Props) {
  // A minute clock is enough; it only ever counts down to the pact's midnight.
  const [minutesLeft, setMinutesLeft] = useState(() => minutesLeftToday(timeZone))
  useEffect(() => {
    const timer = window.setInterval(() => setMinutesLeft(minutesLeftToday(timeZone)), 60_000)
    return () => window.clearInterval(timer)
  }, [timeZone])
  const left = leftValue(minutesLeft)
  // Stays the same all day; worked out once so the clock tick doesn't redo it.
  const [today] = useState(() => todayLabel(timeZone))
  const closing = minutesLeft != null && minutesLeft <= 120
  const firstDay = day === 1
  const cleanWhy = String(why || '').trim()

  // Things the page above doesn't already say (it shows the day, progress and who's in).
  const spare = Math.max(0, totalDays - daysRequired)
  const lastDay = shortDate(endDate)
  const tiles = [
    left ? { icon: <Clock className="size-4" strokeWidth={2.4} />, value: left, label: 'left today', warn: closing } : null,
    spare > 0
      ? { icon: <HeartPulse className="size-4" strokeWidth={2.4} />, value: `${spare} ${spare === 1 ? 'day' : 'days'}`, label: 'you can miss', warn: false }
      : { icon: <HeartPulse className="size-4" strokeWidth={2.4} />, value: 'Every day', label: 'counts', warn: false },
    lastDay ? { icon: <CalendarCheck className="size-4" strokeWidth={2.4} />, value: lastDay, label: 'last day', warn: false } : null,
  ].filter(Boolean) as { icon: React.ReactNode; value: string; label: string; warn: boolean }[]

  return (
    <div className="absolute inset-0 z-10 flex flex-col px-4 pb-4 pt-4 text-white">
      {today && (
        <div className="flex justify-center">
          <span className="rounded-full px-3 py-1 text-[12px] font-extrabold uppercase tracking-[0.08em]" style={{ background: 'rgba(255,255,255,0.14)' }}>
            Today · {today}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col items-center justify-center px-2 py-4 text-center">
        <button
          type="button"
          aria-label={`Post Day ${day}`}
          onClick={onPost}
          className="flex size-[76px] items-center justify-center rounded-full bg-[var(--navy)] text-white shadow-[0_0_0_4px_#1F3A93,0_0_0_6.5px_rgba(255,255,255,0.9),0_10px_24px_rgba(0,0,0,0.3)] transition active:scale-95"
        >
          <Camera className="size-8" strokeWidth={2} aria-hidden="true" />
        </button>
        <h2 className="mt-4 text-[26px] font-extrabold leading-[1.1] tracking-[-0.5px] text-white">
          {firstDay ? 'Day 1 starts today' : `Day ${day} is open`}
        </h2>
        <p className="mt-1.5 max-w-[290px] text-[14px] font-semibold leading-snug text-white/80">
          {firstDay
            ? 'One photo or a short video is all it takes. Your first moment starts the streak.'
            : 'Nothing posted today yet. One moment keeps the streak going.'}
        </p>
        {cleanWhy && (
          <p className="mt-3 line-clamp-2 max-w-[300px] rounded-[14px] px-3.5 py-2 text-[13.5px] font-semibold italic leading-snug text-white/90" style={{ background: 'rgba(255,255,255,0.1)' }}>
            “{cleanWhy}”
          </p>
        )}
      </div>

      <div className={`grid gap-2 ${tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="cp-inline flex flex-col gap-1.5 rounded-[16px] px-3 py-2.5 text-left [--cp-r:16px] [--cp-inline-gap:2.5px] [--cp-inline-w:1.25px]"
            style={tile.warn ? { background: '#FFD23F', color: '#3A2A00', ['--cp-inline-color' as string]: 'rgba(58,42,0,0.55)' } : { background: '#2A4AAC' }}
          >
            <span className={tile.warn ? '' : 'text-white/75'} aria-hidden="true">{tile.icon}</span>
            <span className="block">
              <span className="block whitespace-nowrap text-[18px] font-extrabold leading-none tabular-nums">{tile.value}</span>
              <span className={`mt-1 block whitespace-nowrap text-[12px] font-bold leading-tight ${tile.warn ? '' : 'text-white/80'}`}>{tile.label}</span>
            </span>
          </div>
        ))}
      </div>

      <button type="button" onClick={onPost} className="mt-3 flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white text-[16px] font-extrabold text-[var(--navy)] transition active:scale-[0.98]">
        <Camera className="size-5" strokeWidth={2.2} aria-hidden="true" />
        Post Day {day}
      </button>
      <p className="mt-2 text-center text-[12px] font-semibold text-white/65">A photo, or a video up to 15 seconds</p>
    </div>
  )
}
