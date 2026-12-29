'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import ImproveScore from '@/components/profile/ImproveScore'
import ScoreRing from '@/components/profile/ScoreRing'
import { useCpScore } from '@/hooks/useCpScore'

const INK = '#20232B'
const MUTED = '#5F6572'
const LINE = '#CDD1D8'
const CARD = '#FFFFFF'

const ROW = 'mt-3 flex min-h-[62px] items-center gap-3 rounded-[16px] px-3 py-2.5'
const ROW_STYLE = { background: CARD, border: `0.5px solid ${LINE}`, color: INK }

/**
 * The Circle Score on a profile, as one slim row (12 Dec 2026 redesign): a small ring, "Circle Score",
 * then the band and one line under it. Public: everyone who visits sees it. Taps through to how it's worked out.
 */
export default function CpScoreCard({ userId, username, isOwn = false }: { userId: number | null | undefined; username: string; isOwn?: boolean }) {
  const { data, isLoading, isError, refetch, isFetching } = useCpScore(userId)
  const [improving, setImproving] = useState(false)
  const href = `/profile/${encodeURIComponent(username)}/score`

  if (isError || data?.status === 'unavailable') {
    return (
      <div className={ROW} style={ROW_STYLE}>
        <ScoreRing score={null} size={42} stroke={12} label="" />
        <span className="min-w-0 flex-1 text-[13px] font-bold">Couldn&apos;t load {isOwn ? 'your' : 'this'} Circle Score</span>
        <button type="button" onClick={() => void refetch()} disabled={isFetching} className="h-9 shrink-0 rounded-full px-4 text-[12.5px] font-bold text-white disabled:opacity-60" style={{ background: '#243B70' }}>
          {isFetching ? 'Loading…' : 'Try again'}
        </button>
      </div>
    )
  }

  if (isLoading || !data) {
    return (
      <div className={ROW} style={ROW_STYLE} role="status" aria-label="Loading Circle Score">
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
          <span className="block text-[13px] font-bold">Circle Score · building, day {day} of {data.building_days ?? 7}</span>
          <span className="block truncate text-[12.5px]" style={{ color: MUTED }}>
            {isOwn ? 'Post on your pacts this week and it appears' : 'It appears after their first week'}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />
      </Link>
    )
  }

  const change = data.change_30d
  const row = (
    <Link href={href} aria-label={`Circle Score ${data.score} out of 100, ${data.band}. See how it's worked out`} className={isOwn ? 'flex min-w-0 flex-1 items-center gap-3' : ROW} style={isOwn ? undefined : ROW_STYLE}>
      <ScoreRing score={data.score} size={42} stroke={12} label="" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="whitespace-nowrap text-[13px] font-bold">Circle Score</span>
          {data.status === 'resting' && (
            <span className="shrink-0 rounded-full px-2 py-px text-[11.5px] font-bold" style={{ background: '#ECEEF2', color: MUTED }}>Resting</span>
          )}
          {change != null && change !== 0 && (
            <span className="shrink-0 rounded-full px-2 py-px text-[11.5px] font-extrabold" style={change > 0 ? { background: '#E6F2EA', color: '#22663F' } : { background: '#F8E3DF', color: '#A23B2A' }}>
              {change > 0 ? '+' : '−'}
              {Math.abs(change)}
            </span>
          )}
        </span>
        <span className="block truncate text-[12.5px]" style={{ color: MUTED }}>
          {data.band ? `${data.band} · ` : ''}
          {data.is_new && data.new_day != null ? `Day ${Math.max(1, data.new_day)} of ${data.new_days ?? 14}` : data.summary}
        </span>
      </span>
      {!isOwn && <ChevronRight className="size-4 shrink-0" style={{ color: MUTED }} aria-hidden="true" />}
    </Link>
  )
  if (!isOwn) return row
  return (
    <>
      <div className={ROW} style={ROW_STYLE}>
        {row}
        <button type="button" onClick={() => setImproving(true)} className="relative h-9 shrink-0 rounded-full px-4 text-[13px] font-bold transition after:absolute after:-inset-1 active:scale-[0.98]" style={{ background: 'var(--pacts-bg)', color: 'var(--navy)' }}>
          Improve
        </button>
      </div>
      <ImproveScore open={improving} onClose={() => setImproving(false)} userId={userId} />
    </>
  )
}

/** Someone else's Circle Score in one quiet line under their bio. Taps through to how it's worked out. */
export function CpScoreLine({ userId, username, after }: { userId: number | null | undefined; username: string; after?: React.ReactNode }) {
  const { data } = useCpScore(userId)
  const strong = 'font-bold text-[var(--ink)]'
  const score =
    !data || data.status === 'unavailable' ? null : data.status === 'building' ? (
      <>Circle Score starts after their first week</>
    ) : (
      <>
        Circle Score <span className={`${strong} tabular-nums`}>{data.score}</span>
        {data.status === 'resting' ? ', resting' : ''}
      </>
    )
  if (!score && !after) return <div className="mt-1.5 h-5" />
  return (
    <p className="mt-1.5 text-[13px] leading-5 text-[var(--muted)]">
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
