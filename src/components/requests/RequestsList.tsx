'use client'

// Shared by /requests and the Requests tab in Notifications.

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useQueryClient } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from '@/components/Avatar'
import { useAccessInbox, useCircleRequests } from '@/hooks/usePactAccess'
import { useResolveTip, useTipInbox } from '@/hooks/useTips'
import { useAuthStore } from '@/store/auth'
import { resolveWatcher, type AccessRow, type CircleJoinAsk } from '@/lib/api/access'
import type { TipRecord } from '@/lib/api/tips'
import { showUpiRef } from '@/lib/upi'
import { circleJoinRequestService } from '@/services/api'
import { MARK_RED } from '@/lib/circleMark'

const first = (person?: { full_name?: string | null; username?: string | null } | null) => String(person?.full_name || person?.username || 'Someone').split(' ')[0]

function Group({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-[14.5px] font-extrabold tracking-[-0.0075em]">{title}</h2>
        {right}
      </div>
      <ul className="divide-y divide-[#ECEEF2] overflow-hidden rounded-[20px] border border-[var(--hairline)] bg-white">{children}</ul>
    </div>
  )
}

/** Who, about what, and the answer on the right. `below` is for a note or a second line of buttons. */
function Row({ person, title, sub, href, action, below }: { person?: { full_name?: string | null; username?: string | null; avatar_url?: string | null; on_fire?: boolean | null } | null; title: string; sub: string; href: string; action?: ReactNode; below?: ReactNode }) {
  return (
    <li className="px-3.5 py-3">
      <div className="flex min-h-11 items-center gap-3">
        <Link href={href} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar name={person?.full_name || person?.username || 'Someone'} avatarUrl={person?.avatar_url} onFire={person?.on_fire} size={44} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold leading-snug">{title}</span>
            <span className="line-clamp-2 break-words text-[12.5px] leading-snug text-[var(--muted)]">{sub}</span>
          </span>
        </Link>
        {action}
      </div>
      {below}
    </li>
  )
}

/** ✕ and ✓, 44px each. */
function YesNo({ name, yes, no, busy, onYes, onNo }: { name: string; yes: string; no: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  const round = 'flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-50'
  return (
    <span className="flex shrink-0 gap-1.5">
      <button type="button" disabled={busy} onClick={onNo} aria-label={`${no}: ${name}`} className={`${round} bg-[#ECEEF2]`}>
        <X className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
      </button>
      <button type="button" disabled={busy} onClick={onYes} aria-label={`${yes}: ${name}`} className={`${round} bg-[var(--navy)] text-white`}>
        <Check className="size-[18px]" strokeWidth={3} aria-hidden="true" />
      </button>
    </span>
  )
}

/**
 * One place for everyone waiting on you: people asking (or paying) to watch a private pact,
 * people asking to join a private circle, and tips to confirm. A kind with nobody waiting
 * isn't shown; with nobody at all, one page says so.
 */
export function RequestsList() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const watch = useAccessInbox(Boolean(user))
  const circles = useCircleRequests(Boolean(user))
  const tips = useTipInbox(Boolean(user))
  const resolveTip = useResolveTip()
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['access'] }),
      queryClient.invalidateQueries({ queryKey: ['pacts'] }),
      queryClient.invalidateQueries({ queryKey: ['tips'] }),
    ])

  const act = async (key: string, work: () => Promise<unknown>, said: string) => {
    if (busy) return
    setBusy(key)
    try {
      await work()
      await refresh()
      toast.success(said)
    } catch {
      toast.error("Couldn't save that. Try again.")
    } finally {
      setBusy(null)
    }
  }

  const actWatch = (row: AccessRow, action: 'approve' | 'deny') =>
    act(`w${row.pact_id}-${row.user.id}`, () => resolveWatcher(row.pact_id, row.user.id, action), action === 'approve' ? `${first(row.user)} can watch now` : `${first(row.user)} wasn't let in`)

  const actCircle = (row: CircleJoinAsk, action: 'approve' | 'reject') =>
    act(
      `c${row.id}`,
      async () => {
        if (action === 'approve') await circleJoinRequestService.approve(row.circle_id, row.id)
        else await circleJoinRequestService.reject(row.circle_id, row.id)
        await queryClient.invalidateQueries({ queryKey: ['circles'] })
      },
      action === 'approve' ? `${first(row.user)} is in ${row.circle_name}` : `${first(row.user)} wasn't let in`,
    )

  const actTip = (tip: TipRecord) => act(`t${tip.id}`, () => resolveTip.mutateAsync({ id: tip.id, action: 'confirm' }), `Confirmed. ${first(tip.tipper)} gets your thanks.`)

  const watchRows = watch.data?.pending ?? []
  const circleRows = circles.data?.pending ?? []
  const tipRows: TipRecord[] = Array.isArray(tips.data?.waiting) ? tips.data!.waiting : []
  const failed = watch.isError && circles.isError && tips.isError
  const loading = !failed && (watch.isLoading || circles.isLoading || tips.isLoading)
  const nobody = watchRows.length + circleRows.length + tipRows.length === 0

  if (loading && nobody) {
    return (
      <div className="flex flex-col gap-3 pt-4" aria-busy="true" aria-label="Loading requests">
        <span className="pact-shimmer h-[70px] rounded-[20px]" />
        <span className="pact-shimmer h-[70px] rounded-[20px]" />
      </div>
    )
  }

  if (nobody) {
    return (
      <div className="flex flex-col items-center px-5 pt-[14vh] text-center">
        {failed ? (
          <>
            <h2 className="text-[19px] font-extrabold leading-tight tracking-[-0.015em]">Requests didn&apos;t load</h2>
            <button type="button" onClick={() => void refresh()} className="mt-4 h-11 rounded-full bg-[#ECEEF2] px-5 text-[13.5px] font-bold">
              Try again
            </button>
          </>
        ) : (
          <>
            <svg width={76} height={76} viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="48" fill={MARK_RED} />
              <path d="m30 52 14 14 27-30" fill="none" stroke="#FFFFFF" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h2 className="mt-4 text-[20px] font-extrabold leading-[1.15] tracking-[-0.015em]">You&apos;re all caught up</h2>
            <p className="mt-2 max-w-[320px] text-[14px] leading-[1.45] text-[var(--muted)]">When someone asks to join a circle, watch a pact, or says they tipped you, it lands here.</p>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 pt-3">
      {circleRows.length > 0 && (
        <Group title="Join a circle">
          {circleRows.map((row) => (
            <Row
              key={row.id}
              person={row.user}
              title={row.user.full_name || row.user.username}
              sub={[row.circle_name, row.invited_by ? `invited by ${first(row.invited_by)}` : null].filter(Boolean).join(' · ')}
              href={`/profile/${encodeURIComponent(row.user.username)}`}
              action={<YesNo name={row.user.full_name || row.user.username} yes="Let in" no="Not now" busy={busy === `c${row.id}`} onYes={() => void actCircle(row, 'approve')} onNo={() => void actCircle(row, 'reject')} />}
            />
          ))}
        </Group>
      )}

      {watchRows.length > 0 && (
        <Group title="Watch a pact">
          {watchRows.map((row) => {
            const key = `w${row.pact_id}-${row.user.id}`
            const name = row.user.full_name || row.user.username
            const paid = row.tip != null
            const amount = row.tip?.amount ? `₹${row.tip.amount}` : 'it'
            return (
              <Row
                key={key}
                person={row.user}
                title={name}
                sub={paid ? `${row.pact_title || 'Your pact'} · sent ${row.tip?.amount ? `₹${row.tip.amount}` : 'a payment'}, look for ${row.tip?.code} in your UPI app` : row.pact_title || 'Your pact'}
                href={`/pacts/${row.pact_id}?watchers=1`}
                action={paid ? undefined : <YesNo name={name} yes="Let them watch" no="Not now" busy={busy === key} onYes={() => void actWatch(row, 'approve')} onNo={() => void actWatch(row, 'deny')} />}
                below={
                  <>
                    {row.note && <p className="mt-2 break-words rounded-[14px] bg-[var(--card-muted)] px-3 py-2 text-[13px] leading-snug">{row.note}</p>}
                    {row.tip?.upi_ref && <p className="mt-2 text-[12.5px] text-[var(--muted)]">UPI reference <b className="font-bold tabular-nums text-[var(--ink)]">{showUpiRef(row.tip.upi_ref)}</b></p>}
                    {/* Money: the two answers are spelled out. */}
                    {paid && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button type="button" disabled={busy === key} onClick={() => void actWatch(row, 'deny')} className="h-11 rounded-full bg-[#ECEEF2] text-[13px] font-bold disabled:opacity-50">
                          Didn&apos;t arrive
                        </button>
                        <button type="button" disabled={busy === key} onClick={() => void actWatch(row, 'approve')} className="h-11 rounded-full bg-[var(--navy)] text-[13px] font-bold text-white disabled:opacity-50">
                          Got {amount}, let in
                        </button>
                      </div>
                    )}
                  </>
                }
              />
            )
          })}
        </Group>
      )}

      {tipRows.length > 0 && (
        <Group
          title="Tips to confirm"
          right={
            <Link href="/profile/tips/inbox" className="-my-3 flex h-11 items-center text-[13px] font-bold text-[var(--navy)]">
              All tips
            </Link>
          }
        >
          {tipRows.map((tip) => (
            <Row
              key={tip.id}
              person={tip.tipper}
              title={`${first(tip.tipper)} sent ${tip.amount ? `₹${tip.amount}` : 'a tip'}`}
              sub={`Look for ${tip.code} in your UPI app`}
              href="/profile/tips/inbox"
              below={tip.upi_ref ? <p className="mt-2 text-[12.5px] text-[var(--muted)]">UPI reference <b className="font-bold tabular-nums text-[var(--ink)]">{showUpiRef(tip.upi_ref)}</b></p> : undefined}
              action={
                <button type="button" disabled={busy === `t${tip.id}`} onClick={() => void actTip(tip)} aria-label={`Got ${first(tip.tipper)}'s tip`} className="h-11 shrink-0 rounded-full bg-[#E9EEF8] px-4 text-[13px] font-bold text-[var(--pacts-ink)] disabled:opacity-50">
                  Got it
                </button>
              }
            />
          ))}
        </Group>
      )}
    </div>
  )
}
