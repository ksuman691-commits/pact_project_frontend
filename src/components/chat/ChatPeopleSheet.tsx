'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import Avatar from '@/components/Avatar'
import ConfirmModal from '@/components/ConfirmModal'
import { chatService, type ChatPage, type ChatPerson } from '@/services/api'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import ChatSheet from './ChatSheet'

const MODES: { value: 'creator' | 'questions' | 'everyone'; title: string; note: string }[] = [
  { value: 'creator', title: 'Only me', note: 'Announcements: you post, watchers react.' },
  { value: 'questions', title: 'Me, and one question a day each', note: 'Watchers ask; you pick what to answer. Recommended.' },
  { value: 'everyone', title: 'Everyone', note: 'An open room. Best for small rooms you know well.' },
]

/** Who's in the room; mute; for the creator: remove from chat, remove from pact, room settings. */
export default function ChatPeopleSheet({ open, page, onClose, onChanged }: { open: boolean; page: ChatPage; onClose: () => void; onChanged: () => void }) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const pactId = page.pact.id
  const room = page.room
  const people = useQuery({ queryKey: ['pact-chat-people', pactId, room], queryFn: () => chatService.people(pactId, room), enabled: open })
  const [confirmPact, setConfirmPact] = useState<ChatPerson | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<unknown>, done: string) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      toast.success(done)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pact-chat-people', pactId, room] }),
        queryClient.invalidateQueries({ queryKey: ['my-chats'] }),
      ])
      onChanged()
    } catch (e: any) {
      const detail = e?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const small = 'h-9 shrink-0 rounded-full px-3 text-[13px] font-extrabold disabled:opacity-60'

  return (
    <>
      <ChatSheet open={open} onClose={onClose} label="People and settings">
        <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">{room === 'watchers' ? 'Watchers’ room' : 'Pact chat'}</h2>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">
          {room === 'watchers' ? 'The creator and the people whose watching was approved.' : 'The people doing this pact. Followers who only watch aren’t in it.'}
        </p>

        <button
          type="button"
          role="switch"
          aria-checked={page.muted}
          onClick={() => void run(() => chatService.mute(pactId, room, !page.muted), page.muted ? 'Unmuted' : 'Muted')}
          className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-[var(--line)] bg-white px-4 text-left"
        >
          <span className="flex-1">
            <span className="block text-[15px] font-extrabold">Mute this chat</span>
            <span className="block text-[12.5px] font-semibold text-[var(--muted)]">No pushes. Unread counts still show.</span>
          </span>
          <span className={`relative h-8 w-[52px] shrink-0 rounded-full ${page.muted ? 'bg-[var(--navy)]' : 'bg-[#CFC5B0]'}`}>
            <span className={`absolute top-[3px] size-[26px] rounded-full bg-white transition-all ${page.muted ? 'right-[3px]' : 'left-[3px]'}`} />
          </span>
        </button>

        {page.is_creator && room === 'watchers' && (
          <fieldset className="mt-4">
            <legend className="text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-[var(--muted)]">Who can post</legend>
            <div className="mt-2 overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
              {MODES.map((mode, i) => {
                const on = page.watchers_mode === mode.value
                return (
                  <button
                    key={mode.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => void run(() => chatService.settings(pactId, { watchers_mode: mode.value, slow_mode: page.slow_mode }), 'Room updated')}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left ${i ? 'border-t border-[var(--line)]' : ''} ${on ? 'bg-[#EEF1FA]' : ''}`}
                  >
                    <span className={`mt-0.5 size-5 shrink-0 rounded-full ${on ? 'border-[6px] border-[var(--navy)] bg-white' : 'border-2 border-[#8A8C93]'}`} />
                    <span>
                      <span className="block text-[15px] font-extrabold">{mode.title}</span>
                      <span className="block text-[12.5px] font-semibold text-[var(--muted)]">{mode.note}</span>
                    </span>
                  </button>
                )
              })}
              <button
                type="button"
                role="switch"
                aria-checked={page.slow_mode}
                onClick={() => void run(() => chatService.settings(pactId, { watchers_mode: page.watchers_mode || 'questions', slow_mode: !page.slow_mode }), 'Room updated')}
                className="flex w-full items-center gap-3 border-t border-[var(--line)] px-4 py-3 text-left"
              >
                <span className="flex-1">
                  <span className="block text-[15px] font-extrabold">Slow mode</span>
                  <span className="block text-[12.5px] font-semibold text-[var(--muted)]">Each watcher can post once every 10 minutes</span>
                </span>
                <span className={`relative h-8 w-[52px] shrink-0 rounded-full ${page.slow_mode ? 'bg-[var(--navy)]' : 'bg-[#CFC5B0]'}`}>
                  <span className={`absolute top-[3px] size-[26px] rounded-full bg-white transition-all ${page.slow_mode ? 'right-[3px]' : 'left-[3px]'}`} />
                </span>
              </button>
            </div>
          </fieldset>
        )}

        <p className="mt-4 text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-[var(--muted)]">People · {page.people}</p>
        <ul className="mt-2 flex flex-col">
          {(people.data || []).map((p) => (
            // The creator's buttons go on their own line under the name: side by side they
            // squeezed the name to "Ak…" and sat on top of the @handle.
            <li key={p.id} className="flex min-h-[60px] items-start gap-3 border-b border-[var(--line)] py-2.5 last:border-b-0">
              {/* Photo and name open their profile. */}
              <button type="button" disabled={!p.username} onClick={() => p.username && closeThenNavigate(onClose, () => router.push(`/profile/${encodeURIComponent(p.username!)}`))} aria-label={`Open ${p.name}'s profile`} className="shrink-0 rounded-full">
                <Avatar name={p.name} avatarUrl={p.avatar_url} size={38} />
              </button>
              <span className="min-w-0 flex-1">
                <button type="button" disabled={!p.username} onClick={() => p.username && closeThenNavigate(onClose, () => router.push(`/profile/${encodeURIComponent(p.username!)}`))} className="block max-w-full truncate text-left text-[15px] font-bold">{p.name}</button>
                <span className="block truncate text-[12px] font-semibold text-[var(--muted)]">{p.is_creator ? 'Creator' : p.removed ? 'Removed from this chat' : p.username ? `@${p.username}` : ''}</span>
              {page.is_creator && !p.is_creator && (
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {p.removed ? (
                    <button type="button" disabled={busy} onClick={() => void run(() => chatService.restorePerson(pactId, room, p.id), `${p.name.split(' ')[0]} is back in`)} className={`${small} border border-[var(--line)] bg-white`}>
                      Let back in
                    </button>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => void run(() => chatService.removePerson(pactId, room, p.id), `${p.name.split(' ')[0]} can’t see this chat now`)} className={`${small} border border-[var(--line)] bg-white`}>
                      Remove from chat
                    </button>
                  )}
                  {p.in_pact && (
                    <button type="button" disabled={busy} onClick={() => setConfirmPact(p)} className={`${small} bg-[#FDECEA] text-[#B42318]`}>
                      Remove from pact
                    </button>
                  )}
                </span>
              )}
              </span>
            </li>
          ))}
        </ul>
        {page.is_creator && (
          <p className="mt-3 text-[12px] font-semibold leading-snug text-[var(--muted)]">
            Remove from chat: they can’t read or post here, and keep doing the pact. Remove from pact: they leave the pact and its chat and can’t rejoin; it doesn’t count as quitting, and days they posted still count.
          </p>
        )}
      </ChatSheet>
      <ConfirmModal
        isOpen={!!confirmPact}
        onClose={() => setConfirmPact(null)}
        onConfirm={() => {
          const p = confirmPact
          setConfirmPact(null)
          if (p) void run(() => chatService.removeFromPact(pactId, p.id), `${p.name.split(' ')[0]} was removed from the pact`)
        }}
        title={`Remove ${confirmPact?.name.split(' ')[0] || 'them'} from the pact?`}
        description="They leave the pact and its chat, and can’t join again. They’re told. It doesn’t count as quitting, and the days they posted still count for them."
        confirmLabel="Remove from pact"
        destructive
        loading={busy}
      />
    </>
  )
}
