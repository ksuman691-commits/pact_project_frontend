'use client'

/**
 * Profile Journeys: days shown up, a calendar of the last 26 weeks, and finished pacts as rows
 * of dots with their verdict. Tapping one opens the pact; it no longer plays a story (owner,
 * 29 Dec 2026). Pacts they joined count from the day they joined. Someone else's profile shows
 * only their Everyone pacts.
 */
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Lock } from 'lucide-react'
import api from '@/services/api'
import { cleanTitle } from '@/lib/titleCase'
import { unitWord, type FinishUnit } from '@/lib/finishRule'

export interface JourneyPact {
  id: number
  title: string
  days: number
  start: string
  end: string
  verdict: 'kept' | 'ended'
  posted: number
  rests: number
  /** Progress in the pact's own unit (weeks or months when it asks once in each); missing on older servers. */
  finish_unit?: FinishUnit
  finish_done?: number
  finish_total?: number
  dots: string
  private: boolean
  /** Someone else's pact: start, days and dots begin on the day they joined. */
  joined?: boolean
}

export interface Journeys {
  owner: boolean
  days_shown_up: number
  calendar_start: string
  calendar: string
  kept: number
  finished: number
  pacts: JourneyPact[]
}

export function useJourneys(username?: string | null) {
  return useQuery({
    queryKey: ['journeys', username?.toLowerCase()],
    queryFn: async () => (await api.get(`/api/profiles/${encodeURIComponent(String(username))}/journeys`)).data as Journeys,
    enabled: Boolean(username),
    staleTime: 5 * 60 * 1000,
  })
}

/** Posted, rest, missed. Any other day had no pact on it (before joining, or between pacts): an empty outline, never a miss. */
const CELL: Record<string, string> = { p: '#243B70', r: '#A9B8DB', m: '#D3D8E1' }
const cellStyle = (c: string) => (CELL[c] ? { background: CELL[c] } : { boxShadow: 'inset 0 0 0 1px #ECEEF2' })

function shortDate(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/** 26 columns of weeks, Monday at the top. */
function Calendar({ days, start }: { days: string; start: string }) {
  const weeks: string[][] = []
  Array.from(days).forEach((c, i) => {
    const w = Math.floor(i / 7)
    ;(weeks[w] ||= []).push(c)
  })
  const months: { col: number; label: string }[] = []
  const first = new Date(`${start}T00:00:00`)
  weeks.forEach((_, w) => {
    const d = new Date(first)
    d.setDate(d.getDate() + w * 7)
    const label = d.toLocaleDateString('en-IN', { month: 'short' })
    if (!months.length || months[months.length - 1].label !== label) months.push({ col: w, label })
  })
  return (
    <div>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {weeks.map((week, w) => (
          // content-start: a week that isn't over keeps its squares small instead of filling the height.
          <div key={w} className="grid content-start gap-[3px]">
            {week.map((c, i) => (
              <i key={i} className="block aspect-square rounded-[3px]" style={cellStyle(c)} />
            ))}
          </div>
        ))}
      </div>
      <div className="relative mt-1.5 h-4 text-[10.5px] font-bold text-[var(--muted)]" aria-hidden="true">
        {/* A month with only a sliver at the edge has no room for its name. */}
        {months.filter((m, i) => (months[i + 1]?.col ?? weeks.length) - m.col > 2).map((m) => (
          <span key={`${m.col}-${m.label}`} className="absolute" style={{ left: `${(m.col / weeks.length) * 100}%` }}>
            {m.label}
          </span>
        ))}
      </div>
    </div>
  )
}

function Dots({ dots }: { dots: string }) {
  const size = dots.length <= 30 ? 9 : dots.length <= 60 ? 7 : 5
  return (
    <span className="flex flex-wrap gap-[3px]" aria-hidden="true">
      {Array.from(dots).map((c, i) => (
        <i
          key={i}
          className="block rounded-full"
          style={{ width: size, height: size, ...cellStyle(c) }}
        />
      ))}
    </span>
  )
}

export default function JourneysTab({ username, signedIn = true }: { username: string; signedIn?: boolean }) {
  const { data, isLoading, isError } = useJourneys(username)
  if (isLoading) return <div className="h-40 animate-pulse rounded-[22px] bg-[var(--card)]" />
  if (isError || !data) return <p className="px-1 text-[13px] text-[var(--muted)]">Couldn’t load the journeys. Pull to try again.</p>

  return (
    <div className="flex flex-col gap-3.5">
      <section className="rounded-[22px] border border-[var(--hairline)] bg-[var(--card)] p-4">
        <div className="flex items-baseline gap-2">
          <span className="text-[33px] font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)]">{data.days_shown_up}</span>
          <span className="text-[13.5px] font-bold text-[var(--ink)]">{data.days_shown_up === 1 ? 'day' : 'days'} shown up</span>
        </div>
        <p className="mt-1 text-[12.5px] font-semibold text-[var(--muted)]">
          {data.finished ? `${data.kept} of ${data.finished} ${data.finished === 1 ? 'pact' : 'pacts'} kept` : 'No finished pacts yet'}
          {!data.owner && ' · Everyone pacts'}
        </p>
        <div className="mt-4">
          <Calendar days={data.calendar} start={data.calendar_start} />
        </div>
        <div className="mt-1 flex gap-3 text-[11px] font-bold text-[var(--muted)]">
          <span className="flex items-center gap-1"><i className="block size-2.5 rounded-[3px]" style={{ background: CELL.p }} />Posted</span>
          <span className="flex items-center gap-1"><i className="block size-2.5 rounded-[3px]" style={{ background: CELL.r }} />Rest</span>
          <span className="flex items-center gap-1"><i className="block size-2.5 rounded-[3px]" style={{ background: CELL.m }} />Missed</span>
          {data.calendar.includes('-') && <span className="flex items-center gap-1"><i className="block size-2.5 rounded-[3px]" style={{ boxShadow: 'inset 0 0 0 1px #C9CED8' }} />No pact</span>}
        </div>
      </section>

      {data.pacts.length === 0 ? (
        <p className="px-1 text-[13px] text-[var(--muted)]">{data.owner ? 'Pacts you finish show up here.' : 'No finished Everyone pacts yet.'}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {data.pacts.map((pact) => {
            const href = `/pacts/${pact.id}`
            return (
              <li key={pact.id}>
                <Link
                  href={signedIn ? href : `/auth/login?next=${encodeURIComponent(href)}`}
                  className="flex items-center gap-3 rounded-[18px] border border-[var(--hairline)] bg-[var(--card)] p-3.5 transition active:scale-[0.99]"
                  aria-label={`${cleanTitle(pact.title)}: ${pact.verdict === 'kept' ? 'completed' : 'not completed'}${pact.joined ? ', joined' : ''}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {pact.private && <Lock className="size-3.5 shrink-0 text-[var(--muted)]" strokeWidth={2.6} aria-label="Only you or your circle" />}
                      <span className="truncate text-[14px] font-extrabold tracking-[-0.005em] text-[var(--ink)]">{cleanTitle(pact.title)}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-[var(--muted)]">
                      <span
                        className="rounded-full px-2 py-[2px] text-[11.5px] font-extrabold"
                        style={pact.verdict === 'kept' ? { background: '#E9EEF8', color: '#243B70' } : { background: '#FDECEA', color: '#B42318' }}
                      >
                        {pact.verdict === 'kept' ? 'Completed' : 'Not completed'}
                      </span>
                      <span>
                        {pact.joined && 'Joined · '}
                        {shortDate(pact.start)} – {shortDate(pact.end)} · {pact.finish_unit && pact.finish_unit !== 'day' ? `${pact.finish_done} of ${pact.finish_total} ${unitWord(pact.finish_total ?? 0, pact.finish_unit)}` : `${pact.posted + pact.rests} of ${pact.days}`}
                      </span>
                    </span>
                    <span className="mt-2 block">
                      <Dots dots={pact.dots} />
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-[var(--muted)]" strokeWidth={2.2} aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
