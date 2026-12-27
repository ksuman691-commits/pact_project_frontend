'use client'

import { useState } from 'react'
import { AvatarFlame } from '@/components/fire/LivingFlame'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { useAuthStore } from '@/store/auth'
import { HOME_MOMENT_LIMIT, useMomentPeople, type MomentPerson } from '@/hooks/useMomentPeople'
import { useMyMomentsToday } from '@/hooks/useMyMomentsToday'
import type { PactStory } from '@/lib/stories'
import { useNow } from '@/hooks/useNow'

export interface MomentsCircle {
  id: number
  name: string
  photo_url?: string | null
  stories_today_count?: number | null
  has_unseen_story?: boolean | null
  is_big?: boolean | null
}

const GREEN = '#243B70'

export interface TodayMomentsData {
  people: MomentPerson[]
  loading: boolean
  myStories: PactStory[]
  postedToday: boolean
  myName: string
  myAvatar: string | null
  myOnFire?: boolean | null
}

/** Who posted a moment today (in your circles and people you follow), and your own. */
export function useTodayMoments(circles: MomentsCircle[]): TodayMomentsData {
  const { user } = useAuthStore()
  const { people, isLoading } = useMomentPeople(circles, user?.id)
  const { myStories, postedToday } = useMyMomentsToday(circles, user?.id)
  return {
    people: people.slice(0, HOME_MOMENT_LIMIT),
    loading: Boolean(isLoading),
    myStories,
    postedToday,
    myName: user?.full_name || user?.username || 'You',
    myAvatar: user?.avatar_url || null,
    myOnFire: user?.on_fire,
  }
}

function Face({ name, imageUrl, size, ring, dashed = false, onFire }: { name?: string | null; imageUrl?: string | null; size: number; ring: string; dashed?: boolean; onFire?: boolean | null }) {
  const [failed, setFailed] = useState(false)
  const initials = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
  return (
    <span
      className="relative inline-flex shrink-0 rounded-full p-[2px]"
      style={{ width: size, height: size, border: `${dashed ? 2 : 3}px ${dashed ? 'dashed' : 'solid'} ${ring}`, boxSizing: 'border-box' }}
      aria-hidden="true"
    >
      <span className="flex flex-1 items-center justify-center overflow-hidden rounded-full font-semibold text-[var(--navy)]" style={{ background: 'var(--pacts-bg)', fontSize: Math.round(size * 0.36) }}>
        {imageUrl && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
        ) : (
          initials
        )}
      </span>
      {/* You, not posted yet: the plus has the bottom right. The flame sits on the ring, so step over its border. */}
      {onFire && <AvatarFlame size={size} corner={dashed ? 'top' : 'bottom'} inset={dashed ? -2 : -3} />}
    </span>
  )
}

const firstName = (name?: string | null) => (name || 'Someone').split(' ')[0]

/** "now", "25m", "5h", "Yesterday": when someone's latest moment went up (read out, not drawn). */
function agoLabel(at: number, now: number): string | null {
  if (!at) return null
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return 'Yesterday'
}

/**
 * Home's Moments as one light row of faces above the Today card (11 Dec 2026 redesign,
 * canvas https://claude.ai/artifact/WJB3TneyAQRfbEvZyJfuhY, option B). You first: green
 * when you've posted, dashed with a + when you haven't. Unwatched moments get a navy ring.
 * Small faces with just a name (22 Dec 2026), so the check-in sits right under them. `mb-0`
 * undoes the 24px that globals.css puts under every <section>.
 */
export function MomentsRow({
  data,
  onViewOwn,
  onPost,
  onView,
}: {
  data: TodayMomentsData
  onViewOwn: () => void
  onPost: () => void
  onView: (person: MomentPerson) => void
}) {
  // Ticks once a minute so "5h" stays true.
  const now = useNow(60_000)
  return (
    <section aria-label="Moments today" className="-mx-4 mb-0">
      <ul className="scrollbar-hide flex gap-2 overflow-x-auto px-4 pb-0.5 pt-0.5">
        <li className="shrink-0">
          <button
            type="button"
            onClick={data.postedToday && data.myStories.length > 0 ? onViewOwn : onPost}
            className="flex w-[56px] flex-col items-center gap-[3px]"
            aria-label={data.postedToday ? 'Watch your moment' : "Post today's moment"}
          >
            <span className="relative flex">
              <Face name={data.myName} imageUrl={data.myAvatar} size={46} ring={data.postedToday ? GREEN : 'var(--hairline)'} dashed={!data.postedToday} onFire={data.myOnFire} />
              {!data.postedToday && (
                <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full border-2 border-[var(--paper)] bg-[var(--navy)]" aria-hidden="true">
                  <Plus className="size-3 text-white" strokeWidth={3.4} />
                </span>
              )}
            </span>
            <span className="text-[12px] font-bold leading-[15px] text-[var(--ink)]">You</span>
          </button>
        </li>
        {data.loading
          ? [0, 1, 2, 3].map((i) => (
              <li key={i} className="flex w-[56px] shrink-0 flex-col items-center gap-[3px]" aria-hidden="true">
                <span className="pact-shimmer size-[46px] rounded-full" />
                <span className="pact-shimmer h-3 w-10 rounded" />
              </li>
            ))
          : data.people.map((person) => (
              <li key={person.userId} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onView(person)}
                  className="flex w-[56px] flex-col items-center gap-[3px]"
                  aria-label={`Watch ${firstName(person.name)}'s moment${person.stories.length > 1 ? 's' : ''}${agoLabel(person.latestAt, now) ? `, ${agoLabel(person.latestAt, now)}` : ''}`}
                >
                  <Face name={person.name} imageUrl={person.avatarUrl} size={46} ring={person.hasUnseen ? 'var(--navy)' : 'var(--hairline)'} onFire={person.onFire} />
                  <span className={`w-full truncate text-center text-[12px] leading-[15px] ${person.hasUnseen ? 'font-bold text-[var(--ink)]' : 'font-semibold text-[var(--muted)]'}`}>{firstName(person.name)}</span>
                </button>
              </li>
            ))}
        {!data.loading && data.people.length > 0 && (
          <li className="shrink-0">
            <Link href="/moments" className="flex w-[56px] flex-col items-center gap-[3px]" aria-label="See all moments">
              <span className="flex size-[46px] items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] text-[12px] font-extrabold text-[var(--navy)]">All</span>
              <span className="text-[12px] font-semibold leading-[15px] text-[var(--muted)]">Moments</span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  )
}
