'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, BellOff, Hourglass, MessageCircle, MoreHorizontal } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from '@/components/Avatar'
import ConfirmModal from '@/components/ConfirmModal'
import { chatService, type ChatPage, type ChatPerson } from '@/services/api'
import { closeThenNavigate } from '@/hooks/useBackToClose'
import Sheet, { SheetChoices, SheetGroup, SheetTitle } from '@/components/ui/Sheet'
import { SettingsButton, SettingsSwitch } from '@/components/profile/SettingsGroup'
import { useAuthStore } from '@/store/auth'

const MODES = [
  { id: 'creator', label: 'Only me', hint: 'You post, watchers react' },
  { id: 'questions', label: 'Me, and a question a day each', hint: 'Watchers ask, you pick what to answer' },
  { id: 'everyone', label: 'Everyone', hint: 'Best for a small room you know well' },
] as const

/** Who's in the room; mute; for the creator: remove from chat, remove from pact, room settings. */
export default function ChatPeopleSheet({ open, page, onClose, onChanged }: { open: boolean; page: ChatPage; onClose: () => void; onChanged: () => void }) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const pactId = page.pact.id
  const room = page.room
  const people = useQuery({ queryKey: ['pact-chat-people', pactId, room], queryFn: () => chatService.people(pactId, room), enabled: open })
  const [confirmPact, setConfirmPact] = useState<ChatPerson | null>(null)
  const [picked, setPicked] = useState<ChatPerson | null>(null)
  const [busy, setBusy] = useState(false)
  const { user } = useAuthStore()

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

  const first = (p: ChatPerson) => p.name.split(' ')[0]
  const watchers = room === 'watchers'
  const openProfile = (p: ChatPerson) => p.username && closeThenNavigate(onClose, () => router.push(`/profile/${encodeURIComponent(p.username!)}`))
  const act = (fn: () => void) => {
    setPicked(null)
    fn()
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} label="People and settings">
        <SheetTitle sub={watchers ? 'Only the creator and approved watchers are here.' : 'Only the people doing this pact are here.'}>{page.pact.title}</SheetTitle>

        <SheetGroup>
          <SettingsSwitch
            icon={<BellOff />}
            title="Mute this chat"
            on={page.muted}
            busy={busy}
            onToggle={() => void run(() => chatService.mute(pactId, room, !page.muted), page.muted ? 'Notifications on' : 'Muted. Unread counts still show.')}
          />
        </SheetGroup>

        {page.is_creator && watchers && (
          <div>
            <h3 className="mb-2 px-1 text-[13.5px] font-extrabold tracking-[-0.005em]">Who can post</h3>
            <SheetChoices
              label="Who can post"
              value={page.watchers_mode ?? null}
              options={MODES}
              onChange={(mode) => void run(() => chatService.settings(pactId, { watchers_mode: mode, slow_mode: page.slow_mode }), 'Room updated')}
            />
            <div className="mt-3.5">
              <SheetGroup>
                <SettingsSwitch
                  icon={<Hourglass />}
                  title="Slow mode"
                  sub="One post per watcher every 10 minutes"
                  on={page.slow_mode}
                  busy={busy}
                  onToggle={() => void run(() => chatService.settings(pactId, { watchers_mode: page.watchers_mode || 'questions', slow_mode: !page.slow_mode }), 'Room updated')}
                />
              </SheetGroup>
            </div>
          </div>
        )}

        <SheetGroup title={page.people === 1 ? '1 person' : `${page.people} people`}>
          {people.isLoading && <div className="pact-shimmer h-[62px]" aria-busy="true" />}
          {(people.data || []).map((p) => {
            const you = p.id === Number(user?.id)
            return (
              <div key={p.id} className="flex min-h-[62px] items-center pr-1.5">
                <button type="button" disabled={!p.username} onClick={() => openProfile(p)} className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left">
                  <Avatar name={p.name} avatarUrl={p.avatar_url} onFire={p.on_fire} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold leading-snug">{you ? 'You' : p.name}</span>
                    <span className="block truncate text-[12.5px] text-[var(--muted)]">{p.removed ? "Can't see this chat" : p.is_creator ? 'Started it' : p.username ? `@${p.username}` : ''}</span>
                  </span>
                </button>
                {page.is_creator && !p.is_creator && (
                  <button type="button" onClick={() => setPicked(p)} aria-label={`More about ${p.name}`} className="flex size-11 shrink-0 items-center justify-center rounded-full">
                    <MoreHorizontal className="size-5" />
                  </button>
                )}
              </div>
            )
          })}
        </SheetGroup>
      </Sheet>

      <Sheet open={!!picked} onClose={() => setPicked(null)} label={picked ? `More about ${picked.name}` : 'More'} layer="top">
        {picked && (
          <>
            <div className="flex items-center gap-3 px-1">
              <Avatar name={picked.name} avatarUrl={picked.avatar_url} onFire={picked.on_fire} size={44} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-extrabold leading-snug tracking-[-0.005em]">{picked.name}</span>
                {picked.username && <span className="block truncate text-[12.5px] text-[var(--muted)]">@{picked.username}</span>}
              </span>
            </div>
            <SheetGroup>
              {picked.removed ? (
                <SettingsButton icon={<MessageCircle />} title="Let back into the chat" onClick={() => act(() => void run(() => chatService.restorePerson(pactId, room, picked.id), `${first(picked)} is back in`))} />
              ) : (
                <SettingsButton
                  icon={<MessageCircle />}
                  title="Remove from chat"
                  sub={picked.in_pact ? 'Still does the pact' : 'You can let them back in'}
                  danger
                  onClick={() => act(() => void run(() => chatService.removePerson(pactId, room, picked.id), `${first(picked)} can't see this chat now`))}
                />
              )}
              {picked.in_pact && <SettingsButton icon={<Ban />} title="Remove from pact" sub="Can't rejoin. The days they posted still count." danger onClick={() => act(() => setConfirmPact(picked))} />}
            </SheetGroup>
          </>
        )}
      </Sheet>
      <ConfirmModal
        isOpen={!!confirmPact}
        onClose={() => setConfirmPact(null)}
        onConfirm={() => {
          const p = confirmPact
          setConfirmPact(null)
          if (p) void run(() => chatService.removeFromPact(pactId, p.id), `${first(p)} was removed from the pact`)
        }}
        title={`Remove ${confirmPact ? first(confirmPact) : 'them'} from the pact?`}
        description="They leave the pact and its chat, and can't join again. They're told. It doesn't count as quitting, and the days they posted still count for them."
        confirmLabel="Remove from pact"
        destructive
        loading={busy}
      />
    </>
  )
}
