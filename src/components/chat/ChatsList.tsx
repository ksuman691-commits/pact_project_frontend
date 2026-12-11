'use client'

import Link from 'next/link'
import { Lock } from 'lucide-react'
import { useMyChats } from '@/hooks/usePactChat'
import type { ChatSummary } from '@/services/api'

function tag(c: ChatSummary) {
  if (c.room === 'watchers') return { label: 'Paid · watchers', className: 'bg-[#FFF3C4] text-[#8A6A00]' }
  if (c.visibility === 'circle_only') return { label: 'Circle', className: 'bg-[#E5E9F7] text-[var(--navy)]' }
  return { label: 'Followers', className: 'bg-[#E8E2D4] text-[#3F4148]' }
}

function ago(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  if (mins < 24 * 60) return `${Math.round(mins / 60)}h`
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function Row({ c }: { c: ChatSummary }) {
  const t = tag(c)
  return (
    <Link href={`/pacts/${c.pact_id}/chat?room=${c.room}`} className="flex min-h-[72px] items-center gap-3 border-b border-[var(--line)] px-4 py-3 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className={`truncate text-[15px] font-extrabold ${c.closed ? 'text-[#3F4148]' : ''}`}>{c.title}</span>
          <span className={`shrink-0 rounded-full px-1.5 py-px text-[10.5px] font-extrabold ${t.className}`}>{t.label}</span>
        </span>
        <span className="mt-0.5 block truncate text-[13.5px] font-semibold text-[#3F4148]">{c.last || 'No messages yet'}</span>
        <span className="mt-0.5 block text-[11.5px] font-bold text-[var(--muted)]">
          {c.people} {c.people === 1 ? 'person' : 'people'}
          {c.muted ? ' · muted' : ''}
          {c.last_at ? ` · ${ago(c.last_at)}` : ''}
        </span>
      </span>
      {c.closed ? (
        <Lock className="size-4 shrink-0 text-[var(--muted)]" aria-label="Read-only" />
      ) : c.unread > 0 ? (
        <span className="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#E5363B] px-1.5 text-[12px] font-extrabold text-white" aria-label={`${c.unread} unread`}>
          {c.unread > 99 ? '99+' : c.unread}
        </span>
      ) : null}
    </Link>
  )
}

/** Pacts tab → Chats: every pact chat you can read. Ended ones are read-only, at the bottom. */
export default function ChatsList() {
  const { data, isLoading, isError, refetch } = useMyChats()
  const open = (data || []).filter((c) => !c.closed)
  const closed = (data || []).filter((c) => c.closed)

  if (isLoading) return <div className="mx-4 h-40 rounded-[18px] pact-shimmer" aria-busy="true" aria-label="Loading chats" />
  if (isError) {
    return (
      <div className="px-6 py-8 text-[14px] text-[var(--muted)]">
        <p>We couldn&apos;t load your chats.</p>
        <button type="button" onClick={() => refetch()} className="mt-3 h-11 rounded-full border-[1.5px] border-[var(--navy)] px-5 font-semibold text-[var(--navy)]">Try again</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 px-4 pb-6">
      {open.length > 0 ? (
        <div className="overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--card)]">
          {open.map((c) => <Row key={`${c.pact_id}-${c.room}`} c={c} />)}
        </div>
      ) : (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--card)] px-5 py-6 text-[14px] leading-relaxed text-[var(--muted)]">
          <p className="text-[16px] font-extrabold text-[var(--ink)]">No chats yet</p>
          <p className="mt-1">Followers and Circle pacts get a chat for the people doing them. Paid pacts get a watchers&apos; room.</p>
        </div>
      )}
      {closed.length > 0 && (
        <>
          <p className="mt-2 px-1 text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-[var(--muted)]">Ended · read-only</p>
          <div className="overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--card)]">
            {closed.map((c) => <Row key={`${c.pact_id}-${c.room}`} c={c} />)}
          </div>
        </>
      )}
      <p className="px-1 text-[12px] font-semibold leading-snug text-[var(--muted)]">Everyone pacts have no chat. Replies to their moments go privately to the creator.</p>
    </div>
  )
}
