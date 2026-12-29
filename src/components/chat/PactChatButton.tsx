'use client'

import Link from 'next/link'
import { MessageSquare } from 'lucide-react'
import { useMyChats } from '@/hooks/usePactChat'

/** The pact page's way into its chat: shown only to people in one of its rooms, with the unread count. */
export default function PactChatButton({ pactId, onDark = false }: { pactId: number; onDark?: boolean }) {
  const { data } = useMyChats()
  const rooms = (data || []).filter((c) => c.pact_id === pactId)
  if (rooms.length === 0) return null
  // The creator lands in the pact chat when there is one; watchers in their room.
  const room = rooms.find((c) => c.room === 'members') || rooms[0]
  const unread = rooms.reduce((sum, c) => sum + (c.closed ? 0 : c.unread), 0)
  return (
    <Link
      href={`/pacts/${pactId}/chat?room=${room.room}`}
      aria-label={`${room.room === 'watchers' ? 'Watchers’ room' : 'Pact chat'}${unread ? `, ${unread} new` : ''}`}
      className={`relative flex size-11 shrink-0 items-center justify-center rounded-full ${onDark ? 'text-white' : 'text-[var(--ink)]'}`}
      style={onDark ? { background: 'var(--cp-glass, rgba(0,0,0,0.32))', backdropFilter: 'blur(8px)' } : undefined}
    >
      <MessageSquare className="size-5" strokeWidth={2} aria-hidden="true" />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E5363B] px-1 text-[11px] font-extrabold text-white">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  )
}
