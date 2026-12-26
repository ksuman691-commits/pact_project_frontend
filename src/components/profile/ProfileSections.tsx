'use client'

/**
 * Profile redesign (12 Dec 2026, canvas https://claude.ai/artifact/WJB3TneyAQRfbEvZyJfuhY#page-profile):
 * the section tabs, the Moments grid, the compact pact list and the "only you" pills.
 */
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { IndianRupee, Lock, Play } from 'lucide-react'
import { userService } from '@/services/api'
import { postedAgo } from '@/lib/stories'
import { profileAction, profileButton } from '@/components/profile/ProfileHeader'
import { useMyTipSettings, useTipInbox } from '@/hooks/useTips'
import { useRequestCount } from '@/components/requests/RequestsEntryCard'
import { countsWeeks, slot, slotOf } from '@/lib/pactWhen'

const INK = '#20232B'
const MUTED = '#5F6572'
const LINE = '#CDD1D8'
const CARD = '#FFFFFF'
const TRACK = '#ECEEF2'
const NAVY = '#243B70'

export interface SectionTab {
  id: string
  label: string
}

/** Moments · Pacts · Journeys · Circles: full-width tabs with an ink underline. */
export function SectionTabs({ tabs, active, onChange }: { tabs: SectionTab[]; active: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" className="mt-4 grid border-b" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, borderColor: LINE }}>
      {tabs.map((tab) => {
        const on = tab.id === active
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(tab.id)}
            className="h-11 text-[13px] font-bold transition-colors"
            style={{ color: on ? INK : MUTED, boxShadow: on ? `inset 0 -2.5px 0 ${INK}` : undefined }}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

interface Moment {
  id: number
  pact_id: number
  pact_title: string
  proof_type: string
  proof_url: string | null
  video_url: string | null
  day_number: number | null
  uploaded_at: string
  taken_down?: unknown
}

const PAGE = 30

function isToday(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

/** Everything this person posted, in any pact, newest first: three across, 3:4 tiles. */
export function MomentsGrid({ userId, emptyText }: { userId: number; emptyText: string }) {
  const query = useInfiniteQuery({
    queryKey: ['profile-moments', userId],
    queryFn: ({ pageParam = 0 }) => userService.getMoments(userId, pageParam, PAGE),
    getNextPageParam: (last: any, pages) => (pages.length * PAGE < (last?.total ?? 0) ? pages.length * PAGE : undefined),
    initialPageParam: 0,
    enabled: userId > 0,
    staleTime: 60_000,
  })
  const moments = useMemo(() => (query.data?.pages || []).flatMap((p: any) => (p?.data || []) as Moment[]), [query.data])

  if (query.isLoading) {
    return (
      <div className="grid grid-cols-3 gap-[2px]" aria-busy="true" aria-label="Loading moments">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="pact-shimmer block aspect-[3/4]" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-3 px-4 py-6">
        <p className="text-[13px]" style={{ color: MUTED }}>Couldn&apos;t load moments.</p>
        <button type="button" onClick={() => void query.refetch()} className="h-10 rounded-full px-5 text-[13px] font-bold text-white" style={{ background: NAVY }}>
          Try again
        </button>
      </div>
    )
  }
  if (moments.length === 0) {
    return <p className="px-4 py-10 text-center text-[13px]" style={{ color: MUTED }}>{emptyText}</p>
  }
  return (
    <>
      <ul className="grid grid-cols-3 gap-[2px]">
        {moments.map((m) => (
          <li key={m.id}>
            <MomentTile moment={m} />
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <div className="flex justify-center py-4">
          <button
            type="button"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
            className="h-10 rounded-full border px-5 text-[13px] font-bold disabled:opacity-60"
            style={{ borderColor: LINE, background: CARD, color: INK }}
          >
            {query.isFetchingNextPage ? 'Loading…' : 'Show more'}
          </button>
        </div>
      )}
    </>
  )
}

function MomentTile({ moment }: { moment: Moment }) {
  const [broken, setBroken] = useState(false)
  const video = moment.proof_type === 'video'
  const src = video ? moment.video_url : moment.proof_url
  const label = [moment.day_number != null ? slot(moment.day_number, countsWeeks(moment)) : null, moment.pact_title].filter(Boolean).join(' · ')
  return (
    <Link href={`/pacts/${moment.pact_id}`} className="relative block aspect-[3/4] overflow-hidden" style={{ background: '#3F4148' }} aria-label={`${label}, ${postedAgo(moment.uploaded_at) ?? ''}`}>
      {src && !broken ? (
        video ? (
          <video src={`${src}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" onError={() => setBroken(true)} aria-hidden="true" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} />
        )
      ) : null}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-14" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.6))' }} aria-hidden="true" />
      {isToday(moment.uploaded_at) && (
        <span className="absolute left-1.5 top-1.5 rounded-full px-1.5 py-[2px] text-[11px] font-extrabold" style={{ background: '#E9EEF8', color: INK }}>
          Today
        </span>
      )}
      {video && (
        <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full" style={{ background: 'rgba(0,0,0,0.45)' }} aria-hidden="true">
          <Play className="ml-px size-2.5 fill-white text-white" />
        </span>
      )}
      <span className="absolute inset-x-1.5 bottom-1.5 truncate text-[11.5px] font-bold text-white">{label}</span>
    </Link>
  )
}

const firstName = (name?: string | null) => (name || '').split(' ')[0]

function thumbnailOf(pact: any): string | null {
  const recent = (pact.recent_proofs || []) as any[]
  const photo = recent.find((p) => p?.proof_type !== 'video' && (p?.proof_url || p?.url))
  if (photo) return photo.proof_url || photo.url
  if (pact.proof_type !== 'video' && pact.proof_url) return pact.proof_url
  return null
}

/** One pact as a compact row: picture, name, whose pact and when they last posted, progress. */
export function ProfilePactRow({ pact, ownerId, live }: { pact: any; ownerId: number; live: boolean }) {
  const [broken, setBroken] = useState(false)
  const thumb = thumbnailOf(pact)
  const total = Number(pact.total_days || pact.duration_days || 0)
  const day = Math.min(total || Infinity, Number(pact.current_day || 0))
  const notTheirs = pact.creator_id != null && Number(pact.creator_id) !== Number(ownerId)
  const whose = notTheirs ? `${firstName(pact.creator_full_name) || `@${pact.creator_username}`}'s pact` : null
  const posted = pact.last_moment_at ? `posted ${postedAgo(pact.last_moment_at)}` : 'no moments yet'
  const sub = [whose, posted, live && total ? slotOf(day, total, countsWeeks(pact)) : !live && total ? `${total} days` : null].filter(Boolean).join(' · ')
  const kept = pact.outcome === 'completed' || pact.status === 'completed'
  const missed = pact.outcome === 'not_completed' || pact.status === 'failed'
  return (
    <li>
      <Link href={`/pacts/${pact.id}`} className="flex items-center gap-3 py-2.5">
        <span className="relative flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[12px]" style={{ background: TRACK }}>
          {thumb && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} />
          ) : pact.media_locked && pact.can_view_media === false ? (
            <Lock className="size-5" style={{ color: MUTED }} aria-hidden="true" />
          ) : (
            <span className="text-[11px] font-bold" style={{ color: MUTED }}>{live && day ? slot(day, countsWeeks(pact)) : ''}</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-bold" style={{ color: INK }}>{pact.title}</span>
          <span className="block truncate text-[12.5px] first-letter:uppercase" style={{ color: MUTED }}>{sub}</span>
          {live && total > 0 && (
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full" style={{ background: TRACK }} aria-hidden="true">
              <span className="block h-full rounded-full" style={{ width: `${Math.max(3, Math.min(100, (day / total) * 100))}%`, background: NAVY }} />
            </span>
          )}
        </span>
        {!live && (kept || missed) && (
          <span className="shrink-0 rounded-full px-2 py-[3px] text-[12px] font-extrabold" style={kept ? { background: '#E3F4EC', color: '#146C43' } : { background: TRACK, color: MUTED }}>
            {kept ? 'Kept' : 'Not kept'}
          </span>
        )}
      </Link>
    </li>
  )
}

/** Active · N / Ended · N chips over a list of compact pact rows. */
export function ProfilePactList({
  active,
  ended,
  ownerId,
  emptyActive,
  emptyEnded,
  before,
}: {
  active: any[]
  ended: any[]
  ownerId: number
  emptyActive: React.ReactNode
  emptyEnded: React.ReactNode
  /** Shown above the list (a followers-only teaser). */
  before?: React.ReactNode
}) {
  const [which, setWhich] = useState<'active' | 'ended'>('active')
  const list = which === 'active' ? active : ended
  const chip = (id: 'active' | 'ended', label: string, count: number) => {
    const on = which === id
    return (
      <button
        type="button"
        onClick={() => setWhich(id)}
        aria-pressed={on}
        className="h-8 rounded-full px-3 text-[12.5px] font-bold"
        style={on ? { background: INK, color: '#FFFFFF' } : { background: CARD, color: INK, border: `0.5px solid ${LINE}` }}
      >
        {label} · {count}
      </button>
    )
  }
  return (
    <div className="px-4">
      <div className="flex gap-2 pb-1 pt-3">
        {chip('active', 'Active', active.length)}
        {chip('ended', 'Ended', ended.length)}
      </div>
      {before}
      {list.length === 0 ? (
        <div className="pt-2">{which === 'active' ? emptyActive : emptyEnded}</div>
      ) : (
        <ul className="divide-y" style={{ borderColor: '#ECEEF2' }}>
          {list.map((pact) => (
            <ProfilePactRow key={pact.id} pact={pact} ownerId={ownerId} live={which === 'active'} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Your tips, as the third button on your own profile. The number is how many wait for you to confirm. */
export function TipsAction() {
  const { data } = useMyTipSettings()
  const on = Boolean(data?.enabled && data?.upi_id)
  const inbox = useTipInbox(on)
  const waiting = Array.isArray(inbox.data?.waiting) ? inbox.data!.waiting.length : 0
  return (
    <Link
      href={waiting > 0 ? '/profile/tips/inbox' : '/profile/tips'}
      aria-label={waiting > 0 ? `${waiting} ${waiting === 1 ? 'tip' : 'tips'} to confirm` : on ? 'Tips are on' : 'Turn on tips'}
      className={profileAction}
      style={profileButton.soft}
    >
      <IndianRupee strokeWidth={2.5} aria-hidden="true" />
      Tips
      {waiting > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B42318] px-1.5 text-[12.5px] font-bold tabular-nums text-white">{waiting}</span>}
    </Link>
  )
}

/** Your own profile: people waiting on you, and your year while it's out. Nothing when there's neither. */
export function PrivatePills() {
  const requests = useRequestCount()
  const now = new Date()
  const wrappedOpen = (now.getMonth() === 11 && now.getDate() >= 28) || now.getMonth() === 0
  const wrappedYear = now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1
  if (requests === 0 && !wrappedOpen) return null

  const pill = 'flex h-11 shrink-0 items-center rounded-full border px-4 text-[13px] font-bold'
  return (
    <div className="flex items-center gap-2">
      {requests > 0 && (
        <Link href="/requests" className={pill} style={{ borderColor: NAVY, background: CARD, color: INK }}>
          {requests} {requests === 1 ? 'request' : 'requests'}
        </Link>
      )}
      {wrappedOpen && (
        <Link href="/wrapped" className={pill} style={{ borderColor: INK, background: INK, color: '#E9EEF8' }}>
          Your {wrappedYear}
        </Link>
      )}
      <span className="min-w-0 truncate text-[12.5px]" style={{ color: MUTED }}>Only you see {requests > 0 && wrappedOpen ? 'these' : 'this'}</span>
    </div>
  )
}
