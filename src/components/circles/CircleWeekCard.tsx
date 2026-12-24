'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Check, UserPlus, X } from 'lucide-react'
import CircleMark from '@/components/brand/CircleMark'
import Seat from '@/components/classic/Seat'
import Panel from '@/components/ui/Panel'
import Ticket from '@/components/ui/Ticket'

type RowProps = {
  member: any
  viewerId: number
  canNudge: boolean
  nudged: boolean
  onNudge: (userId: number) => void
  canRemove: boolean
  onRemove: (userId: number) => Promise<void>
}

function MemberRow({ member, viewerId, canNudge, nudged, onNudge, canRemove, onRemove }: RowProps) {
  const [asking, setAsking] = useState(false)
  const isSelf = member.user_id === viewerId
  const name = member.full_name || member.username
  const lit = member.sent_proof_this_week === true
  const last = member.last_proof_at ? new Date(member.last_proof_at) : null
  const posted = !last ? null : last.toDateString() === new Date().toDateString() ? 'today' : last.toLocaleDateString(undefined, { weekday: 'long' })
  return (
    <li className="flex min-h-[64px] items-center gap-3 py-2 pl-4 pr-3">
      <Link href={`/profile/${member.username}`} className="flex min-w-0 flex-1 items-center gap-3 text-[var(--ink)]">
        <Seat name={name} avatarUrl={member.avatar_url} size={42} lit={lit} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-[15.5px] font-bold leading-snug">
            <span className="truncate">{isSelf ? 'You' : name}</span>
            {member.role === 'owner' && <span className="shrink-0 rounded-full border border-[var(--seat-border)] px-1.5 text-[12px] font-bold text-[var(--muted)]">Owner</span>}
          </span>
          <span className="block text-[13px] leading-snug text-[var(--muted)]">{lit ? (posted ? `Posted ${posted}` : 'Posted this week') : 'Nothing this week'}</span>
        </span>
      </Link>
      {canNudge && !isSelf && (
        <button
          type="button"
          onClick={() => onNudge(member.user_id)}
          disabled={nudged}
          aria-label={nudged ? `Nudged ${name}` : `Nudge ${name}`}
          className={`flex h-10 shrink-0 items-center gap-1 rounded-full px-3.5 text-[13.5px] font-extrabold transition active:scale-95 ${nudged ? 'text-[var(--muted)]' : 'border-[1.5px] border-[var(--ink)] text-[var(--ink)]'}`}
        >
          {nudged && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
          {nudged ? 'Nudged' : 'Nudge'}
        </button>
      )}
      {canRemove && !isSelf && member.role !== 'owner' &&
        (asking ? (
          <button type="button" onClick={() => void onRemove(member.user_id).finally(() => setAsking(false))} className="h-10 shrink-0 rounded-full bg-[#B3261E] px-3.5 text-[13.5px] font-extrabold text-white">
            Remove?
          </button>
        ) : (
          <button type="button" onClick={() => setAsking(true)} aria-label={`Remove ${name}`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--muted)]">
            <X className="size-4" aria-hidden="true" />
          </button>
        ))}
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
 * This week in a circle: how many showed up on a red top, one block per person, then who has
 * and who hasn't. A circle with only you in it asks for people instead of keeping score.
 */
export default function CircleWeekCard({
  circleName,
  showedUp,
  notYet,
  onNudgeAll,
  onInvite,
  className = '',
  ...shared
}: Shared & { circleName: string; showedUp: any[]; notYet: any[]; onNudgeAll: () => void; onInvite: () => void; className?: string }) {
  const { viewerId, isMember, isOwner, nudgedIds, onNudge, onRemove } = shared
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
            <h2 className="text-[24px] font-extrabold leading-[1.1] tracking-[-0.035em] text-white">It&apos;s just you so far</h2>
            <p className="mt-1.5 text-[14.5px] leading-snug text-white">A circle works when people can see you show up. Bring in one or two.</p>
          </div>
        }
      >
        <div className="p-4">
          <button type="button" onClick={onInvite} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--navy)] text-[15.5px] font-extrabold text-white transition active:scale-[0.98]">
            <UserPlus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
            Invite to {circleName.length > 18 ? 'the circle' : circleName}
          </button>
        </div>
      </Ticket>
    )
  }

  const row = (member: any, canNudge: boolean) => (
    <MemberRow key={member.user_id} member={member} viewerId={viewerId} canNudge={canNudge && isMember} nudged={nudgedIds.has(member.user_id)} onNudge={onNudge} canRemove={isOwner} onRemove={onRemove} />
  )

  return (
    <Ticket
      tone="circle"
      label="This week"
      className={className}
      top={
        <div className="px-4 pb-5 pt-4">
          <p className="text-[14px] font-bold">This week</p>
          <h2 className="mt-1 flex items-baseline gap-2 text-white">
            <span className="text-[44px] font-extrabold leading-[0.95] tracking-[-0.05em] tabular-nums">{showedUp.length}</span>
            <span className="text-[17px] font-bold leading-snug tracking-[-0.01em]">of {total} showed up</span>
          </h2>
          <div className="mt-3 flex gap-1" aria-hidden="true">
            {Array.from({ length: total }).map((_, i) => (
              <span key={i} className="h-2.5 min-w-0 flex-1 rounded-full" style={{ background: i < showedUp.length ? '#FFFFFF' : 'rgba(255,255,255,0.3)' }} />
            ))}
          </div>
        </div>
      }
    >
      <div className="pt-2">
        {showedUp.length === 0 ? (
          <p className="px-4 py-3 text-[14.5px] text-[var(--muted)]">{isMember ? 'Nobody yet. Post today and be the first.' : 'Nobody has posted yet this week.'}</p>
        ) : (
          <ul className="divide-y divide-[var(--hairline)]">{showedUp.map((m) => row(m, false))}</ul>
        )}
        {notYet.length === 0 ? (
          <p className="flex items-center gap-2 border-t-[1.5px] border-[var(--ink)] px-4 py-3.5 text-[14.5px] font-bold">
            <CircleMark size={20} animation="close" tick />
            Everyone showed up this week.
          </p>
        ) : (
          <>
            <div className="flex min-h-[52px] items-center justify-between gap-3 border-y-[1.5px] border-[var(--ink)] bg-[var(--card-muted)] px-4 py-2">
              <h3 className="text-[16px] font-extrabold tracking-[-0.02em]">Not yet · {notYet.length}</h3>
              {nudgeable.length > 1 && (
                <button type="button" onClick={onNudgeAll} className="h-10 shrink-0 rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--dare)] px-4 text-[13.5px] font-extrabold text-[var(--ink)] transition active:scale-95">
                  Nudge all {nudgeable.length}
                </button>
              )}
            </div>
            <ul className="divide-y divide-[var(--hairline)]">{notYet.map((m) => row(m, true))}</ul>
          </>
        )}
      </div>
    </Ticket>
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
        <p className="px-4 py-3 text-[14px] font-semibold text-[var(--muted)]">
          And {others} {others === 1 ? 'other' : 'others'}
        </p>
      )}
    </Panel>
  )
}
