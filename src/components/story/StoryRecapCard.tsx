'use client'

/**
 * Home's mid-pact story cards (Phase 3), for the creator only: "Your first week" on
 * Day 8, "Halfway" and "3 days to go". Each shows for 2 days and can be closed.
 * Tapping plays the story so far on the pact page (?story=1).
 */
import { useState } from 'react'
import Link from 'next/link'
import { Play, X } from 'lucide-react'
import { useTodayStatus, type TodayPact } from '@/hooks/useTodayStatus'
import { cleanTitle } from '@/lib/titleCase'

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

const LINES: Record<Kind, { label: string; title: (t: string) => string }> = {
  // The label says where you are; the title is just the pact, so neither repeats the other.
  week: { label: 'Your first week', title: (t) => t },
  half: { label: "You're halfway there", title: (t) => t },
  end: { label: '3 days to go', title: (t) => t },
}

export default function StoryRecapCard() {
  const { pacts } = useTodayStatus()
  const [closed, setClosed] = useState<string[]>([])
  const pick = pacts
    .filter((p: TodayPact) => p.mine && p.day && p.total_days)
    .map((p) => ({ pact: p, kind: recapMoment(Number(p.day), Number(p.total_days)) }))
    .find(({ pact, kind }) => kind && !hiddenFor(pact.id, kind) && !closed.includes(key(pact.id, kind)))
  if (!pick || !pick.kind) return null
  const { pact, kind } = pick
  const line = LINES[kind]
  const title = cleanTitle(pact.title)

  return (
    <div className="relative mb-3">
      <Link
        href={`/pacts/${pact.id}?story=1`}
        className="flex items-center gap-3.5 overflow-hidden rounded-[22px] bg-[var(--navy)] p-4 pr-12 text-white"
        aria-label={`${line.label}: watch your story so far of ${title}`}
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--dare)] text-[var(--ink)]" style={{ boxShadow: '0 0 0 2px #17181D' }}>
          <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-extrabold text-[var(--dare)]">{line.label}</span>
          <span className="mt-0.5 line-clamp-2 block text-[17px] font-extrabold leading-tight tracking-[-0.02em]">{line.title(title)}</span>
          <span className="mt-0.5 block text-[13px] font-semibold text-[#D4DBFA]">
            Day {pact.day} of {pact.total_days} · watch your story
          </span>
        </span>
      </Link>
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
        className="absolute right-1 top-1 flex size-11 items-center justify-center text-white/70"
      >
        <X className="size-4" strokeWidth={2.6} />
      </button>
    </div>
  )
}
