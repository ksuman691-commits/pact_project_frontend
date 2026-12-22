'use client'

import { useEffect, useState } from 'react'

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
  if (hours === 0) return `${Math.max(1, mins)} min`
  return mins ? `${hours}h ${mins}m` : `${hours}h`
}

/** "Tuesday, 22 December", today in the pact's time zone. */
function todayLabel(timeZone?: string | null): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || undefined, weekday: 'long', day: 'numeric', month: 'long' }).formatToParts(new Date())
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
    return `${get('weekday')}, ${get('day')} ${get('month')}`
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
  timeZone?: string | null
  /** Nobody else is in it yet. */
  alone: boolean
  onPost: () => void
}

/**
 * The pact page before anyone has posted: which day is open, the three facts that matter,
 * and one button. The page above says who is in it and which day of the week this is.
 */
export default function PostDayCard({ day, totalDays, daysRequired, endDate, timeZone, alone, onPost }: Props) {
  // A minute clock is enough; it only ever counts down to the pact's midnight.
  const [minutesLeft, setMinutesLeft] = useState(() => minutesLeftToday(timeZone))
  useEffect(() => {
    const timer = window.setInterval(() => setMinutesLeft(minutesLeftToday(timeZone)), 30_000)
    return () => window.clearInterval(timer)
  }, [timeZone])
  const left = leftValue(minutesLeft)
  const [today] = useState(() => todayLabel(timeZone))
  const spare = Math.max(0, totalDays - daysRequired)
  const lastDay = shortDate(endDate)
  const facts = [
    left ? { value: left, label: 'left today', color: 'var(--dare)' } : null,
    spare > 0 ? { value: `${spare} ${spare === 1 ? 'day' : 'days'}`, label: 'you can miss', color: '#FFFFFF' } : { value: 'Every day', label: 'counts', color: '#FFFFFF' },
    lastDay ? { value: lastDay, label: 'last day', color: '#FFFFFF' } : null,
  ].filter(Boolean) as { value: string; label: string; color: string }[]

  return (
    <div className="cp-inline flex flex-col items-center rounded-[26px] bg-[var(--navy)] px-5 pb-5 pt-[30px] text-center text-white [--cp-inline-gap:4px] [--cp-r:26px]">
      {today && <p className="text-[15px] font-semibold text-[#D4DBFA]">{today}</p>}
      <h2 className="mt-1.5 text-balance text-[clamp(32px,10.2vw,40px)] font-extrabold leading-[1.05] tracking-[-0.04em] text-white">{day === 1 ? 'Day 1 starts today' : `Day ${day} is open`}</h2>
      <p className="mt-2 text-[15.5px] leading-snug">{alone ? 'One photo or a short video is all it takes.' : 'Nobody has posted yet. Be first.'}</p>
      <dl className="mb-6 mt-6 grid w-full" style={{ gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` }}>
        {facts.map((fact, i) => (
          <div key={fact.label} className={`flex flex-col-reverse px-1 ${i ? 'border-l border-white/30' : ''}`}>
            <dt className="text-[13px] leading-snug text-[#D4DBFA]">{fact.label}</dt>
            <dd className="whitespace-nowrap text-[clamp(18px,5.6vw,22px)] font-extrabold leading-[1.2] tracking-[-0.03em] tabular-nums" style={{ color: fact.color }}>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onPost} className="relative z-[4] h-[52px] w-full rounded-full bg-white text-[16px] font-bold text-[var(--navy)] transition active:scale-[0.98]">
        Post Day {day}
      </button>
    </div>
  )
}
