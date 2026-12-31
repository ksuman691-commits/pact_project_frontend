'use client'

import Link from 'next/link'
import { ChevronRight, X, Zap } from 'lucide-react'
import Avatar from '@/components/Avatar'
import ProfileLink from '@/components/ProfileLink'
import { useClaimDare } from '@/hooks/useDareMutations'
import { useHomeOpenDares } from '@/hooks/useDareQueries'
import { useNow } from '@/hooks/useNow'
import { usePaused } from '@/lib/appStatus'
import { parseApiDate } from '@/lib/dareCountdown'
import { OPEN_DARE_MAX, creatorFace, dareRole, firstName, takenLine, timeLeft } from '@/lib/dareView'
import { useHiddenDares } from '@/lib/hiddenDares'
import type { Dare } from '@/types'

/** Someone's dare to everyone: who, what, how long is left, and one tap to take it. */
function TakeCard({ dare, now, onHide, onRefused }: { dare: Dare; now: number; onHide: () => void; onRefused: () => void }) {
  const claim = useClaimDare()
  const face = creatorFace(dare)
  const left = timeLeft(dare.respond_by, now)
  return (
    <article aria-label={`Open dare: ${dare.title}`} className="relative rounded-[24px] border border-[var(--hairline)] bg-[var(--card)] p-3.5 text-[var(--ink)]">
      {/* The card opens the dare; the photo and name on it open the person. */}
      <div className="flex items-start gap-3 pr-9">
        <ProfileLink username={face.username} name={face.name} className="relative z-10 shrink-0 rounded-full">
          <Avatar name={face.name} avatarUrl={face.avatarUrl} onFire={face.onFire} size={40} />
        </ProfileLink>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] font-semibold leading-4 text-[var(--muted)]">
            <ProfileLink username={face.username} className="cp-hit relative z-10 font-bold text-[var(--ink)]">{firstName(face.name)}</ProfileLink> dared everyone
          </div>
          <Link href={`/dares/${dare.id}`} className="mt-0.5 block text-[15px] font-extrabold leading-[1.25] tracking-[-0.01em] after:absolute after:inset-0">
            <span className="line-clamp-2 break-words">{dare.title}</span>
          </Link>
          <div className="mt-1 text-[12.5px] leading-4 text-[var(--muted)]">
            {left ? `${left} left · ` : ''}
            {takenLine(dare)}
          </div>
        </div>
      </div>
      <button type="button" onClick={onHide} aria-label={`Not for me: hide ${dare.title}`} className="absolute right-1 top-1 z-10 flex size-11 items-center justify-center text-[var(--muted)]">
        <X className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
      </button>
      <div className="relative z-10 mt-3 flex gap-2">
        <button
          type="button"
          disabled={claim.isPending || claim.isSuccess}
          onClick={() => claim.mutate(dare.id, { onError: onRefused })}
          aria-label={`I'm in: take the dare ${dare.title}`}
          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--navy)] text-[13.5px] font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
        >
          <Zap className="size-4" strokeWidth={0} fill="currentColor" aria-hidden="true" />
          {claim.isPending ? 'Taking…' : claim.isSuccess ? "You're in" : "I'm in"}
        </button>
        <Link href="/dares?tab=discover" className="flex h-11 shrink-0 items-center rounded-full bg-[var(--dare)] px-5 text-[13.5px] font-bold transition active:scale-[0.98]">
          See all
        </Link>
      </div>
    </article>
  )
}

/** The sender's own open dares, on one line, so they know it went out and how it's doing. */
function YourDareLine({ dares }: { dares: Dare[] }) {
  const took = dares.reduce((sum, dare) => sum + (dare.recipient_count ?? 0), 0)
  const full = dares.length === 1 && took >= OPEN_DARE_MAX
  const what = dares.length > 1 ? `Your ${dares.length} dares are live` : full ? 'Your dare is full' : 'Your dare is live'
  return (
    <Link
      href={dares.length === 1 ? `/dares/${dares[0].id}` : '/dares?tab=discover'}
      className="flex h-11 items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--card)] pl-4 pr-3 text-[13px] text-[var(--ink)] transition active:scale-[0.98]"
    >
      <Zap className="size-4 shrink-0 text-[var(--dare-line)]" strokeWidth={0} fill="currentColor" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-bold">{what}</span>
        <span className="text-[var(--muted)]"> · {took > 0 ? `${took} took it` : 'Nobody has taken it yet'}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-[var(--muted)]" strokeWidth={2.4} aria-hidden="true" />
    </Link>
  )
}

/**
 * Dares sent to everyone, on Home (owner, 31 Dec 2026): one at a time, under the check-in, or
 * above it once today's are done (TodayCheckInRow places it). The server puts dares from people
 * you follow first, then the ones ending soonest. Taking or hiding one brings up the next; the
 * rest are in Discover. Draws nothing when there's none.
 */
export default function HomeOpenDare({ userId }: { userId: number }) {
  const daresPaused = usePaused('dares')
  const discoverPaused = usePaused('discover')
  const paused = Boolean(daresPaused || discoverPaused)
  const query = useHomeOpenDares({ enabled: !paused })
  const { hidden, hide } = useHiddenDares(userId)
  const dares: Dare[] = query.data?.data ?? []
  const now = useNow(30_000, dares.length > 0)

  if (paused) return null
  const open = dares.filter((dare) => (parseApiDate(dare.respond_by)?.getTime() ?? 0) > now)
  const yours = open.filter((dare) => dareRole(dare, userId) === 'creator')
  const next = open.find((dare) => dareRole(dare, userId) === 'viewer' && !dare.my_dare_id && !hidden.includes(dare.id))
  if (!next && yours.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      {next && <TakeCard key={next.id} dare={next} now={now} onHide={() => hide(next.id)} onRefused={() => void query.refetch()} />}
      {yours.length > 0 && <YourDareLine dares={yours} />}
    </div>
  )
}
