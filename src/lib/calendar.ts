import { perOf, spanOf } from '@/lib/finishRule'
import { shareOrigin } from '@/lib/siteUrl'
/** "Add to calendar" for a pact: a repeating event for the days left, with a link back.
 * Writing to someone's calendar needs no permission (we never read it). */

export type CalendarPact = {
  id: number | string
  title?: string
  duration_days?: number | null
  total_days?: number | null
  current_day?: number | null
  start_date?: string | null
  proof_submission_frequency?: string | null
}

// A pact month is 30 days, so the event repeats every 30 days, not on the same date.
const REPEAT = { day: 'DAILY', week: 'WEEKLY', month: 'DAILY;INTERVAL=30' }

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function localDate(d: Date) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}

/** First calendar day and how many repeats are left (today onwards, or from the start date). */
export function calendarPlan(pact: CalendarPact, time: string, now = new Date()) {
  const total = Number(pact.total_days ?? pact.duration_days ?? 0) || 1
  const per = perOf(pact)
  const day = Number(pact.current_day ?? 0)
  let first = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let daysLeft = total
  if (day >= 1) {
    daysLeft = Math.max(total - day + 1, 1)
  } else if (pact.start_date) {
    const [y, m, d] = String(pact.start_date).slice(0, 10).split('-').map(Number)
    if (y && m && d) first = new Date(y, m - 1, d)
  }
  const [hh, mm] = time.split(':').map((v) => Number(v) || 0)
  first.setHours(hh, mm, 0, 0)
  const count = per ? Math.max(Math.ceil(daysLeft / spanOf(per)), 1) : daysLeft
  return { first, count, rrule: `RRULE:FREQ=${REPEAT[per || 'day']};COUNT=${count}` }
}

function stamp(d: Date) {
  return `${localDate(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`
}

function escapeIcs(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

export function pactUrl(pact: CalendarPact) {
  const origin = shareOrigin()
  return `${origin}/pacts/${pact.id}`
}

export function buildIcs(pact: CalendarPact, time: string, now = new Date()) {
  const { first, rrule } = calendarPlan(pact, time, now)
  const end = new Date(first.getTime() + 15 * 60 * 1000)
  const title = `${pact.title || 'My pact'} · CirclePact`
  const url = pactUrl(pact)
  const nowUtc = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CirclePact//Pact//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:pact-${pact.id}-${nowUtc}@circlepact`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${stamp(first)}`,
    `DTEND:${stamp(end)}`,
    rrule,
    `SUMMARY:${escapeIcs(title)}`,
    `DESCRIPTION:${escapeIcs(`Show up today and post your moment: ${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(pact.title || 'Your pact')}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function googleCalendarUrl(pact: CalendarPact, time: string, now = new Date()) {
  const { first, rrule } = calendarPlan(pact, time, now)
  const end = new Date(first.getTime() + 15 * 60 * 1000)
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${pact.title || 'My pact'} · CirclePact`,
    dates: `${stamp(first)}/${stamp(end)}`,
    details: `Show up today and post your moment: ${pactUrl(pact)}`,
    recur: rrule,
    ctz: zone,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function downloadIcs(pact: CalendarPact, time: string) {
  const blob = new Blob([buildIcs(pact, time)], { type: 'text/calendar;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = `circlepact-pact-${pact.id}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 4000)
}
