'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import ScoreRing from '@/components/profile/ScoreRing'
import { useCpScore } from '@/hooks/useCpScore'

const INK = '#17181D'
const MUTED = '#5A5C63'
const LINE = '#DCD3C1'
const CARD = '#FBF8F1'

const ROW = 'mt-3 flex min-h-[62px] items-center gap-3 rounded-[16px] px-3 py-2.5'
const ROW_STYLE = { background: CARD, border: `1px solid ${LINE}`, color: INK }

/**
 * The CP Score on a profile, as one slim row (12 Dec 2026 redesign): a small ring, "CP Score ·
 * Starting" and one line. Public: everyone who visits sees it. Taps through to how it's worked out.
 */
export default function CpScoreCard({ userId, username, isOwn = false }: { userId: number | null | undefined; username: string; isOwn?: boolean }) {
  const { data, isLoading, isError, refetch, isFetching } = useCpScore(userId)
  const href = `/profile/${encodeURIComponent(username)}/score`

  if (isError || data?.status === 'unavailable') {
    return (
      <div className={ROW} style={ROW_STYLE}>
        <ScoreRing score={null} size={42} stroke={12} label="" />
        <span className="min-w-0 flex-1 text-[14px] font-bold">Couldn&apos;t load {isOwn ? 'your' : 'this'} CP Score</span>
        <button type="button" onClick={() => void refetch()} disabled={isFetching} className="h-9 shrink-0 rounded-full px-4 text-[13.5px] font-bold text-white disabled:opacity-60" style={{ background: '#1F3A93' }}>
          {isFetching ? 'Loading…' : 'Try again'}
        </button>
      </div>
    )
  }

  if (isLoading || !data) {
    return (
      <div className={ROW} style={ROW_STYLE} role="status" aria-label="Loading CP Score">
        <span className="pact-shimmer block size-[42px] shrink-0 rounded-full" />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="pact-shimmer block h-4 w-36 rounded-full" />
          <span className="pact-shimmer block h-3 w-24 rounded-full" />
        </span>
      </div>
    )
  }

  if (data.status === 'building') {
    const day = Math.max(0, Math.min(data.building_days ?? 7, data.building_day ?? 0))
    return (
      <Link href={href} className={ROW} style={ROW_STYLE}>
        <ScoreRing score={null} size={42} stroke={12} label="" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-bold">CP Score · building, day {day} of {data.building_days ?? 7}</span>
          <span className="block truncate text-[12.5px]" style={{ color: MUTED }}>
            {isOwn ? 'Post on your pacts this week and it appears' : 'It appears after their first week'}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
      </Link>
    )
  }

  const change = data.change_30d
  return (
    <Link href={href} aria-label={`CP Score ${data.score} out of 100, ${data.band}. See how it's worked out`} className={ROW} style={ROW_STYLE}>
      <ScoreRing score={data.score} size={42} stroke={12} label="" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[14.5px] font-bold">CP Score · {data.band}</span>
          {data.status === 'resting' && (
            <span className="shrink-0 rounded-full px-2 py-px text-[11.5px] font-bold" style={{ background: '#ECE6D8', color: MUTED }}>Resting</span>
          )}
          {change != null && change !== 0 && (
            <span className="shrink-0 rounded-full px-2 py-px text-[11.5px] font-extrabold" style={change > 0 ? { background: '#E6F2EA', color: '#22663F' } : { background: '#F8E3DF', color: '#A23B2A' }}>
              {change > 0 ? '+' : '−'}
              {Math.abs(change)}
            </span>
          )}
        </span>
        <span className="block truncate text-[12.5px]" style={{ color: MUTED }}>
          {data.is_new && data.new_day != null ? `New · day ${Math.max(1, data.new_day)} of ${data.new_days ?? 14}` : data.summary}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
    </Link>
  )
}

/** Someone else's CP Score in one quiet line under their bio. Taps through to how it's worked out. */
export function CpScoreLine({ userId, username, after }: { userId: number | null | undefined; username: string; after?: React.ReactNode }) {
  const { data } = useCpScore(userId)
  const strong = 'font-bold text-[var(--ink)]'
  const score =
    !data || data.status === 'unavailable' ? null : data.status === 'building' ? (
      <>CP Score starts after their first week</>
    ) : (
      <>
        CP Score <span className={`${strong} tabular-nums`}>{data.score}</span>
        {data.status === 'resting' ? ', resting' : ''}
      </>
    )
  if (!score && !after) return <div className="mt-1.5 h-5" />
  return (
    <p className="mt-1.5 text-[14px] leading-5 text-[var(--muted)]">
      {score && (
        <Link href={`/profile/${encodeURIComponent(username)}/score`} className="relative after:absolute after:-inset-x-1 after:-inset-y-3">
          {score}
        </Link>
      )}
      {score && after ? ' · ' : ''}
      {after}
    </p>
  )
}
