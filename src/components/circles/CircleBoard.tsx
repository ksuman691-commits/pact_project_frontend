'use client'

import ProfileLink from '@/components/ProfileLink'
import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import Avatar from '@/components/Avatar'
import { useCircleBoard, type BoardEntry, type BoardPeriod } from '@/hooks/useCircleBoard'
import { SPRING } from '@/lib/motion'

const TABS: { id: BoardPeriod; label: string }[] = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'all', label: 'All time' },
]
export const SHORT_LIST = 5

export function Flame({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-6 .5 2 1.5 2.5 2 2 0-3-1-5 1-8z" fill="var(--like, #E11D48)" />
    </svg>
  )
}

/** Week, Month, All time: words with a line under the open one, in the Circles yellow. */
export function PeriodTabs({ period, onPick }: { period: BoardPeriod; onPick: (period: BoardPeriod) => void }) {
  const reduce = useReduceMotion()
  return (
    <div className="flex gap-3.5" role="group" aria-label="Show">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={period === tab.id}
          onClick={() => onPick(tab.id)}
          className={`relative h-11 whitespace-nowrap text-[12.5px] ${period === tab.id ? 'font-semibold text-[var(--navy)]' : 'font-medium text-[var(--muted)]'}`}
        >
          {tab.label}
          {period === tab.id && <motion.span layoutId="circle-board-line" className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full" style={{ background: 'var(--circles-line)' }} transition={reduce ? { duration: 0 } : SPRING} />}
        </button>
      ))}
    </div>
  )
}

function Row({ entry, period, reduce }: { entry: BoardEntry; period: BoardPeriod; reduce: boolean | null }) {
  const change = entry.rank_change
  const bars = period === 'week' ? 7 : 0
  const detail =
    period === 'week'
      ? `${entry.days_posted} of ${entry.days_possible ?? 7} days`
      : period === 'month'
        ? `${entry.days_posted} of ${entry.days_possible ?? 30} days`
        : `${entry.days_posted} ${entry.days_posted === 1 ? 'day' : 'days'}`
  return (
    <motion.li
      layout={!reduce}
      layoutId={`board-row-${entry.user_id}`}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={reduce ? { duration: 0 } : { layout: SPRING, duration: 0.25 }}
      className={`flex min-h-[62px] items-center gap-3 px-4 py-2 ${entry.is_you ? 'bg-[#E9EEF8]' : ''}`}
    >
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold tabular-nums ${entry.rank === 1 && entry.days_posted > 0 ? 'border border-[var(--edge-btn)] bg-[var(--dare)]' : entry.rank <= 3 ? '' : 'text-[var(--muted)]'}`}>
        {entry.rank}
      </span>
      <ProfileLink username={entry.username} name={entry.full_name || entry.username} className="shrink-0 rounded-full">
        <Avatar name={entry.full_name || entry.username} avatarUrl={entry.avatar_url} onFire={entry.on_fire} size={36} />
      </ProfileLink>
      <div className="min-w-0 flex-1">
        <ProfileLink username={entry.username} className="block truncate text-[13.5px] font-bold text-[var(--ink)]">{entry.is_you ? 'You' : entry.full_name || entry.username}</ProfileLink>
        {bars > 0 ? (
          <div className="mt-1.5 flex gap-[3px]" role="img" aria-label={detail}>
            {Array.from({ length: bars }).map((_, i) => (
              <span key={i} className="h-[6px] w-[16px] rounded-[3px]" style={{ background: i < entry.days_posted ? 'var(--navy, #243B70)' : 'var(--hairline, #CDD1D8)' }} />
            ))}
          </div>
        ) : (
          <div className="text-[12.5px] text-[var(--muted)]">{detail}</div>
        )}
      </div>
      {change != null && change !== 0 && (
        <span className="text-[12.5px] font-bold" style={{ color: change > 0 ? 'var(--success, #2E7D5B)' : 'var(--muted)' }} aria-label={change > 0 ? `Up ${change}` : `Down ${-change}`}>
          {change > 0 ? '▲' : '▼'} {Math.abs(change)}
        </span>
      )}
      <span className="flex min-w-[34px] items-center justify-end gap-0.5 text-[13px] font-bold" title="Current streak">
        <Flame />
        {entry.streak}
      </span>
    </motion.li>
  )
}

/**
 * A big circle's leaderboard (a small circle has it inside CircleWeekCard): ranked by days showed up. Shows the top five plus you
 * and your neighbours, then "See all". Rows slide to their new places when ranks change.
 */
export default function CircleBoard({ circleId }: { circleId: number }) {
  const reduce = useReduceMotion()
  const [period, setPeriod] = useState<BoardPeriod>('week')
  const [expanded, setExpanded] = useState(false)
  const { data, isLoading, isError } = useCircleBoard(circleId, period)
  const lastData = useRef(data)
  if (data) lastData.current = data
  const board = data ?? lastData.current

  const visible = useMemo(() => {
    if (!board) return []
    if (expanded) return board.entries
    const meIndex = board.entries.findIndex((e) => e.is_you)
    return board.entries.filter((_, i) => i < SHORT_LIST || (meIndex >= 0 && Math.abs(i - meIndex) <= 1))
  }, [board, expanded])

  // Nothing to show to someone who can't see it, or before the server has the endpoint.
  if (isError || (!isLoading && !board)) return null
  if (board && board.total < 2) return null

  return (
    <div role="region" className="mx-4 mt-5 overflow-hidden rounded-[22px] border border-[var(--edge)] bg-[var(--card)]" aria-label="Leaderboard">
      <div className="border-b border-[var(--edge)] px-4 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-extrabold leading-tight tracking-[-0.015em]">Leaderboard</h2>
          {(board as any)?.is_big && <span className="shrink-0 text-[12.5px] font-semibold text-[var(--muted)]">Top 10 and you</span>}
        </div>
        <PeriodTabs period={period} onPick={setPeriod} />
      </div>

      {!board ? (
        <div className="py-8 text-center text-[12.5px]" style={{ color: 'var(--muted)' }}>Loading…</div>
      ) : (
        <LayoutGroup>
          <ul className="divide-y divide-[var(--hairline)]">
            <AnimatePresence initial={false}>
              {visible.map((entry) => (
                <Row key={entry.user_id} entry={entry} period={period} reduce={reduce} />
              ))}
            </AnimatePresence>
          </ul>
        </LayoutGroup>
      )}

      {board && board.entries.length > visible.length && (
        <button type="button" onClick={() => setExpanded(true)} className="h-12 w-full border-t border-[var(--hairline)] text-center text-[13px] font-extrabold text-[var(--navy)]">
          See all {board.total}
        </button>
      )}
    </div>
  )
}
