'use client'

import { useEffect, useState } from 'react'
import { lastDayOn } from '@/lib/pactEnded'
import { canStillMiss, unitWord, type FinishRule } from '@/lib/finishRule'
import { timeLeft } from '@/lib/timeLeft'
import { slot } from '@/lib/pactWhen'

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

type Props = {
  day: number
  totalDays: number
  /** What finishing takes (lib/finishRule.ts); null when the pact has no finish rule. */
  rule: FinishRule | null
  /** The pact's end_date: the day after its last day. */
  endDate?: string | null
  timeZone?: string | null
  /** Nobody else is in it yet. */
  alone: boolean
  onPost: () => void
  /** "tomorrow" or "1 Jan" while the pact hasn't started. */
  starts?: string | null
}

/**
 * The pact page before anyone has posted: which day is open, the three facts that matter,
 * and one button. The page above says who is in it and which day of the week this is.
 */
export default function PostDayCard({ day, totalDays, rule, endDate, timeZone, alone, onPost, starts = null }: Props) {
  // A minute clock is enough; it only ever counts down to the pact's midnight.
  const [minutesLeft, setMinutesLeft] = useState(() => minutesLeftToday(timeZone))
  useEffect(() => {
    const timer = window.setInterval(() => setMinutesLeft(minutesLeftToday(timeZone)), 30_000)
    return () => window.clearInterval(timer)
  }, [timeZone])
  const weekly = rule?.unit === 'week'
  // An "Every week" pact stays open to the end of its pact week (or the pact, if that's sooner).
  const daysMore = weekly ? Math.max(0, Math.min(Math.ceil(day / 7) * 7, totalDays) - day) : 0
  const left = minutesLeft != null && daysMore > 0 ? timeLeft(new Date(Date.now() + minutesLeft * 60_000 + daysMore * 86_400_000).toISOString()) : leftValue(minutesLeft)
  const [today] = useState(() => todayLabel(timeZone))
  const spare = rule ? canStillMiss(rule, day) : 0
  const lastDay = lastDayOn(endDate)
  const facts = [
    left && !starts ? { value: left, label: weekly ? 'left this week' : 'left today', color: 'var(--dare)' } : null,
    { value: `${spare} ${unitWord(spare, rule?.unit ?? 'day')}`, label: 'you can miss', color: '#FFFFFF' },
    lastDay ? { value: lastDay, label: 'last day', color: '#FFFFFF' } : null,
  ].filter(Boolean) as { value: string; label: string; color: string }[]

  return (
    <div className="cp-inline flex flex-col items-center rounded-[26px] bg-[var(--navy)] px-5 pb-5 pt-[30px] text-center text-white [--cp-inline-gap:4px] [--cp-r:26px]">
      {today && <p className="text-[15px] font-semibold text-[#D4DBFA]">{today}</p>}
      <h2 className="mt-1.5 text-balance text-[clamp(32px,10.2vw,40px)] font-extrabold leading-[1.05] tracking-[-0.04em] text-white">{starts ? `Starts ${starts}` : day === 1 ? `${slot(1, weekly)} starts today` : `${slot(day, weekly)} is open`}</h2>
      <p className="mt-2 text-[15.5px] leading-snug">{starts ? `${slot(1, weekly)} opens then. Anything you post before it is Day 0.` : weekly ? 'One photo or short video this week is all it takes.' : alone ? 'One photo or a short video is all it takes.' : 'Nobody has posted yet. Be first.'}</p>
      <dl className="mb-6 mt-6 grid w-full" style={{ gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` }}>
        {facts.map((fact, i) => (
          <div key={fact.label} className={`flex flex-col-reverse px-1 ${i ? 'border-l border-white/30' : ''}`}>
            <dt className="text-[13px] leading-snug text-[#D4DBFA]">{fact.label}</dt>
            <dd className="whitespace-nowrap text-[clamp(18px,5.6vw,22px)] font-extrabold leading-[1.2] tracking-[-0.03em] tabular-nums" style={{ color: fact.color }}>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onPost} className="relative z-[4] h-[52px] w-full rounded-full bg-white text-[16px] font-bold text-[var(--navy)] transition active:scale-[0.98]">
        {weekly && !starts ? `Post ${slot(day, true).toLowerCase()}` : `Post Day ${starts ? 0 : day}`}
      </button>
    </div>
  )
}
