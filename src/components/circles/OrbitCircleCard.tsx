'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { CircleActivity } from '@/lib/circleActivity'
import { parseApiDate } from '@/lib/dareCountdown'
import { postedAgo } from '@/lib/stories'

const MAX_FACES = 7

function letters(name?: string | null) {
  return (name || 'C').trim().split(/\s+/).map((word) => word.charAt(0).toUpperCase()).slice(0, 2).join('')
}

/** The circle's photo or letters, with a thin navy line round it for the share who showed up. */
function CircleArc({ name, photoUrl, share }: { name?: string | null; photoUrl?: string | null; share: number }) {
  const [failed, setFailed] = useState(false)
  const round = 2 * Math.PI * 30
  return (
    <span className="relative size-[64px] shrink-0">
      <svg viewBox="0 0 64 64" className="absolute inset-0" aria-hidden="true">
        <circle cx="32" cy="32" r="30" fill="none" stroke="#DDE0E6" strokeWidth="1.5" />
        {share > 0 && <circle cx="32" cy="32" r="30" fill="none" stroke="var(--navy)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${Math.min(1, share) * round} ${round * 2}`} transform="rotate(-90 32 32)" />}
      </svg>
      <span className="absolute inset-[7px] flex items-center justify-center overflow-hidden rounded-full bg-[var(--pacts-bg)] text-[15px] font-semibold text-[var(--navy)]">
        {photoUrl && !failed ? <Image src={photoUrl} alt="" fill sizes="50px" className="object-cover" onError={() => setFailed(true)} /> : letters(name)}
      </span>
    </span>
  )
}

/**
 * A circle on the Circles page: its ring on the left, and on
 * the right its name, how many showed up this week, live pacts and members.
 * Works the same for 3 members or 300.
 */
export default function OrbitCircleCard({ circle, activity }: { circle: any; activity: CircleActivity }) {
  const preview: any[] = Array.isArray(circle?.members_preview) ? circle.members_preview : []
  const faces = preview.slice(0, MAX_FACES)
  const total = Math.max(activity.totalMembers || 0, faces.length, 1)
  const active = activity.known ? activity.activeCount : faces.filter((m) => m?.sent_proof_this_week === true).length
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
      className="flex min-h-[86px] items-center gap-3.5 border-b border-[var(--edge)] bg-white px-3.5 py-2.5 text-[var(--ink)] transition active:bg-[var(--card-muted)]"
    >
      <CircleArc name={circle?.name} photoUrl={circle?.photo_url} share={activity.known ? active / total : 0} />

      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="truncate text-[15px] font-semibold leading-[20px]">{circle?.name}</span>
        <span className={`text-[12.5px] leading-[17px] ${activity.known && active > 0 ? 'text-[var(--navy)]' : 'text-[var(--muted)]'}`}>{status}</span>
        <span className="truncate text-[12px] leading-[16px] text-[var(--muted)]">
          {[live != null && live > 0 ? `${live} live ${live === 1 ? 'pact' : 'pacts'}` : null, `${total} ${total === 1 ? 'member' : 'members'}`, isPrivate ? 'Private' : null].filter(Boolean).join(' · ')}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-[#8A909C]" aria-hidden="true" />
    </Link>
  )
}
