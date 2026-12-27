'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Check, UserPlus, X } from 'lucide-react'
import { LayoutGroup, motion } from 'framer-motion'
import { Flame, PeriodTabs, SHORT_LIST } from '@/components/circles/CircleBoard'
import Seat from '@/components/classic/Seat'
import Panel from '@/components/ui/Panel'
import Ticket from '@/components/ui/Ticket'
import { useCircleBoard, type BoardEntry, type BoardPeriod } from '@/hooks/useCircleBoard'
import { useReduceMotion } from '@/hooks/useReduceMotion'
import { SPRING } from '@/lib/motion'

type RowProps = {
  member: any
  viewerId: number
  canNudge: boolean
  nudged: boolean
  onNudge: (userId: number) => void
  canRemove: boolean
  onRemove: (userId: number) => Promise<void>
}

/** Nudge someone who hasn't posted; the owner can also remove them, asked twice. */
function MemberActions({ member, name, isSelf, canNudge, nudged, onNudge, canRemove, onRemove }: Omit<RowProps, 'viewerId'> & { name: string; isSelf: boolean }) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      {canNudge && !isSelf && !asking && (
        <button
          type="button"
          onClick={() => onNudge(member.user_id)}
          disabled={nudged}
          aria-label={nudged ? `Nudged ${name}` : `Nudge ${name}`}
          className={`flex h-10 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold transition active:scale-95 ${nudged ? 'text-[var(--muted)]' : 'border border-[var(--edge-btn)] text-[var(--ink)]'}`}
        >
          {nudged && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
          {nudged ? 'Nudged' : 'Nudge'}
        </button>
      )}
      {canRemove && !isSelf && member.role !== 'owner' &&
        (asking ? (
          <button type="button" onClick={() => void onRemove(member.user_id).finally(() => setAsking(false))} className="h-10 shrink-0 rounded-full bg-[#B3261E] px-3.5 text-[12.5px] font-semibold text-white">
            Remove?
          </button>
        ) : (
          <button type="button" onClick={() => setAsking(true)} aria-label={`Remove ${name}`} className="cp-hit relative -ml-1 flex h-10 w-8 shrink-0 items-center justify-center rounded-full text-[var(--muted)]" style={{ ['--cp-hit' as string]: '4px' }}>
            <X className="size-4" aria-hidden="true" />
          </button>
        ))}
    </>
  )
}

function MemberRow({ member, viewerId, canNudge, nudged, onNudge, canRemove, onRemove }: RowProps) {
  const isSelf = member.user_id === viewerId
  const name = member.full_name || member.username
  const lit = member.sent_proof_this_week === true
  const last = member.last_proof_at ? new Date(member.last_proof_at) : null
  const posted = !last ? null : last.toDateString() === new Date().toDateString() ? 'today' : last.toLocaleDateString(undefined, { weekday: 'long' })
  return (
    <li className="flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-3">
      <Link href={`/profile/${member.username}`} className="flex min-w-0 flex-1 items-center gap-3 text-[var(--ink)]">
        <Seat name={name} avatarUrl={member.avatar_url} onFire={member.on_fire} size={42} lit={lit} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-[14px] font-semibold leading-snug">
            <span className="truncate">{isSelf ? 'You' : name}</span>
            {member.role === 'owner' && <span className="shrink-0 rounded-full border border-[var(--seat-border)] px-1.5 text-[12px] font-semibold text-[var(--muted)]">Owner</span>}
          </span>
          <span className="block text-[12.5px] leading-snug text-[var(--muted)]">{lit ? (posted ? `Posted ${posted}` : 'Posted this week') : 'Nothing this week'}</span>
        </span>
      </Link>
      <MemberActions member={member} name={name} isSelf={isSelf} canNudge={canNudge} nudged={nudged} onNudge={onNudge} canRemove={canRemove} onRemove={onRemove} />
    </li>
  )
}

type Shared = {
  viewerId: number
  isMember: boolean
  isOwner: boolean
  nudgedIds: Set<number>
  onNudge: (userId: number) => void
  onRemove: (userId: number) => Promise<void>
}

/**
 * The people in a circle and how they're doing, in one card (Standings). A circle with only you in it asks for people instead of keeping score.
 */
export default function CircleWeekCard({
  circleId,
  circleName,
  showedUp,
  notYet,
  onNudgeAll,
  onInvite,
  className = '',
  ...shared
}: Shared & { circleId: number; circleName: string; showedUp: any[]; notYet: any[]; onNudgeAll: () => void; onInvite: () => void; className?: string }) {
  const { viewerId, isMember, nudgedIds } = shared
  const total = showedUp.length + notYet.length
  const nudgeable = isMember ? notYet.filter((m) => m.user_id !== viewerId && !nudgedIds.has(m.user_id)) : []

  if (isMember && total <= 1) {
    return (
      <Ticket
        tone="circle"
        label="Invite people"
        className={className}
        top={
          <div className="px-4 pb-5 pt-4">
            <h2 className="text-[20px] font-semibold leading-[1.1] tracking-[-0.0175em]">It&apos;s just you so far</h2>
            <p className="mt-1.5 text-[13px] leading-snug">A circle works when people can see you show up. Bring in one or two.</p>
          </div>
        }
      >
        <div className="p-4">
          <button type="button" onClick={onInvite} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[14px] font-semibold text-white transition active:scale-[0.98]">
            <UserPlus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
            Invite to {circleName.length > 18 ? 'the circle' : circleName}
          </button>
        </div>
      </Ticket>
    )
  }

  return <Standings circleId={circleId} showedUp={showedUp} notYet={notYet} nudgeable={nudgeable.length} onNudgeAll={onNudgeAll} className={className} {...shared} />
}

type Standing = { member: any; entry: BoardEntry | null }

const PERIOD_NAME: Record<BoardPeriod, string> = { week: 'This week', month: 'This month', all: 'All time' }

/**
 * One list for a circle: who showed up, ranked by days, with a nudge beside those who haven't.
 * (It used to be two cards, this week and a leaderboard, with every name in both.) Members see
 * ranks; a visitor to an open circle sees the same people without them.
 */
function Standings({
  circleId,
  showedUp,
  notYet,
  nudgeable,
  onNudgeAll,
  className,
  viewerId,
  isMember,
  isOwner,
  nudgedIds,
  onNudge,
  onRemove,
}: Shared & { circleId: number; showedUp: any[]; notYet: any[]; nudgeable: number; onNudgeAll: () => void; className: string }) {
  const reduce = useReduceMotion()
  const [period, setPeriod] = useState<BoardPeriod>('week')
  const [expanded, setExpanded] = useState(false)
  const { data } = useCircleBoard(circleId, period, isMember)
  // The last board stays up while the next period loads, so the list doesn't blink.
  const [board, setBoard] = useState(data)
  if (data && data !== board) setBoard(data)
  const shown: BoardPeriod = board?.period ?? 'week'

  const everyone = [...showedUp, ...notYet]
  const total = everyone.length
  const entries = new Map((board?.entries ?? []).map((entry) => [entry.user_id, entry]))
  // The member list decides who is in the circle; the board decides the order. Without a board
  // (a visitor, or it didn't load) people who showed up come first.
  const list: Standing[] = everyone
    .map((member) => ({ member, entry: entries.get(member.user_id) ?? null }))
    .sort((a, b) => (a.entry?.rank ?? Infinity) - (b.entry?.rank ?? Infinity) || 0)
  const meIndex = list.findIndex(({ member }) => member.user_id === viewerId)
  const visible = expanded ? list : list.filter((_, i) => i < SHORT_LIST || (meIndex >= 0 && Math.abs(i - meIndex) <= 1))
  // The board refreshes after a check-in; the member list doesn't, so either one counts.
  const upThisWeek = ({ member, entry }: Standing) => member.sent_proof_this_week === true || (shown === 'week' && (entry?.days_posted ?? 0) > 0)
  const count = list.filter((one) => (shown === 'week' ? upThisWeek(one) : (one.entry?.days_posted ?? 0) > 0)).length

  return (
    <div role="region" aria-label="Who showed up" className={`overflow-hidden rounded-[22px] border border-[var(--edge)] bg-[var(--card)] text-[var(--ink)] ${className}`}>
      <div className="border-b border-[var(--edge)] px-3.5 max-[359px]:pt-2.5">
        <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-[14px] font-semibold leading-tight tabular-nums">
            <span className="sr-only">{PERIOD_NAME[shown]}: </span>
            {count === total ? 'Everyone showed up' : `${count} of ${total} showed up`}
          </h2>
          {board && <PeriodTabs period={period} onPick={setPeriod} />}
        </div>
      </div>
      <LayoutGroup>
        <ul className="divide-y divide-[var(--hairline)]">
          {visible.map(({ member, entry }) => (
            <motion.li key={member.user_id} layout={reduce ? false : 'position'} transition={reduce ? { duration: 0 } : { layout: SPRING }} className={member.user_id === viewerId ? 'bg-[var(--pacts-soft)]' : ''}>
              <StandingRow
                member={member}
                entry={entry}
                period={shown}
                ranked={Boolean(board)}
                isSelf={member.user_id === viewerId}
                lit={upThisWeek({ member, entry })}
                canNudge={isMember && shown === 'week' && !upThisWeek({ member, entry })}
                nudged={nudgedIds.has(member.user_id)}
                onNudge={onNudge}
                canRemove={isOwner && shown === 'week'}
                onRemove={onRemove}
              />
            </motion.li>
          ))}
        </ul>
      </LayoutGroup>
      {shown === 'week' && nudgeable > 1 && (
        <button type="button" onClick={onNudgeAll} className="h-12 w-full border-t border-[var(--hairline)] text-center text-[13px] font-semibold text-[var(--navy)] transition active:bg-[var(--card-muted)]">
          Nudge all {nudgeable}
        </button>
      )}
      {list.length > visible.length && (
        <button type="button" onClick={() => setExpanded(true)} className="h-12 w-full border-t border-[var(--hairline)] text-center text-[13px] font-semibold text-[var(--navy)]">
          See all {total}
        </button>
      )}
    </div>
  )
}

function StandingRow({ member, entry, period, ranked, lit, isSelf, canNudge, nudged, onNudge, canRemove, onRemove }: Omit<RowProps, 'viewerId'> & { entry: BoardEntry | null; period: BoardPeriod; ranked: boolean; lit: boolean; isSelf: boolean }) {
  const name = member.full_name || member.username
  const days = entry?.days_posted ?? 0
  const daysText = `${days} ${days === 1 ? 'day' : 'days'}`
  return (
    <div className="flex min-h-[60px] items-center gap-2 py-2 pl-2.5 pr-2">
      {ranked && (
        // Nobody is first with nothing posted: a place shows once there is a day behind it.
        <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[12.5px] font-semibold tabular-nums ${days > 0 && entry?.rank === 1 ? 'bg-[var(--pacts-bg)] text-[var(--navy)]' : days > 0 ? '' : 'text-[var(--muted)]'}`}>
          {days > 0 ? entry?.rank : <span aria-label="No place yet">–</span>}
        </span>
      )}
      <Link href={`/profile/${member.username}`} className="flex min-w-0 flex-1 items-center gap-2.5 text-[var(--ink)]">
        <Seat name={name} avatarUrl={member.avatar_url} onFire={member.on_fire} size={38} lit={lit} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[13.5px] font-semibold leading-snug">
            <span className="truncate">{isSelf ? 'You' : name}</span>
            {member.role === 'owner' && <span className="shrink-0 rounded-full border border-[var(--seat-border)] px-1.5 text-[11px] font-semibold text-[var(--muted)]">Owner</span>}
          </span>
          {entry ? (
            <span className="mt-0.5 flex items-center gap-2 text-[12px] leading-snug text-[var(--muted)]">
              {period === 'week' ? (
                <span className="flex min-w-0 max-w-[95px] flex-1 gap-[3px]" role="img" aria-label={`${daysText} this week`}>
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span key={i} className="h-[5px] min-w-0 flex-1 rounded-full" style={{ background: i < days ? 'var(--navy)' : 'var(--hairline)' }} />
                  ))}
                </span>
              ) : (
                <span>{entry.days_possible ? `${days} of ${entry.days_possible} days` : daysText}</span>
              )}
              {entry.streak > 0 && (
                <span className="flex shrink-0 items-center gap-0.5 font-semibold text-[var(--ink)]" role="img" aria-label={`${entry.streak} day streak`}>
                  <Flame size={12} />
                  {entry.streak}
                </span>
              )}
            </span>
          ) : (
            <span className="block text-[12px] leading-snug text-[var(--muted)]">{lit ? 'Posted this week' : 'Nothing this week'}</span>
          )}
        </span>
      </Link>
      {Boolean(entry?.rank_change) && days > 0 && (
        <span className="shrink-0 text-[12px] font-semibold" role="img" style={{ color: entry!.rank_change! > 0 ? 'var(--success)' : 'var(--muted)' }} aria-label={entry!.rank_change! > 0 ? `Up ${entry!.rank_change}` : `Down ${-entry!.rank_change!}`}>
          {entry!.rank_change! > 0 ? '▲' : '▼'} {Math.abs(entry!.rank_change!)}
        </span>
      )}
      <MemberActions member={member} name={name} isSelf={isSelf} canNudge={canNudge} nudged={nudged} onNudge={onNudge} canRemove={canRemove} onRemove={onRemove} />
    </div>
  )
}

/** A big circle shows only the people you know in it, with everyone else as a number. */
export function CirclePeoplePanel({ members, others, className = '', ...shared }: Shared & { members: any[]; others: number; className?: string }) {
  const { viewerId, isOwner, nudgedIds, onNudge, onRemove } = shared
  return (
    <Panel title="People you know here" className={className}>
      <ul className="divide-y divide-[var(--hairline)]">
        {members.map((m) => (
          <MemberRow key={m.user_id} member={m} viewerId={viewerId} canNudge={false} nudged={nudgedIds.has(m.user_id)} onNudge={onNudge} canRemove={isOwner} onRemove={onRemove} />
        ))}
      </ul>
      {others > 0 && (
        <p className="px-4 py-3 text-[13px] font-semibold text-[var(--muted)]">
          And {others} {others === 1 ? 'other' : 'others'}
        </p>
      )}
    </Panel>
  )
}
