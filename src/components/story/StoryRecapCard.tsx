'use client'

/**
 * Home's story card (1c, https://claude.ai/artifact/N6URxVHQcBqTvVAaipAD2q#artboard-Main3),
 * for the creator only. On milestone days it says "Your first week", "You're halfway
 * there" or "3 days to go" (each for 2 days, and it can be closed); on other days it's
 * "Your story so far" for your own pact from Day 2. Tapping plays the story on the pact
 * page (?story=1).
 */
import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Play, X } from 'lucide-react'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import { cleanTitle } from '@/lib/titleCase'
import { slotOf } from '@/lib/pactWhen'

type Kind = 'week' | 'half' | 'end'

export function recapMoment(day: number, total: number): Kind | null {
  if (total >= 10 && (day === 8 || day === 9)) return 'week'
  const half = Math.ceil(total / 2)
  if (total >= 14 && (day === half + 1 || day === half + 2)) return 'half'
  if (total >= 14 && (day === total - 3 || day === total - 2)) return 'end'
  return null
}

const key = (pactId: number, kind: Kind) => `cp:story-card:${pactId}:${kind}`

function hiddenFor(pactId: number, kind: Kind) {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(key(pactId, kind)) === '1'
  } catch {
    return false
  }
}

const LINES: Record<Kind, { label: string; short: string; title: (t: string) => string }> = {
  // The label says where you are; the title is just the pact, so neither repeats the other.
  week: { label: 'Your first week', short: 'first week done', title: (t) => t },
  half: { label: "You're halfway there", short: "you're halfway", title: (t) => t },
  end: { label: '3 days to go', short: '3 days to go', title: (t) => t },
}

export default function StoryRecapCard() {
  const { pacts } = useTodayStatus()
  const [closed, setClosed] = useState<string[]>([])
  const mine = pacts.filter((p: TodayPact) => p.mine && p.day && p.total_days)
  const milestone = mine
    .map((p) => ({ pact: p, kind: recapMoment(Number(p.day), Number(p.total_days)) }))
    .find(({ pact, kind }) => kind && !hiddenFor(pact.id, kind) && !closed.includes(key(pact.id, kind)))
  // No milestone today: your own pact that's furthest along (Day 2 on, so there's a story to watch).
  const sofar = milestone ? null : [...mine].filter((p) => Number(p.day) >= 2).sort((a, b) => Number(b.day) - Number(a.day))[0]
  const pact = milestone?.pact ?? sofar
  if (!pact) return null
  const kind = milestone?.kind ?? null
  const label = kind ? LINES[kind].label : 'Your story so far'
  const title = cleanTitle(pact.title)
  const sub = `${title} · ${slotOf(Number(pact.day), pact.total_days, Boolean(pact.weekly))}`

  return (
    <div className="relative">
      <Link
        href={`/pacts/${pact.id}?story=1`}
        className="flex min-h-14 items-center gap-3 rounded-[20px] border border-[var(--hairline)] bg-[var(--card)] py-2 pl-2 pr-11 text-[var(--ink)]"
        aria-label={`${label}: watch the story of ${title}`}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--ink)]">
          <span className="flex size-[26px] items-center justify-center rounded-full bg-[var(--dare)]">
            <Play className="ml-px size-3 fill-[var(--ink)] text-[var(--ink)]" aria-hidden="true" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-extrabold">{label}</span>
          <span className="block truncate text-[12.5px] text-[var(--muted)]">{sub}</span>
        </span>
      </Link>
      {kind ? (
        <button
          type="button"
          aria-label="Hide this"
          onClick={() => {
            try {
              window.localStorage.setItem(key(pact.id, kind), '1')
            } catch {
              // Private mode: hide for now only.
            }
            setClosed((c) => [...c, key(pact.id, kind)])
          }}
          className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center text-[var(--muted)]"
        >
          <X className="size-4" strokeWidth={2.6} />
        </button>
      ) : (
        <ChevronRight className="pointer-events-none absolute right-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[var(--muted)]" strokeWidth={2.4} aria-hidden="true" />
      )}
    </div>
  )
}
