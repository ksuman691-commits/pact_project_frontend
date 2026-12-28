'use client'

import { useState } from 'react'
import type { CircleIdea } from '@/lib/circleIdeas'

const FIRST = 4

/** Ideas to start a circle from (lib/circleIdeas.ts), as short rows: what it is, one line, Start. */
export default function CircleIdeas({ ideas, busyId, onStart, className = '' }: { ideas: CircleIdea[]; busyId: string | null; onStart: (idea: CircleIdea) => void; className?: string }) {
  const [all, setAll] = useState(false)
  if (ideas.length === 0) return null
  // One more row takes no more room than the "Show all" button would.
  const shown = all || ideas.length <= FIRST + 1 ? ideas : ideas.slice(0, FIRST)
  return (
    <div className={className}>
      <h3 className="mb-2.5 px-1 text-[12.5px] font-bold text-[var(--muted)]">Or start your own</h3>
      <ul className="overflow-hidden rounded-[22px] border border-[#ECEEF2] bg-white">
        {shown.map((idea) => (
          <li key={idea.id} className="border-b border-[#F1F3F6] last:border-b-0">
            <button
              type="button"
              onClick={() => onStart(idea)}
              disabled={busyId !== null}
              aria-label={`Start a circle: ${idea.name}. ${idea.line}`}
              className="flex min-h-[64px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition active:bg-[#F6F7FA]"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#F6F7FA] text-[19px]" aria-hidden="true">{idea.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-extrabold leading-tight tracking-[-0.01em] text-[var(--ink)]">{idea.name}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">{idea.line}</span>
              </span>
              <span className="flex h-9 shrink-0 items-center rounded-full bg-[var(--circles)] px-3.5 text-[12.5px] font-extrabold text-[var(--navy)]" aria-hidden="true">
                {busyId === idea.id ? 'Opening…' : 'Start'}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length < ideas.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-1 h-11 w-full text-[13px] font-bold text-[var(--navy)]">
          Show all {ideas.length}
        </button>
      )}
    </div>
  )
}
