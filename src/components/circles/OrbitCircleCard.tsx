'use client'

import CircleMark, { MarkProgress } from '@/components/brand/CircleMark'
import Link from 'next/link'
import { Lock } from 'lucide-react'
import type { CircleActivity } from '@/lib/circleActivity'
import OrbitRing from '@/components/circles/OrbitRing'
import { parseApiDate } from '@/lib/dareCountdown'
import { postedAgo } from '@/lib/stories'

const INK = '#17181D'
const MUTED = '#5A5C63'
const MAX_FACES = 7

/**
 * A circle on the Circles page: the ring (see OrbitRing) on the left, and on
 * the right its name, how many showed up this week, live pacts and members.
 * Works the same for 3 members or 300.
 */
export default function OrbitCircleCard({ circle, activity, index = 0 }: { circle: any; activity: CircleActivity; index?: number }) {
  const preview: any[] = Array.isArray(circle?.members_preview) ? circle.members_preview : []
  const faces = preview.slice(0, MAX_FACES)
  const total = Math.max(activity.totalMembers || 0, faces.length, 1)
  const active = activity.known ? activity.activeCount : faces.filter((m) => m?.sent_proof_this_week === true).length
  const duration = `${60 + (index % 4) * 12}s`
  const isPrivate = (circle?.visibility ?? 'public') === 'private'
  const live = typeof circle?.live_pact_count === 'number' ? circle.live_pact_count : null
  // When anyone last posted (from GET /api/circles), so quiet circles don't all say the same thing.
  const lastPostAt = parseApiDate(circle?.last_post_at ?? null)
  const lastPost = lastPostAt ? postedAgo(lastPostAt.toISOString()) : null
  const neverPosted = circle?.last_post_at === null

  const status = !activity.known
    ? `${total} ${total === 1 ? 'member' : 'members'}`
    : active === 0
      ? lastPost
        ? `Quiet this week · last post ${lastPost}`
        : neverPosted
          ? live
            ? 'No moments yet. Be the first to post.'
            : 'No pacts yet. Start the first one.'
          : 'Quiet this week. Be the first to post.'
      : active >= total
        ? 'Everyone showed up this week.'
        : `${active} of ${total} showed up this week.`

  return (
    <Link
      href={`/circles/${circle.id}`}
      className="flex items-center gap-2.5 border-b border-[var(--ink)] bg-white py-1 pl-1.5 pr-3 transition active:bg-[#F3F4F6]"
      style={{ color: INK }}
    >
      <OrbitRing name={circle?.name} photoUrl={circle?.photo_url} members={faces} total={total} active={active} duration={duration} size={86} />

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-extrabold tracking-[-0.01em]" style={{ color: INK }}>{circle?.name}</span>
          {isPrivate && (
            // The word, not just a lock, so it's clear what the icon means.
            <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-extrabold" style={{ background: '#F0F1F3', color: MUTED }}>
              <Lock className="size-[11px]" strokeWidth={2.6} aria-hidden="true" />
              Private
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5 text-[12.5px] leading-snug" style={{ color: MUTED }}>
          {activity.known && total > 0 && active > 0 && (
            active >= total ? <CircleMark size={14} animation="close" /> : <MarkProgress value={active / total} size={14} track="#DADCE0" />
          )}
          {status}
        </span>
        <span className="mt-0.5 flex flex-wrap gap-1.5">
          {live != null && (
            <span className="rounded-full px-2 py-0.5 text-[12px] font-extrabold" style={live > 0 ? { background: '#E3E8F8', color: 'var(--pacts-ink)' } : { background: '#F0F1F3', color: INK }}>
              {live} live {live === 1 ? 'pact' : 'pacts'}
            </span>
          )}
          <span className="rounded-full px-2 py-0.5 text-[12px] font-extrabold" style={{ background: '#F0F1F3', color: INK }}>
            {total} {total === 1 ? 'member' : 'members'}
          </span>
        </span>
      </span>
    </Link>
  )
}
