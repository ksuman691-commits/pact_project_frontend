'use client'

import Avatar from '@/components/Avatar'
import type { FlowTone } from '@/components/flow/FlowHero'
import { useAuthStore } from '@/store/auth'

export interface FlowPerson {
  id: number
  full_name?: string | null
  username?: string | null
  avatar_url?: string | null
}

const first = (p: FlowPerson) => String(p.full_name || p.username || 'them').split(' ')[0]

/** "Padmanabha", "Isha and Kabir", "Isha and 2 others" */
export function peopleNames(people: FlowPerson[]): string {
  if (people.length <= 1) return people[0] ? first(people[0]) : ''
  return people.length === 2 ? `${first(people[0])} and ${first(people[1])}` : `${first(people[0])} and ${people.length - 1} others`
}

/**
 * Who you're doing it with, on the coloured top of every create flow (pact, dare, circle): your
 * face and theirs side by side, and their name big. Said here once, so the card under it doesn't
 * repeat it. `people` is null while their name loads; the space is kept so nothing jumps.
 */
export default function WithPeople({ tone, title, sub, people }: { tone: FlowTone; title: (names: string) => string; sub: string; people: FlowPerson[] | null }) {
  const me = useAuthStore((state) => state.user)
  const dare = tone === 'dare'
  const edge = dare ? 'var(--dare)' : tone === 'circle' ? 'var(--circles)' : 'var(--navy)'
  const faces = [{ id: 0, full_name: me?.full_name || me?.username || 'You', avatar_url: me?.avatar_url }, ...(people ?? []).slice(0, 2)] as FlowPerson[]
  return (
    <div className="flex min-h-14 items-center gap-3" aria-busy={people === null}>
      <span className="flex shrink-0" aria-hidden="true">
        {faces.map((p, i) => (
          <span key={p.id} className="relative rounded-full" style={{ marginLeft: i ? -14 : 0, zIndex: i, boxShadow: `0 0 0 3px ${edge}` }}>
            <Avatar name={p.full_name || p.username || '?'} avatarUrl={p.avatar_url} size={54} />
          </span>
        ))}
        {people === null && <span className="relative size-[54px] rounded-full" style={{ marginLeft: -14, background: dare ? 'rgba(23,24,29,0.15)' : 'rgba(255,255,255,0.25)', boxShadow: `0 0 0 3px ${edge}` }} />}
      </span>
      {people !== null && (
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-[21px] font-extrabold leading-[1.12] tracking-[-0.03em]">{title(peopleNames(people))}</span>
          <span className="mt-0.5 block text-[13.5px] font-medium leading-snug" style={{ color: dare ? 'var(--ink)' : '#FFFFFF' }}>{sub}</span>
        </span>
      )}
    </div>
  )
}
