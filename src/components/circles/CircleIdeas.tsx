'use client'

import { useState } from 'react'
import { BookOpen, Briefcase, CalendarCheck, ChevronDown, Dumbbell, Music, Users, type LucideIcon } from 'lucide-react'
import { groupCircleIdeas, type CircleIdea, type CircleIdeaGroupId } from '@/lib/circleIdeas'

const ICONS: Record<CircleIdeaGroupId, LucideIcon> = { gym: Dumbbell, exams: BookOpen, hobby: Music, social: Users, jobs: Briefcase, habits: CalendarCheck }

interface Props {
  ideas: CircleIdea[]
  busyId: string | null
  onStart: (idea: CircleIdea) => void
  /** Search results: just the ideas that match, without their groups. */
  flat?: boolean
  className?: string
}

/**
 * Ideas to start a circle from (lib/circleIdeas.ts). One list of groups, one open at a time;
 * a tap on a name starts that circle. The first group is open to begin with, so it's clear
 * what's inside (the owner's pick A, 30 Dec 2026).
 */
export default function CircleIdeas({ ideas, busyId, onStart, flat = false, className = '' }: Props) {
  // undefined: nothing tapped yet, so the first group is open. null: everything closed.
  const [picked, setPicked] = useState<CircleIdeaGroupId | null | undefined>(undefined)
  if (ideas.length === 0) return null
  const groups = groupCircleIdeas(ideas)
  const openId = picked === undefined ? groups[0].id : picked

  // Closing a group above pulls the tapped one up, sometimes under the sheet's top: bring it back.
  const toggle = (id: CircleIdeaGroupId, row: HTMLElement | null) => {
    if (id === openId) return setPicked(null)
    setPicked(id)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => row?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }), calm ? 0 : 220)
  }

  const names = (list: CircleIdea[]) => (
    <ul className="flex flex-wrap gap-2">
      {list.map((idea) => (
        <li key={idea.id}>
          <button
            type="button"
            onClick={() => onStart(idea)}
            disabled={busyId !== null}
            aria-busy={busyId === idea.id || undefined}
            aria-label={`Start a circle: ${idea.name}`}
            className={`h-11 rounded-full border px-[15px] text-[13.5px] font-bold transition active:scale-95 ${busyId === idea.id ? 'border-[var(--navy)] bg-[var(--navy)] text-white' : 'border-[var(--edge)] bg-white text-[var(--navy)]'}`}
          >
            {idea.name}
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <div className={className}>
      <h3 className="mb-2.5 px-1 text-[12.5px] font-bold text-[var(--muted)]">Or start your own</h3>
      {flat ? (
        names(ideas)
      ) : (
        <ul className="overflow-hidden rounded-[22px] border border-[#ECEEF2] bg-white">
          {groups.map((group) => {
            const Icon = ICONS[group.id]
            const open = group.id === openId
            return (
              <li key={group.id} className="border-b border-[#F1F3F6] last:border-b-0">
                <button
                  type="button"
                  onClick={(event) => toggle(group.id, event.currentTarget.closest('li'))}
                  aria-expanded={open}
                  aria-controls={`circle-ideas-${group.id}`}
                  className="flex min-h-[64px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition active:bg-[#F6F7FA]"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--circles)] text-[var(--navy)]" aria-hidden="true">
                    <Icon className="size-[19px]" strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-extrabold leading-tight tracking-[-0.01em] text-[var(--ink)]">{group.name}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">{group.line}</span>
                  </span>
                  <ChevronDown className={`size-[18px] shrink-0 text-[var(--muted)] transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} strokeWidth={2} aria-hidden="true" />
                </button>
                {/* inert: the names in a closed group can't be reached with Tab or a screen reader. */}
                <div id={`circle-ideas-${group.id}`} inert={!open} className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden">
                    <div className="pb-4 pl-[66px] pr-3.5 pt-0.5">{names(group.ideas)}</div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
